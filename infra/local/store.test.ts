import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import {
  DeleteTableCommand, DescribeTimeToLiveCommand, PutItemCommand, QueryCommand, UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { advance, init, localStore, readRevision, roomKey, seed, stillDue, strongRead } from './store.ts';

test('refuse nonlocal settings before any SDK request', () => {
  for (const override of [
    { STAGE: 'prod' }, { TABLE_NAME: 'production' }, { FIXTURE_NAMESPACE: '../other' },
    { AWS_ENDPOINT_URL: 'https://example.org' }, { AWS_ENDPOINT_URL_DYNAMODB: 'https://example.org' },
    { DDB_ENDPOINT: 'https://dynamodb.ap-south-1.amazonaws.com' },
    { DDB_ENDPOINT: 'http://127.0.0.1:8000@example.org' }, { DDB_ENDPOINT: 'http://0.0.0.0:8000' },
  ]) assert.throws(() => localStore(override), /loopback/);
});

test('DynamoDB Local table contract', async t => {
  const store = localStore({ ...process.env, FIXTURE_NAMESPACE: randomBytes(10).toString('hex') });
  const { client, TableName } = store;
  const now = Date.now();
  t.after(() => client.destroy());
  await init(store);
  t.after(() => client.send(new DeleteTableCommand({ TableName })));
  await init(store);
  const ttl = await client.send(new DescribeTimeToLiveCommand({ TableName }));
  assert.equal(ttl.TimeToLiveDescription?.TimeToLiveStatus, 'ENABLED');
  assert.equal(ttl.TimeToLiveDescription?.AttributeName, 'purgeAtEpoch');

  // Local reads can look consistent even without this flag. Inspect the actual SDK requests.
  let strongReads = 0;
  client.middlewareStack.add((next, context) => async args => {
    if (context.commandName === 'GetItemCommand') {
      assert.equal(Reflect.get(args.input, 'ConsistentRead'), true);
      strongReads++;
    }
    return next(args);
  }, { step: 'initialize' });

  await t.test('missing room is inaccessible and a write cannot create it', async () => {
    assert.equal(await readRevision(store, now), null);
    assert.equal(await advance(store, 0, now), false);
    assert.equal(await strongRead(store, roomKey), undefined);
    await assert.rejects(advance(store, -1), RangeError);
    await assert.rejects(advance(store, Number.MAX_SAFE_INTEGER), RangeError);
  });

  await t.test('same-revision race has one winner and reseeding preserves that result', async () => {
    assert.equal(await seed(store, now), true);
    const revisions = await Promise.all([readRevision(store, now), readRevision(store, now)]);
    assert.deepEqual(revisions, [0, 0]);
    const results = await Promise.all(revisions.map(rev => advance(store, rev!, now)));
    assert.deepEqual(results.sort(), [false, true]);
    assert.equal(await seed(store, now), false);
    assert.equal(await readRevision(store, now), 1);
  });

  await t.test('deny reads and writes exactly at expiry, before TTL cleanup', async () => {
    const expires = now + 3_600_000;
    assert.equal(await readRevision(store, expires - 1), 1);
    assert.equal(await readRevision(store, expires), null);
    assert.equal(await advance(store, 1, expires), false);
    const retained = await strongRead(store, roomKey);
    assert.equal(retained?.revision.N, '1');
    assert.ok(Number(retained?.purgeAtEpoch.N) * 1000 > expires);
  });

  await t.test('replay a real sparse index result after rescheduling and completion', async () => {
    const Key = { PK: { S: 'J#fixture' }, SK: { S: 'V#00000001' } };
    const dueSK = { S: new Date(now).toISOString() + '#fixture#00000001' };
    await client.send(new PutItemCommand({ TableName, Item: {
      ...Key, duePK: { S: 'DUE' }, dueSK, expiresAt: { S: new Date(now + 60000).toISOString() },
    } }));
    const query = new QueryCommand({
      TableName, IndexName: 'DueIndex', KeyConditionExpression: 'duePK = :due',
      ExpressionAttributeValues: { ':due': { S: 'DUE' } },
    });
    let hint;
    for (let i = 0; i < 30 && !hint; i++) {
      hint = (await client.send(query)).Items?.[0];
      if (!hint) await delay(100);
    }
    assert.deepEqual(hint, { ...Key, duePK: { S: 'DUE' }, dueSK });
    const before = strongReads;
    assert.equal(await stillDue(store, hint, now - 1), false);
    assert.equal(await stillDue(store, hint, now), true);
    assert.equal(await stillDue(store, hint, now + 60000), false);
    assert.equal(strongReads, before + 3);
    await client.send(new UpdateItemCommand({
      TableName, Key, UpdateExpression: 'SET dueSK = :next',
      ExpressionAttributeValues: { ':next': { S: new Date(now + 1000).toISOString() + '#fixture#00000001' } },
    }));
    assert.equal(await stillDue(store, hint, now + 1000), false);
    await client.send(new UpdateItemCommand({ TableName, Key, UpdateExpression: 'REMOVE duePK, dueSK' }));
    assert.equal(await stillDue(store, hint, now), false);
  });
});
