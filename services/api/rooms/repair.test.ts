import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';
import { DeleteTableCommand, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { init, localStore } from '../../../infra/local/store.ts';
import { createRoomCommands } from './commands.ts';
import { createDrawService } from './draw.ts';
import { createProgressService } from './progress.ts';
import { createRepairService } from './repair.ts';
import { createRoomService, encodeRoom, key, parseState, profileKey, roomKey, type RoomState } from './rooms.ts';

const store = localStore({ FIXTURE_NAMESPACE: 'b6-' + uuid().slice(0, 8) });
const { client, TableName } = store, now = Date.now(), clock = () => now;
const rooms = createRoomService(client, TableName, { clock });
const { get } = createRoomCommands(client, TableName, clock);
const draws = createDrawService(client, TableName, clock);
const progress = createProgressService(client, TableName, clock);
const service = createRepairService(client, TableName, clock);
const confirmed = { confirm: true, untrackedPurchase: false };
const day = (n: number) => new Date(now + n * 86_400_000).toISOString();
const read = async (rid: string) => parseState(await get(roomKey(rid)));
const write = (state: RoomState) => client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
const error = (message: string) => ({ message });
before(() => init(store));
after(async () => { await client.send(new DeleteTableCommand({ TableName })); client.destroy(); });

async function actor() {
  const p = { subject: uuid(), issuedAt: Math.floor(now / 1000) };
  await client.send(new PutItemCommand({ TableName, Item: {
    ...profileKey(p), disabled: { BOOL: false }, sessionCutoff: { N: '0' },
  } }));
  return p;
}
async function fixture(n = 5, plays = true) {
  const people = await Promise.all(Array.from({ length: n }, actor));
  const host = plays ? people[0] : await actor();
  const created = await rooms.create(host, uuid(), { title: 'Withdrawal', budgetINR: 700, plays, giftMode: 'bought',
    settlement: 'server-only', joinBy: day(1), sendBy: day(2), openAt: day(3) });
  const rid = created.data.id, state = await read(rid);
  state.phase = 'active';
  state.revision = state.activeVersion = state.epoch = 1;
  state.seats = people.map((p, i) => ({ seat: String(i + 1), subject: p.subject, display: 'Friend' + i,
    readyEpoch: 1, active: true, avoidSeatIds: [], wish: ['tea'] }));
  state.edges = state.seats.map((s, i) => ({ giver: s.seat, receiver: String((i + 1) % n + 1),
    status: 'acknowledged', version: 1, assignmentId: uuid(), incomingRef: uuid(), openedVersion: 1, ackVersion: 1 }));
  if (n === 10) {
    const mapping = [4, 8, 6, 7, 10, 9, 2, 5, 1, 3];
    state.edges.forEach((edge, i) => { edge.receiver = String(mapping[i]); });
    state.edges[1].status = 'reserved';
    state.edges[4].status = 'bought';
    for (const [a, b] of [[1, 7], [2, 5], [3, 9], [6, 10]]) state.seats[a - 1].avoidSeatIds.push(String(b));
  }
  await write(state);
  return { rid, state, people, host };
}

// Interleave a real competing write after the service has read the room but before its CAS.
function beforeWrite(command: string, compete: () => Promise<unknown>) {
  let armed = true;
  client.middlewareStack.add((next, context) => async args => {
    if (armed && context.commandName === command) {
      armed = false;
      await compete();
    }
    return next(args);
  }, { name: 'compete', step: 'initialize', override: true });
}

test('§14 revokes first, then a restarted worker atomically repairs two rows and renews all nine letters', async () => {
  const { rid, state, people, host } = await fixture(10);
  const leaver = people[3], k = uuid(), pointer = key('U#' + leaver.subject, 'R#' + rid);
  await client.send(new PutItemCommand({ TableName, Item: pointer }));
  const receipt = await service.leave(leaver, rid, k, 1, confirmed);
  assert.deepEqual(receipt, { operationId: k, phase: 'repairing', pollAfterMs: 1000 });
  assert.equal(await get(pointer), undefined);
  await assert.rejects(rooms.read(leaver, rid), error('UNAVAILABLE'));
  await assert.rejects(draws.open(leaver, rid, uuid(), 2, { version: 1 }), error('UNAVAILABLE'));
  await assert.rejects(draws.open(host, rid, uuid(), 2, { version: 1 }), error('PAUSED'));
  const fence = await read(rid);
  assert.deepEqual(fence.edges, state.edges);
  assert.deepEqual(fence.exitQueue, ['4']);
  assert.equal(fence.activeVersion, 1);
  const restarted = createRepairService(client, TableName, clock);
  await restarted.sweep();
  assert.equal(await restarted.resume(rid), false);
  const current = await read(rid), edges = current.edges!;
  assert.deepEqual([current.phase, current.activeVersion, current.revision, edges.length], ['active', 2, 3, 9]);
  assert.equal((await get(roomKey(rid)))?.duePK, undefined);
  assert.equal(current.exitQueue, undefined);
  assert.deepEqual(new Set(edges.map(e => e.receiver)), new Set(state.seats.map(s => s.seat).filter(s => s !== '4')));
  const changed = edges.filter(e => state.edges![Number(e.giver) - 1].receiver !== e.receiver);
  assert.equal(changed.length, 2);
  for (const edge of edges) {
    const old = state.edges![Number(edge.giver) - 1];
    assert.notEqual(edge.giver, edge.receiver);
    assert.notEqual(edge.giver, '4');
    assert.ok(!state.seats[Number(edge.giver) - 1].avoidSeatIds.includes(edge.receiver));
    assert.ok(!state.seats[Number(edge.receiver) - 1].avoidSeatIds.includes(edge.giver));
    assert.notEqual(edge.assignmentId, old.assignmentId);
    assert.notEqual(edge.incomingRef, old.incomingRef);
    assert.deepEqual([edge.version, edge.openedVersion, edge.ackVersion], [2, null, null]);
    if (old.status === 'acknowledged') assert.equal(edge.status, 'unseen');
    else assert.deepEqual([edge.receiver, edge.status], [old.receiver, old.status]);
    const view = await rooms.read(people[Number(edge.giver) - 1], rid);
    assert.equal(view.data.self.notice?.type, changed.includes(edge) ? 'CHECK_AGAIN' : 'UNCHANGED');
    assert.ok(!JSON.stringify(view).includes(edge.assignmentId));
    assert.ok(!('edges' in view.data));
  }
  assert.deepEqual(await service.leave(leaver, rid, k, 1, confirmed), receipt);
  await assert.rejects(service.leave(leaver, rid, k, 1, { ...confirmed, untrackedPurchase: true }), error('KEY_REUSED'));
  await assert.rejects(rooms.read(leaver, rid), error('UNAVAILABLE'));
  await assert.rejects(draws.open(host, rid, uuid(), 3, { version: 1 }), error('STALE'));
  const body = { version: 2, assignmentId: edges.find(e => e.giver === '2')!.assignmentId };
  const opened = await draws.open(people[1], rid, uuid(), 3, { version: 2 });
  await assert.rejects(progress.bought(people[1], rid, uuid(), opened.revision, body), error('PAUSED'));
  const ack = await progress.ack(people[1], rid, uuid(), opened.revision, body);
  assert.equal((await rooms.read(people[1], rid)).data.self.notice, null);
  await progress.bought(people[1], rid, uuid(), ack.revision, body);
});

test('reserve wins mid-exit, exit rereads the lock and holds with no release on another departure', async () => {
  const { rid, state, people } = await fixture();
  const body = { version: 1, assignmentId: state.edges![0].assignmentId };
  beforeWrite('TransactWriteItemsCommand', () => progress.reserve(people[0], rid, uuid(), 1, body));
  assert.deepEqual(await service.leave(people[1], rid, uuid(), 1, confirmed), { withdrawn: true, hold: true });
  assert.equal((await rooms.read(people[0], rid)).data.self.notice?.type, 'HOLD');
  await service.leave(people[2], rid, uuid(), 3, confirmed);
  assert.equal(await service.resume(rid), false);
  const final = await read(rid);
  assert.deepEqual([final.phase, final.edges![0].status, final.activeVersion, final.revision], ['hold', 'reserved', 1, 4]);
  await assert.rejects(progress.bought(people[0], rid, uuid(), 4, body), error('PAUSED'));
});

test('exit wins mid-reserve and a second exit prevents a stale worker from committing', async () => {
  const { rid, state, people } = await fixture(6);
  const body = { version: 1, assignmentId: state.edges![0].assignmentId };
  beforeWrite('TransactWriteItemsCommand', () => service.leave(people[1], rid, uuid(), 1, confirmed));
  await assert.rejects(progress.reserve(people[0], rid, uuid(), 1, body), error('STALE'));
  beforeWrite('PutItemCommand', () => service.leave(people[2], rid, uuid(), 2, confirmed));
  assert.equal(await service.resume(rid), false);
  const queued = await read(rid);
  assert.deepEqual(queued.exitQueue, ['2', '3']);
  assert.deepEqual(queued.edges, state.edges);
  assert.equal(await service.resume(rid), true);
  const final = await read(rid);
  assert.deepEqual([final.phase, final.activeVersion, final.revision, final.edges!.length], ['active', 2, 4, 4]);
  assert.ok(final.edges!.every(e => !['2', '3'].includes(e.giver) && !['2', '3'].includes(e.receiver)));
});

test('too few survivors, impossible exclusions, incident locks and off-system orders hold without exposing a card', async () => {
  for (const scenario of ['small', 'impossible', 'reserved', 'bought', 'sent', 'received', 'untracked'] as const) {
    const { rid, state, people } = await fixture(scenario === 'small' ? 4 : 5);
    if (scenario === 'impossible') {
      state.seats[1].avoidSeatIds = ['4'];
      for (const i of [0, 3, 4]) state.edges![i].status = 'reserved';
    } else if (scenario !== 'small' && scenario !== 'untracked') {
      state.edges![2].status = scenario;
    }
    await write(state);
    await service.leave(people[2], rid, uuid(), 1, { confirm: true, untrackedPurchase: scenario === 'untracked' });
    await service.resume(rid);
    const final = await read(rid);
    assert.equal(final.phase, 'hold', scenario);
    assert.equal(final.nextActionAt, undefined);
    assert.deepEqual(final.edges, state.edges);
    await assert.rejects(draws.open(people[0], rid, uuid(), final.revision, { version: 1 }), error('PAUSED'));
    await assert.rejects(rooms.read(people[2], rid), error('UNAVAILABLE'));
  }
});

test('sent and received obligations survive successive versions, old incoming references cannot confirm receipt', async () => {
  const { rid, state, people } = await fixture(6);
  state.edges![0].status = 'sent';
  state.edges![1].status = 'received';
  state.seats[0].avoidSeatIds = ['4'];
  await write(state);
  const old = await progress.incoming(people[1], rid);
  for (const i of [3, 4]) {
    await service.leave(people[i], rid, uuid(), (await read(rid)).revision, confirmed);
    assert.equal(await service.resume(rid), true);
  }
  const current = await read(rid), incoming = await progress.incoming(people[1], rid);
  assert.equal(incoming.version, 3);
  assert.notEqual(incoming.incomingRef, old.incomingRef);
  assert.equal(current.edges!.find(e => e.giver === '2')?.status, 'received');
  await assert.rejects(progress.received(people[1], rid, uuid(), current.revision, old), error('UNAVAILABLE'));
  await progress.received(people[1], rid, uuid(), current.revision, incoming);
});

test('pre-draw exit invalidates invitations, readiness and removed vetoes, host exit ends incomplete', async () => {
  const { rid, state, people, host } = await fixture();
  state.phase = 'open';
  state.activeVersion = null;
  delete state.edges;
  state.seats[0].avoidSeatIds = ['2'];
  state.seats[1].joinedRevision = 1;
  state.invites = [{ id: uuid(), digest: uuid(), expiresAt: day(1), emailMac: uuid() }];
  const invite = key('R#' + rid, 'INV#' + state.invites[0].digest);
  await client.send(new PutItemCommand({ TableName, Item: invite }));
  await write(state);
  await assert.rejects(service.leave(people[1], rid, uuid(), 0, confirmed), error('STALE'));
  await service.leave(people[1], rid, uuid(), 1, confirmed);
  assert.equal(await get(invite), undefined);
  const next = await read(rid);
  assert.deepEqual(next.seats[0].avoidSeatIds, []);
  assert.deepEqual((await rooms.read(host, rid)).data.summary, { active: 4, ready: 0 });
  assert.equal(next.epoch, 2);
  await service.leave(host, rid, uuid(), 2, confirmed);
  assert.equal((await read(rid)).closeReason, 'incomplete');
  await assert.rejects(rooms.read(host, rid), error('UNAVAILABLE'));
});

test('host loses access whether playing or organising, only a player triggers repair', async () => {
  for (const plays of [false, true]) {
    const { rid, host, state } = await fixture(5, plays);
    await service.leave(host, rid, uuid(), 1, confirmed);
    await assert.rejects(rooms.read(host, rid), error('UNAVAILABLE'));
    assert.equal(await service.resume(rid), plays);
    const next = await read(rid);
    assert.equal(next.phase, 'active');
    if (!plays) assert.deepEqual(next.edges, state.edges);
  }
});

test('self only, explicit confirmation, live profile, no private reactivation on expiry or pending settlement', async () => {
  const { rid, state, people } = await fixture();
  const p = people[1];
  await assert.rejects(service.leave(await actor(), rid, uuid(), 1, confirmed), error('UNAVAILABLE'));
  for (const body of [{ confirm: true }, { ...confirmed, confirm: false }, { ...confirmed, seat: '2' }]) {
    await assert.rejects(service.leave(p, rid, uuid(), 1, body), error('INVALID'));
  }
  const expired = createRepairService(client, TableName, () => Date.parse(state.expiresAt));
  await assert.rejects(expired.leave(p, rid, uuid(), 1, confirmed), error('EXPIRED'));
  const k = uuid();
  await service.leave(p, rid, k, 1, confirmed);
  assert.equal(await expired.resume(rid), false);
  await client.send(new PutItemCommand({ TableName, Item: {
    ...profileKey(p), disabled: { BOOL: true }, sessionCutoff: { N: '0' },
  } }));
  await assert.rejects(service.leave(p, rid, k, 1, confirmed), error('UNAUTHENTICATED'));
  const pending = await fixture();
  pending.state.phase = 'pending';
  pending.state.terms.settlement = 'solana-devnet-memo';
  await write(pending.state);
  await service.leave(pending.people[2], pending.rid, uuid(), 1, confirmed);
  const queued = await read(pending.rid);
  assert.equal(queued.phase, 'pending');
  assert.deepEqual(queued.edges, pending.state.edges);
  assert.deepEqual(queued.exitQueue, ['3']);
  assert.equal(await service.resume(pending.rid), false);
  await assert.rejects(rooms.read(pending.people[2], pending.rid), error('UNAVAILABLE'));
});

test('one invalid saved permutation holds without blocking the next room in the recovery sweep', async () => {
  const broken = await fixture(), valid = await fixture();
  broken.state.edges![1].receiver = broken.state.edges![0].receiver;
  await write(broken.state);
  for (const { people, rid } of [broken, valid]) await service.leave(people[3], rid, uuid(), 1, confirmed);
  await service.sweep();
  const held = await read(broken.rid);
  assert.equal(held.phase, 'hold');
  assert.deepEqual(held.edges, broken.state.edges);
  assert.equal((await read(valid.rid)).activeVersion, 2);
});
