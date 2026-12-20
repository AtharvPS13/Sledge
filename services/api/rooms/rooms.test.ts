import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { TransactionCanceledException, DeleteTableCommand, PutItemCommand, ScanCommand, GetItemCommand } from '@aws-sdk/client-dynamodb';
import { init, localStore } from '../../../infra/local/store.ts';
import { createRoomService, encodeRoom, type RoomState, type CreateRoom } from './rooms.ts';
const store = localStore({ FIXTURE_NAMESPACE: 'b2-' + randomUUID().slice(0, 8) });
const { client, TableName } = store;
const now = Date.now(), issuedAt = Math.floor(now / 1000);
const owner = { subject: 'host', issuedAt }, other = { subject: 'other', issuedAt }, member = { subject: 'member', issuedAt };
let clock = now;
const api = createRoomService(client, TableName, { clock: () => clock });
const req: CreateRoom = {
  title: 'Winter exchange', budgetINR: 500, joinBy: new Date(now + 3_600_000).toISOString(),
  sendBy: new Date(now + 10_800_000).toISOString(), openAt: new Date(now + 14_400_000).toISOString(),
  plays: true, giftMode: 'either', settlement: 'server-only',
};
async function profile(subject: string, disabled = false, cutoff = 0) {
  await client.send(new PutItemCommand({ TableName, Item: {
    PK: { S: 'U#' + subject }, SK: { S: 'PROFILE' }, disabled: { BOOL: disabled }, sessionCutoff: { N: String(cutoff) },
  } }));
}
before(async () => {
  await init(store);
  for (const p of [owner, other, member]) await profile(p.subject);
});
after(async () => { await client.send(new DeleteTableCommand({ TableName })); client.destroy(); });
const error = (code: string) => ({ message: code });
test('concurrent subject-scoped create, lost response retry, normalized request and conflict', async () => {
  const k = randomUUID();
  const rs = await Promise.all(Array.from({ length: 5 }, () => api.create(owner, k, req)));
  assert.equal(new Set(rs.map(r => r.data.id)).size, 1);
  assert.equal((await api.create(owner, k, { ...req, title: ' Winter exchange ' })).data.id, rs[0].data.id);
  await assert.rejects(api.create(owner, k, { ...req, budgetINR: 501 }), error('KEY_REUSED'));
  const rOther = await api.create(other, k, req);
  assert.notEqual(rOther.data.id, rs[0].data.id);
  const rows = (await client.send(new ScanCommand({ TableName }))).Items!;
  assert.equal(rows.filter(i => i.SK.S === 'STATE').length, 2);
  assert.equal(rows.filter(i => i.SK.S?.startsWith('CMD#CREATE#')).length, 2);
  const ledger = rows.find(i => i.SK.S === 'CMD#CREATE#' + k && i.PK.S === 'U#host')!;
  assert.deepEqual(Object.keys(ledger).sort(), ['PK','SK','digest','purgeAtEpoch','room','until'].sort());
  assert.equal(rows.filter(i => i.SK.S?.startsWith('R#')).length, 2);
});
test('lost transaction acknowledgement is resolved from durable ledger', async () => {
  const k = randomUUID();
  let drop = true;
  client.middlewareStack.add((next, ctx) => async args => {
    const result = await next(args);
    if (ctx.commandName === 'TransactWriteItemsCommand' && drop) { drop = false; throw new Error('synthetic lost response'); }
    return result;
  }, { step: 'initialize', name: 'lostResponse' });
  try {
    const first = await api.create(owner, k, req);
    assert.equal(drop, false);
    assert.equal((await api.create(owner, k, req)).data.id, first.data.id);
  } finally { client.middlewareStack.remove('lostResponse'); }
});
test('host, member and outsider projections exclude subjects, drafts and private state', async () => {
  const first = await api.create(owner, randomUUID(), req);
  const rid = first.data.id;
  const { Item } = await client.send(new GetItemCommand({
    TableName, Key: { PK: { S: 'R#' + rid }, SK: { S: 'STATE' } }, ConsistentRead: true,
  }));
  const state = JSON.parse(Item!.state.S!) as RoomState;
  state.seats[0].wish = ['secret-host-draft'];
  state.seats.push({ seat: 'seat-2', subject: member.subject, display: 'Snow', active: true,
    readyEpoch: null, wish: ['secret-member-draft'], avoidSeatIds: [state.seats[0].seat] });
  state.revision++;
  await client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
  const h = await api.read(owner, rid), m = await api.read(member, rid);
  assert.equal(h.data.role, 'playing-host');
  assert.equal(m.data.role, 'participant');
  assert.equal('readiness' in h.data, true);
  assert.equal('readiness' in m.data, false);
  assert.equal('ownDraft' in h.data, false);
  assert.equal('ownDraft' in m.data, true);
  assert.ok(!JSON.stringify(h).includes('secret-member-draft'));
  assert.ok(!JSON.stringify(m).includes('secret-host-draft'));
  assert.ok(!JSON.stringify(m).includes('subject'));
  assert.ok(!JSON.stringify(h).includes('termsDigest'));
  await assert.rejects(api.read(other, rid), error('UNAVAILABLE'));
  const non = await api.create(owner, randomUUID(), { ...req, plays: false });
  assert.equal(non.data.role, 'non-playing-host');
  assert.equal(non.data.self.seat, null);
});
test('disabled and cutoff profiles deny read, new command and retries', async () => {
  const k = randomUUID(), r = await api.create(owner, k, req);
  try {
    for (const [disabled, cutoff] of [[true, 0], [false, issuedAt]] as const) {
      await profile(owner.subject, disabled, cutoff);
      await assert.rejects(api.read(owner, r.data.id), error('UNAUTHENTICATED'));
      await assert.rejects(api.create(owner, k, req), error('UNAUTHENTICATED'));
      await assert.rejects(api.create(owner, randomUUID(), req), error('UNAUTHENTICATED'));
    }
  } finally { await profile(owner.subject); }
});
test('strict inputs, deadline bounds, unavailable settlement and expired room awaiting TTL', async () => {
  for (const bad of [
    { ...req, extra: true }, { ...req, title: ' ' }, { ...req, budgetINR: 100001 },
    { ...req, title: '<Winter>' }, { ...req, title: 'Winter\u202e' },
    { ...req, joinBy: new Date(now - 1).toISOString() },
    { ...req, sendBy: new Date(now + 10_799_999).toISOString() },
    { ...req, openAt: new Date(now + 31 * 86_400_000).toISOString() },
  ]) await assert.rejects(api.create(owner, randomUUID(), bad), error('INVALID'));
  await assert.rejects(api.create(owner, 'not-uuid', req), error('INVALID'));
  await assert.rejects(api.create(owner, randomUUID(), { ...req, settlement: 'solana-devnet-memo' }), error('PAUSED'));
  const r = await api.create(owner, randomUUID(), req);
  clock = Date.parse(req.openAt) + 14 * 86_400_000;
  try {
    await assert.rejects(api.read(owner, r.data.id), error('EXPIRED'));
    await assert.rejects(api.read(other, r.data.id), error('UNAVAILABLE'));
  } finally { clock = now; }
});

test('a conflicting post-commit read retries without repeating the write or masking other failures', async () => {
  let reads = 0, writes = 0, code = 'TransactionConflict';
  client.middlewareStack.add((next, ctx) => async args => {
    if (ctx.commandName === 'TransactWriteItemsCommand') writes++;
    if (ctx.commandName === 'TransactGetItemsCommand' && ++reads !== 3) {
      throw new TransactionCanceledException({ $metadata: {}, message: 'synthetic',
        CancellationReasons: [{ Code: 'None' }, { Code: code }] });
    }
    return next(args);
  }, { step: 'initialize', name: 'conflictingRead' });
  try {
    const room = await api.create(owner, randomUUID(), req);
    assert.equal(writes, 1);
    assert.equal(reads, 3);
    await assert.rejects(api.read(owner, room.data.id), TransactionCanceledException);
    assert.equal(reads, 6);
    code = 'ValidationError';
    await assert.rejects(api.read(owner, room.data.id), TransactionCanceledException);
    assert.equal(reads, 7);
  } finally { client.middlewareStack.remove('conflictingRead'); }
});

test('Devnet cutover rejects server-only creates and preserves existing room retries during a pause', async () => {
  const k = randomUUID();
  const old = await api.create(owner, k, req);
  const paused = createRoomService(client, TableName, { clock: () => clock, admission: 'paused' });
  assert.equal((await paused.create(owner, k, req)).data.id, old.data.id);
  await assert.rejects(paused.create(owner, randomUUID(), req), error('PAUSED'));
  const anchoring = { publisher: '1'.repeat(32), network: 'devnet', genesis: '2'.repeat(32),
    program: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' } as const;
  const enabled = createRoomService(client, TableName, { clock: () => clock, admission: 'solana-devnet-memo', anchoring });
  await assert.rejects(enabled.create(owner, randomUUID(), req), error('PAUSED'));
  const fresh = await enabled.create(owner, randomUUID(), { ...req, settlement: 'solana-devnet-memo' });
  assert.equal(fresh.data.mode, 'solana-devnet-memo');
  assert.equal(fresh.data.pins?.publisher, anchoring.publisher);
  assert.equal((await enabled.read(owner, old.data.id)).data.mode, 'server-only');
});
