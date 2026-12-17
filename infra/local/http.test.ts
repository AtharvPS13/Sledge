import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { get } from 'node:http';
import { test } from 'node:test';
import { DeleteItemCommand, DeleteTableCommand } from '@aws-sdk/client-dynamodb';
import { init, localStore, readRevision, roomKey, seed } from './store.ts';
import { listen } from './http.ts';

test('loopback HTTP contract with real DynamoDB Local', async t => {
  const store = localStore({ ...process.env, FIXTURE_NAMESPACE: randomBytes(10).toString('hex') });
  const { client, TableName } = store;
  await init(store);
  const server = listen(store);
  t.after(async () => {
    server.close();
    try {
      await client.send(new DeleteTableCommand({ TableName }));
    } finally {
      client.destroy();
    }
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  assert.equal(address.address, '127.0.0.1');
  const url = 'http://127.0.0.1:' + address.port + '/fixture';
  const post = (tag: string) => fetch(url, { method: 'POST', headers: { 'If-Match': tag } });
  assert.equal((await fetch(url)).status, 404);
  await seed(store);

  await t.test('deny foreign hosts, browsers, unexpected paths, methods and bodies', async () => {
    const request = get(url, { headers: { Host: 'example.org' } });
    const [response] = await once(request, 'response');
    response.resume();
    assert.equal(response.statusCode, 403);
    assert.equal((await fetch(url, { headers: { Origin: 'https://example.org' } })).status, 403);
    assert.equal((await fetch(url + '?room=other')).status, 404);
    assert.equal((await fetch(url, { method: 'DELETE' })).status, 405);
    assert.equal((await fetch(url, { method: 'POST', body: 'unexpected' })).status, 400);
  });

  await t.test('require one canonical, incrementable revision before writing', async () => {
    assert.equal((await fetch(url, { method: 'POST' })).status, 428);
    for (const invalid of ['*', '0', '"-1"', '"00"', '"1.2"', '"0","1"', '"9007199254740991"']) {
      assert.equal((await post(invalid)).status, 400);
    }
    assert.equal(await readRevision(store), 0);
  });

  await t.test('return only the revision and reject one of two simultaneous updates', async () => {
    const first = await fetch(url);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await first.json(), { revision: 0 });
    const tag = first.headers.get('etag');
    assert.equal(tag, '"0"');
    const pair = await Promise.all([post(tag), post(tag)]);
    const [winner, loser] = pair.sort((a, b) => a.status - b.status);
    assert.equal(winner.status, 200);
    assert.equal(winner.headers.get('etag'), '"1"');
    assert.deepEqual(await winner.json(), { revision: 1 });
    assert.equal(loser.status, 412);
    assert.equal(await loser.text(), '');
    assert.deepEqual(await (await fetch(url)).json(), { revision: 1 });
  });

  await t.test('expired fixture is hidden and cannot be updated', async () => {
    await client.send(new DeleteItemCommand({ TableName, Key: roomKey }));
    await seed(store, Date.now() - 3_600_000);
    assert.equal((await fetch(url)).status, 404);
    assert.equal((await post('"0"')).status, 412);
  });

  await t.test('redact database errors and never claim a write succeeded', async () => {
    client.middlewareStack.add(() => async () => { throw new Error('sensitive detail'); },
      { step: 'initialize', name: 'simulateOutage' });
    try {
      for (const response of [await fetch(url), await post('"0"')]) {
        assert.equal(response.status, 503);
        assert.equal(await response.text(), '');
      }
    } finally {
      client.middlewareStack.remove('simulateOutage');
    }
  });
});
