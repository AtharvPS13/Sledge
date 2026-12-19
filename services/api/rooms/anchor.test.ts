import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';
import { DeleteTableCommand, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { init, localStore } from '../../../infra/local/store.ts';
import { encodeRecord } from '../../../packages/verification/index.ts';
import { verifyReceipt } from '../../../packages/verification/verify.ts';
import { publicationKey } from '../../publisher/job.ts';
import { createRoomCommands } from './commands.ts';
import { createDrawService } from './draw.ts';
import { createRepairService } from './repair.ts';
import { createProgressService } from './progress.ts';
import { createRoomService, encodeRoom, id, parseState, profileKey, roomKey, str, type RoomState } from './rooms.ts';

const store = localStore({ FIXTURE_NAMESPACE: 'b8-' + uuid().slice(0, 8) });
const { client, TableName } = store, now = Date.now(), clock = () => now;
const pins = { network: 'devnet', genesis: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG',
  publisher: '11111111111111111111111111111111', program: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' } as const;
const rooms = createRoomService(client, TableName, { clock, anchoring: pins });
const draws = createDrawService(client, TableName, clock), progress = createProgressService(client, TableName, clock);
const repair = () => createRepairService(client, TableName, clock);
const { get } = createRoomCommands(client, TableName, clock);
const read = async (rid: string) => parseState(await get(roomKey(rid)));
const write = (state: RoomState) => client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
const day = (n: number) => new Date(now + n * 86_400_000).toISOString();
const confirmed = { confirm: true, untrackedPurchase: false };
const syntheticSignature = '1'.repeat(64);
const err = (message: string) => ({ message });

before(() => init(store));
after(async () => { await client.send(new DeleteTableCommand({ TableName })); client.destroy(); });

async function actor() {
  const p = { subject: uuid(), issuedAt: Math.floor(now / 1000) };
  await client.send(new PutItemCommand({ TableName, Item: { ...profileKey(p), disabled: { BOOL: false }, sessionCutoff: { N: '0' } } }));
  return p;
}
async function fixture(n = 6, settlement: 'solana-devnet-memo' | 'server-only' = 'solana-devnet-memo') {
  const host = await actor(), people = await Promise.all(Array.from({ length: n }, actor));
  const created = await rooms.create(host, uuid(), { title: 'Private fixture', budgetINR: 700, plays: false, giftMode: 'bought',
    settlement, joinBy: day(1), sendBy: day(2), openAt: day(3) });
  const rid = created.data.id, state = await read(rid);
  state.phase = 'confirming'; state.epoch = 1;
  state.seats = people.map((p, i) => ({ seat: id(), subject: p.subject, display: 'Friend' + i,
    readyEpoch: 1, active: true, avoidSeatIds: [], wish: ['private-wish'] }));
  await write(state);
  return { rid, host, people, state };
}
async function start(f: Awaited<ReturnType<typeof fixture>>) {
  const r = await draws.draw(f.host, f.rid, uuid(), f.state.revision, { epoch: 1 });
  assert.equal(r.data.phase, 'pending'); assert.equal(r.activeVersion, null);
  return read(f.rid);
}
// Synthetic durable worker result only: no actual Solana transaction or live signature.
async function settle(state: RoomState, record?: string) {
  const job = state.pending!.job, row = (await get(publicationKey(job)))!;
  row.status = str('verified'); row.signature = str(syntheticSignature);
  row.signatures = { L: [str(syntheticSignature)] };
  if (record !== undefined) row.record = str(record);
  delete row.duePK; delete row.dueSK;
  await client.send(new PutItemCommand({ TableName, Item: row }));
}
test('atomic private snapshot/public-only job, restart sweep and current giver receipt', async () => {
  const f = await fixture();
  const state = await start(f), pending = state.pending!;
  assert.equal(state.edges, undefined); assert.equal(state.anchor, undefined);
  assert.deepEqual(Object.keys((await get(publicationKey(pending.job)))!).sort(),
    ['PK','SK','record','publisher','mode','createdAt','expiresAt','status','duePK','dueSK','fence','signatures'].sort());
  const publicJob = (await get(publicationKey(pending.job)))!;
  assert.equal(publicJob.record.S, encodeRecord(pending.job));
  for (const seat of state.seats) assert.ok(!JSON.stringify(publicJob).includes(seat.subject));
  assert.ok(!JSON.stringify(await rooms.read(f.host, f.rid)).includes(pending.witnesses[0].salt));
  assert.equal(await repair().resume(f.rid), false);
  await assert.rejects(draws.open(f.people[0], f.rid, uuid(), state.revision, { version: 1 }), err('PAUSED'));
  await assert.rejects(draws.receipt(f.people[0], f.rid), err('PAUSED'));
  await settle(state);
  await repair().sweep(); // restart after terminal worker save, without any in-memory wake
  const live = await read(f.rid);
  assert.equal(live.phase, 'active'); assert.equal(live.activeVersion, 1);
  assert.equal(live.pending, undefined); assert.equal(await repair().resume(f.rid), false);
  await assert.rejects(draws.receipt(f.people[0], f.rid), err('UNAVAILABLE'));
  await assert.rejects(draws.receipt(f.host, f.rid), err('UNAVAILABLE'));
  const opened = await draws.open(f.people[0], f.rid, uuid(), live.revision, { version: 1 });
  assert.equal(opened.data.kind, 'open');
  if (opened.data.kind !== 'open') throw Error('expected open');
  assert.equal(opened.data.verification, 'checking'); assert.ok(!opened.data.can.includes('reserve'));
  const witness = (await draws.receipt(f.people[0], f.rid)).data;
  assert.equal(witness.giver, live.seats[0].seat);
  assert.equal(witness.receiver, opened.data.recipient.seat);
  assert.equal(witness.signature, syntheticSignature);
  const binding = { pins: live.pins!, mode: witness.mode, self: witness.giver, recipient: witness.receiver,
    roster: live.seats.map(s => s.seat), version: 1, currentVersion: 1 };
  const mockRead = async () => ({ ...pins, signature: syntheticSignature, record: encodeRecord(pending.job), finalized: true, success: true });
  assert.equal(await verifyReceipt(witness, binding, mockRead), 'included');
  assert.equal(await verifyReceipt(witness, { ...binding, currentVersion: 2 }, mockRead), 'historical');
  await assert.rejects(draws.receipt(f.people[1], f.rid), err('UNAVAILABLE'));
  const ack = await progress.ack(f.people[0], f.rid, uuid(), opened.revision, { version: 1, assignmentId: opened.data.assignmentId });
  assert.equal(ack.data.kind, 'open');
  if (ack.data.kind !== 'open') throw Error('expected open');
  assert.ok(!ack.data.can.includes('reserve')); // UI must independently verify, never trust server badge
  await progress.reserve(f.people[0], f.rid, uuid(), ack.revision, { version: 1, assignmentId: opened.data.assignmentId });
});

test('job-key collision rolls back initial draw transaction', async () => {
  const f = await fixture();
  const key = publicationKey({ handle: f.state.pins!.handle, version: 1, root: '', previousRoot: '' });
  await client.send(new PutItemCommand({ TableName, Item: key }));
  await assert.rejects(draws.draw(f.host, f.rid, uuid(), f.state.revision, { epoch: 1 }));
  const state = await read(f.rid);
  assert.equal(state.phase, 'confirming'); assert.equal(state.pending, undefined);
  assert.equal(state.revision, f.state.revision);
});

test('withdrawal during initial pending withholds v1; fresh survivor snapshot uses v2 and links predecessor', async () => {
  const f = await fixture(), v1 = await start(f), old = v1.pending!;
  await repair().leave(f.people[0], f.rid, uuid(), v1.revision, confirmed);
  await assert.rejects(rooms.read(f.people[0], f.rid), err('UNAVAILABLE'));
  assert.deepEqual((await read(f.rid)).pending, old);
  await settle(v1);
  assert.equal(await repair().resume(f.rid), true);
  const hidden = await read(f.rid);
  assert.equal(hidden.phase, 'repairing'); assert.equal(hidden.activeVersion, null);
  assert.equal(hidden.anchor, undefined); assert.equal(hidden.settledHead?.root, old.job.root);
  await assert.rejects(draws.receipt(f.people[1], f.rid), err('PAUSED'));
  assert.equal(await repair().resume(f.rid), true);
  const v2 = await read(f.rid);
  assert.equal(v2.pending?.job.version, 2); assert.equal(v2.pending?.job.previousRoot, old.job.root);
  assert.equal(v2.pending?.edges.length, 5); assert.ok(v2.pending?.edges.every(e => e.giver !== v1.seats[0].seat && e.receiver !== v1.seats[0].seat));
  await settle(v2); await repair().resume(f.rid);
  assert.equal((await read(f.rid)).activeVersion, 2);
  await assert.rejects(draws.open(f.people[1], f.rid, uuid(), (await read(f.rid)).revision, { version: 1 }), err('STALE'));
});

test('two departures across pending repairs preserve last visible graph and never reuse withheld version', async () => {
  const f = await fixture(8), v1 = await start(f);
  await settle(v1); await repair().resume(f.rid);
  const live = await read(f.rid), locked = live.edges![0];
  // Use the production reserve state shape: protected edge whose endpoints will survive.
  locked.status = 'reserved'; locked.openedVersion = 1; locked.ackVersion = 1;
  await write(live);
  const leavers = live.seats.filter(s => s.seat !== locked.giver && s.seat !== locked.receiver)
    .slice(0, 2).map(s => f.people.find(p => p.subject === s.subject)!);
  await repair().leave(leavers[0], f.rid, uuid(), live.revision, confirmed);
  await repair().resume(f.rid);
  const v2 = await read(f.rid);
  assert.equal(v2.pending?.job.version, 2);
  assert.deepEqual(v2.edges, live.edges);
  await repair().leave(leavers[1], f.rid, uuid(), v2.revision, confirmed);
  await settle(v2); await repair().resume(f.rid);
  const withheld = await read(f.rid);
  assert.equal(withheld.activeVersion, 1); assert.deepEqual(withheld.edges, live.edges);
  assert.equal(withheld.settledHead?.version, 2); assert.equal(withheld.phase, 'repairing');
  await repair().resume(f.rid);
  const v3 = await read(f.rid);
  assert.equal(v3.pending?.job.version, 3); assert.equal(v3.pending?.job.previousRoot, v2.pending?.job.root);
  await settle(v3); await repair().resume(f.rid);
  const final = await read(f.rid);
  assert.equal(final.activeVersion, 3);
  const preserved = final.edges!.find(e => e.giver === locked.giver)!;
  assert.equal(preserved.receiver, locked.receiver); assert.equal(preserved.status, 'reserved');
  assert.equal(preserved.ackVersion, null);
  assert.notEqual(preserved.assignmentId, locked.assignmentId);
  assert.equal(final.anchor?.job.version, 3);
});

test('late departure wins activation CAS; retry withholds rather than returning a private graph', async () => {
  const f = await fixture(), v1 = await start(f);
  await settle(v1);
  let armed = true;
  client.middlewareStack.add((next, context) => async args => {
    if (armed && context.commandName === 'TransactWriteItemsCommand') {
      armed = false;
      await repair().leave(f.people[0], f.rid, uuid(), v1.revision, confirmed);
    }
    return next(args);
  }, { name: 'late-exit', step: 'initialize' });
  try { assert.equal(await repair().resume(f.rid), false); }
  finally { client.middlewareStack.remove('late-exit'); }
  assert.equal((await read(f.rid)).phase, 'pending');
  assert.equal(await repair().resume(f.rid), true);
  assert.equal((await read(f.rid)).activeVersion, null);
  assert.equal((await read(f.rid)).phase, 'repairing');
});

test('mismatched worker record and untracked purchase both fail closed', async () => {
  const f = await fixture(), v1 = await start(f);
  await settle(v1, 'mismatched');
  await repair().resume(f.rid);
  const held = await read(f.rid);
  assert.equal(held.phase, 'hold'); assert.equal(held.activeVersion, null); assert.equal(held.anchor, undefined);
  assert.equal(held.settledHead, undefined);
  const second = await fixture(), pending = await start(second);
  await repair().leave(second.people[0], second.rid, uuid(), pending.revision, { ...confirmed, untrackedPurchase: true });
  await settle(pending); await repair().resume(second.rid); await repair().resume(second.rid);
  assert.equal((await read(second.rid)).phase, 'hold');
  await assert.rejects(draws.receipt(second.people[1], second.rid), err('PAUSED'));
});

test('exact terminal row condition fences a changed publication result after read', async () => {
  const f = await fixture(), pending = await start(f);
  await settle(pending);
  let armed = true;
  client.middlewareStack.add((next, context) => async args => {
    if (armed && context.commandName === 'TransactWriteItemsCommand') {
      armed = false;
      // Simulate conflicting/corrupt terminal evidence between read and CAS.
      await settle(pending, 'mismatched-after-read');
    }
    return next(args);
  }, { name: 'changed-job', step: 'initialize' });
  try { assert.equal(await repair().resume(f.rid), false); }
  finally { client.middlewareStack.remove('changed-job'); }
  const unchanged = await read(f.rid);
  assert.equal(unchanged.phase, 'pending'); assert.equal(unchanged.activeVersion, null);
  assert.equal(unchanged.revision, pending.revision);
  assert.equal(await repair().resume(f.rid), true);
  assert.equal((await read(f.rid)).phase, 'hold');
});

test('V15 keeps publication pending while a separate server-only room draws and opens', async () => {
  // B8 supports Memo only. The local registry must stay outside the admission allowlist.
  const original = await fixture();
  const pending = await start(original);
  await assert.rejects(rooms.create(original.host, uuid(), {
    ...pending.terms, settlement: 'solana-devnet-registry',
  }), err('INVALID'));
  const job = publicationKey(pending.pending!.job);
  const row = await get(job);
  assert.ok(row);
  assert.equal(await repair().resume(original.rid), false);

  const fallback = await fixture(6, 'server-only');
  assert.notEqual(fallback.rid, original.rid);
  const draw = await draws.draw(fallback.host, fallback.rid, uuid(), fallback.state.revision, { epoch: 1 });
  assert.equal(draw.data.phase, 'active');
  const opened = await draws.open(fallback.people[0], fallback.rid, uuid(), draw.revision, { version: 1 });
  assert.equal(opened.data.kind, 'open');
  if (opened.data.kind === 'open') assert.equal(opened.data.verification, 'serverOnly');
  const state = await read(fallback.rid);
  assert.equal(state.terms.settlement, 'server-only');
  assert.equal(state.pins, undefined);
  assert.equal(state.pending, undefined);

  assert.equal(await repair().resume(original.rid), false);
  await assert.rejects(draws.open(original.people[0], original.rid, uuid(), pending.revision, { version: 1 }), err('PAUSED'));
  await assert.rejects(draws.receipt(original.people[0], original.rid), err('PAUSED'));
  assert.deepEqual(await read(original.rid), pending);
  assert.deepEqual(await get(job), row);
});
