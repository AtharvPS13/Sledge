// Test-only entrypoint. Never imported by the staging handlers.
import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';
import { DynamoDBClient, PutItemCommand, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { createRoomCommands } from './commands.ts';
import { createDrawService } from './draw.ts';
import { createProgressService } from './progress.ts';
import { createRepairService } from './repair.ts';
import { createRoomService, encodeRoom, id, parseState, profileKey, roomKey } from './rooms.ts';

const TableName = 'sledge-local-replay';

export async function replay(client: DynamoDBClient, previous: typeof import('./rooms.ts')) {
  const rooms = createRoomService(client, TableName, { anchoring: {
    network: 'devnet', genesis: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG',
    publisher: '11111111111111111111111111111111', program: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
  } });
  const rollback = previous.createRoomService(client, TableName);
  const { get } = createRoomCommands(client, TableName);
  const draws = createDrawService(client, TableName), progress = createProgressService(client, TableName);
  const people = Array.from({ length: 5 }, () => ({ subject: uuid(), issuedAt: Math.floor(Date.now() / 1000) }));
  for (const p of people) {
    await client.send(new PutItemCommand({ TableName, Item: {
      ...profileKey(p), disabled: { BOOL: false }, sessionCutoff: { N: '0' },
    } }));
  }
  const host = people[0];
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  async function draw(settlement: 'server-only' | 'solana-devnet-memo') {
    const created = await rooms.create(host, uuid(), { title: 'Synthetic', budgetINR: 700, plays: true,
      settlement, giftMode: 'bought', joinBy: day(1), sendBy: day(2), openAt: day(3) });
    const state = parseState(await get(roomKey(created.data.id)));
    // Seed only the ready roster. All draws, commands, projections and recovery use the real services.
    state.phase = 'confirming';
    state.epoch = 1;
    state.seats = people.map((p, i) => ({ seat: id(), subject: p.subject, display: 'Fixture ' + i,
      readyEpoch: 1, active: true, avoidSeatIds: [], wish: [] }));
    await client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
    return draws.draw(host, state.id, uuid(), state.revision, { epoch: 1 });
  }

  const initial = await draw('server-only'), rid = initial.data.id;
  const opened = await draws.open(host, rid, uuid(), initial.revision, { version: 1 });
  const assignment = opened.data;
  assert.equal(assignment.kind, 'open');
  const body = { version: 1, assignmentId: assignment.assignmentId };
  const ack = await progress.ack(host, rid, uuid(), opened.revision, body);
  const state = parseState(await get(roomKey(rid)));
  const recipient = state.seats.find(s => s.seat === assignment.recipient.seat);
  const departing = people.find(p => p.subject === recipient?.subject);
  assert.ok(departing);
  // Commit withdrawal after reserve has read v1. Observe the database refusal before the API translates it.
  let armed = true, refusal: string | undefined;
  client.middlewareStack.add((next, context) => async args => {
    if (!armed || context.commandName !== 'TransactWriteItemsCommand') return next(args);
    armed = false;
    await createRepairService(client, TableName).leave(departing, rid, uuid(), ack.revision,
      { confirm: true, untrackedPurchase: false });
    try { return await next(args); }
    catch (err) {
      if (err instanceof TransactionCanceledException) refusal = err.CancellationReasons?.[1]?.Code;
      throw err;
    }
  }, { step: 'initialize', name: 'localReplay' });
  try {
    await assert.rejects(progress.reserve(host, rid, uuid(), ack.revision, body), { message: 'STALE' });
  } finally { client.middlewareStack.remove('localReplay'); }
  assert.equal(refusal, 'ConditionalCheckFailed');
  const fenced = await rollback.read(host, rid);
  assert.equal(fenced.data.phase, 'repairing');
  assert.equal(fenced.revision, ack.revision + 1);
  assert.equal(await createRepairService(client, TableName).resume(rid), true);
  const final = await rooms.read(host, rid);
  assert.equal(final.revision, fenced.revision + 1);
  assert.equal(final.data.summary.active, 4);
  assert.deepEqual([initial.activeVersion, final.data.phase, final.activeVersion], [1, 'active', 2]);

  // Separate offline compatibility fixture. No publisher, RPC, signature or activation.
  const pending = await draw('solana-devnet-memo');
  const old = await rollback.read(host, pending.data.id);
  assert.deepEqual([old.data.phase, old.revision, old.activeVersion], ['pending', pending.revision, null]);
  assert.equal((await rooms.read(host, pending.data.id)).revision, pending.revision);
  return { from: initial.activeVersion, refusal, fence: fenced.data.phase, to: final.activeVersion,
    survivors: final.data.summary.active, rollback: old.data.phase };
}

export async function handler() {
  if (process.env.AWS_SAM_LOCAL !== 'true') throw Error('Local SAM only');
  const client = new DynamoDBClient({ endpoint: 'http://sledge-ddb:8000', region: 'ap-south-1', maxAttempts: 1,
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' } });
  try { return await replay(client, require('./rollback.cjs')); }
  catch { throw Error('Local replay failed'); }
  finally { client.destroy(); }
}
