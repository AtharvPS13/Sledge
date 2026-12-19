import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';
import { DeleteTableCommand, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { init, localStore } from '../../../infra/local/store.ts';
import { createRoomCommands } from './commands.ts';
import { postcards } from './postcards.ts';
import { createPrivacyService } from './privacy.ts';
import { createRepairService } from './repair.ts';
import { createDrawService } from './draw.ts';
import { createRoomService, encodeRoom, key, num, parseState, profileKey, roomKey, str, type RoomState } from './rooms.ts';

const store = localStore({ FIXTURE_NAMESPACE: 'b7-' + uuid().slice(0, 8) });
const { client, TableName } = store, now = Date.now(), clock = () => now;
const seconds = Math.floor(now / 1000);
const rooms = createRoomService(client, TableName, { clock });
const { get } = createRoomCommands(client, TableName, clock);
const repair = createRepairService(client, TableName, clock);
const draws = createDrawService(client, TableName, clock);
const privacy = createPrivacyService(client, TableName, { clock });
const day = (days: number) => new Date(now + days * 86400000).toISOString();
const err = (message: string) => ({ message });
const read = async (rid: string) => parseState(await get(roomKey(rid)));
const put = (Item: Parameters<typeof get>[0]) => client.send(new PutItemCommand({ TableName, Item }));
before(() => init(store));
after(async () => { await client.send(new DeleteTableCommand({ TableName })); client.destroy(); });
async function actor() {
  const p = { subject: uuid(), issuedAt: seconds };
  await put({ ...profileKey(p), disabled: { BOOL: false }, sessionCutoff: num(0) });
  return p;
}
async function fixture() {
  const people = await Promise.all(Array.from({ length: 5 }, actor));
  const host = people[0];
  const room = await rooms.create(host, uuid(), { title: 'Privacy', budgetINR: 500, plays: true, giftMode: 'bought',
    settlement: 'server-only', joinBy: day(1), sendBy: day(2), openAt: day(3) });
  const rid = room.data.id, state = await read(rid);
  state.phase = 'active'; state.activeVersion = state.revision = state.epoch = 1;
  state.seats = people.map((p, i) => ({ subject: p.subject, seat: uuid(), display: 'Synthetic' + i,
    active: true, readyEpoch: 1, wish: ['private-canary-' + i], avoidSeatIds: [] }));
  state.edges = state.seats.map((s, i) => ({ giver: s.seat, receiver: state.seats[(i + 1) % 5].seat,
    version: 1, assignmentId: uuid(), incomingRef: uuid(), status: i === 0 ? 'reserved' : 'acknowledged',
    openedVersion: 1, ackVersion: 1 }));
  await put(encodeRoom(state));
  for (const p of people) if (p !== host) await put({ ...key('U#' + p.subject, 'R#' + rid), room: str(rid) });
  return { rid, people, host, state };
}

test('report is opaque, self-scoped, rate-limited and case access is restricted to enabled stewards', async () => {
  const { rid, people, state } = await fixture();
  const [host, reporter, other] = people, steward = await actor();
  const scoped = createPrivacyService(client, TableName, { clock, stewards: [steward.subject] });
  const body = { reason: 'privacy-concern', contentRef: state.edges![1].assignmentId };
  const k = uuid();
  await assert.rejects(privacy.report(other, rid, uuid(), 1, body), err('UNAVAILABLE'));
  await assert.rejects(privacy.report(reporter, rid, uuid(), 1, { ...body, summary: 'CANARY' }), err('INVALID'));
  const result = await privacy.report(reporter, rid, k, 1, body);
  assert.deepEqual(await privacy.report(reporter, rid, k, 1, body), result);
  await assert.rejects(privacy.report(reporter, rid, k, 1, { ...body, reason: 'other' }), err('KEY_REUSED'));
  const caseRow = await get(key('R#' + rid, 'CASE#' + result.caseId));
  for (const canary of [reporter.subject, body.contentRef, 'private-canary', 'CANARY']) {
    assert.ok(!JSON.stringify(result).includes(canary));
    assert.ok(!JSON.stringify(caseRow).includes(canary));
    assert.ok(!JSON.stringify(await rooms.read(host, rid)).includes(canary));
  }
  await assert.rejects(scoped.readCase(host, rid, result.caseId), err('UNAVAILABLE'));
  await assert.rejects(scoped.readCase(reporter, rid, result.caseId), err('UNAVAILABLE'));
  assert.equal((await scoped.readCase(steward, rid, result.caseId)).reason, body.reason);
  for (let i = 2; i <= 5; i++) await privacy.report(reporter, rid, uuid(), i, { ...body, contentRef: rid });
  await assert.rejects(privacy.report(reporter, rid, uuid(), 6, { ...body, contentRef: rid }), err('RATE_LIMITED'));
  await put({ ...profileKey(steward), disabled: { BOOL: true }, sessionCutoff: num(seconds) });
  await assert.rejects(scoped.readCase(steward, rid, result.caseId), err('UNAUTHENTICATED'));
});

test('fresh disabling immediately denies existing tokens; paged restart scrubs active and historical seats without losing protected edges', async () => {
  const { rid, people, state } = await fixture();
  const p = people[1], past = await fixture();
  past.state.seats[3].subject = p.subject;
  past.state.seats[3].active = false;
  await put(encodeRoom(past.state)); // a past departure has no navigation pointer
  const deleteBody = { confirm: true, untrackedPurchase: false };
  await assert.rejects(privacy.disable({ ...p, authenticatedAt: seconds - 301 }, deleteBody), err('UNAUTHENTICATED'));
  await assert.rejects(privacy.disable({ ...p, authenticatedAt: seconds }, { ...deleteBody, confirm: false }), err('INVALID'));
  assert.deepEqual(await privacy.disable({ ...p, authenticatedAt: seconds }, deleteBody),
    { disabled: true, cleanupPending: true });
  await assert.rejects(rooms.read(p, rid), err('UNAUTHENTICATED'));
  await assert.rejects(draws.open(p, rid, uuid(), 1, { version: 1 }), err('UNAUTHENTICATED'));
  // Ensure the cleanup must checkpoint across several pages.
  for (let i = 0; i < 30; i++) await put(key('U#' + p.subject, 'OLD#' + i));
  await privacy.purgeAccount(p.subject);
  const job = key('U#' + p.subject, 'PURGE');
  assert.ok((await get(job))?.cursor?.M);
  const restarted = createPrivacyService(client, TableName, { clock });
  for (let i = 0; i < 100 && await get(job); i++) await restarted.sweepAccounts();
  assert.equal(await get(job), undefined);
  assert.equal((await get(profileKey(p)))?.disabled?.BOOL, true);
  assert.equal((await get(profileKey(p)))?.providerDeletionPending?.BOOL, true);
  assert.equal(await get(key('U#' + p.subject, 'R#' + rid)), undefined);
  assert.equal(await get(key('U#' + p.subject, 'OLD#1')), undefined);
  const held = await read(rid);
  assert.equal(held.phase, 'hold');
  assert.deepEqual(held.edges, state.edges);
  assert.ok(!JSON.stringify(held).includes(p.subject));
  assert.ok(!JSON.stringify(held).includes('private-canary-1'));
  assert.ok(!(await read(past.rid)).seats.some(s => s.subject === p.subject));
  assert.equal(await repair.resume(rid), false);
});

test('expiry denies reads before TTL and bounded sweeper deletes expired records while keeping live profile and publisher rows', async () => {
  const { rid, state, people } = await fixture();
  const p = people[2];
  await repair.leave(p, rid, uuid(), 1, { confirm: true, untrackedPurchase: true });
  const held = await read(rid);
  const report = await privacy.report(people[0], rid, uuid(), held.revision, { reason: 'other', contentRef: rid });
  const steward = await actor();
  const caseRow = (await get(key('R#' + rid, 'CASE#' + report.caseId)))!;
  caseRow.purgeAtEpoch = num(seconds - 1);
  await put(caseRow);
  const scoped = createPrivacyService(client, TableName, { clock, stewards: [steward.subject] });
  await assert.rejects(scoped.readCase(steward, rid, report.caseId), err('UNAVAILABLE'));
  const expired = await read(rid);
  expired.expiresAt = day(-1);
  await put(encodeRoom(expired));
  await assert.rejects(rooms.read(people[0], rid), err('EXPIRED'));
  const publisher = key('J#synthetic', 'V#00000001');
  await put({ ...publisher, purgeAtEpoch: num(seconds - 1) });
  let cursor: Awaited<ReturnType<typeof privacy.sweepExpired>>;
  do { cursor = await privacy.sweepExpired(cursor); } while (cursor);
  assert.equal(await get(roomKey(rid)), undefined);
  assert.equal(await get(key('U#' + people[0].subject, 'R#' + rid)), undefined);
  assert.equal(await get(key('R#' + rid, 'CASE#' + report.caseId)), undefined);
  assert.ok(await get(profileKey(people[0])));
  assert.ok(await get(publisher));
  await assert.rejects(rooms.read(people[0], rid), err('UNAVAILABLE'));
  assert.ok(state.edges);
});

test('account purge scrubs club seats, draws and blocks without lifting other holds or counting disabled reviewers', async () => {
  const [player, host, other, reviewer, backup] = await Promise.all(Array.from({ length: 5 }, actor));
  const gone = player.subject, a = host.subject, b = other.subject;
  const club = postcards(client, TableName, { hosts: [a], eligible: [a, b, gone],
    reviewers: [reviewer.subject, backup.subject] }, clock);
  const guard = key('PILOT', 'BLOCKS');
  await put({ ...guard, revision: num(5), body: str(JSON.stringify([[a, gone], [gone, b], [a, b]])) });
  const room = { deadline: now + 86_400_000, revision: 3, owner: a, theme: 'Books', listed: true,
    members: [a, b, gone], applicants: [a, b, gone].map(subject =>
      ({ subject, alias: uuid(), state: 'Approved', avoid: [gone], preference: 'Pines' })),
    prompts: [{ author: gone, hiddenBy: [] }, { author: a, hiddenBy: [gone] }], cases: [] };
  const opened = uuid(), drawn = uuid(), owned = uuid();
  for (const exchange of [
    { ...room, id: opened },
    { ...room, id: owned, owner: gone },
    { ...room, id: drawn, phase: 'Sending', edges: [[a, gone], [gone, b], [b, a]],
      deliveries: [{ from: gone, to: b }, { from: b, to: a }],
      cases: [{ reporter: gone, target: a, history: [{ actor: reviewer.subject, action: 'Suspend' }] },
        { reporter: b, target: gone, history: [] }] },
  ]) await put({ ...key('POSTCARDS', exchange.id), body: str(JSON.stringify(exchange)),
    revision: num(3), purgeAtEpoch: num(seconds + 86400) });

  async function remove(p: typeof player) {
    await privacy.disable({ ...p, authenticatedAt: seconds }, { confirm: true, untrackedPurchase: false });
    for (let i = 0; i < 100 && await privacy.purgeAccount(p.subject); i++) { /* restartable scan */ }
    assert.equal(await get(key('U#' + p.subject, 'PURGE')), undefined);
  }
  await remove(player);
  for (const id of [opened, owned, drawn]) {
    const row = (await get(key('POSTCARDS', id)))!;
    assert.ok(!row.body.S!.includes(gone));
    assert.equal(row.revision.N, '4');
    assert.equal(row.purgeAtEpoch.N, String(seconds + 86400));
    const clean = JSON.parse(row.body.S!);
    assert.equal(clean.revision, 4);
    assert.deepEqual(clean.members, [a, b]);
    assert.equal(clean.phase, id === drawn ? 'Hold' : undefined);
    assert.equal(clean.listed, id !== owned);
    assert.deepEqual(clean.prompts, [{ author: a, hiddenBy: [] }]);
    if (id === drawn) {
      assert.deepEqual(clean.edges, [[b, a]]);
      assert.deepEqual(clean.deliveries, [{ from: b, to: a }]);
    }
  }
  assert.deepEqual(JSON.parse((await get(guard))!.body.S!), [[a, b]]);
  assert.equal((await get(guard))!.revision.N, '6');
  assert.equal((await club.directory()).find(r => r.id === opened)?.status, 'Open');
  await assert.rejects(club.execute(host, { type: 'unlist', id: opened, revision: 3 }), err('STALE'));
  const review = (await club.directory(reviewer)).find(r => r.id === drawn);
  assert.ok(review && 'cases' in review && Array.isArray(review.cases));
  assert.equal(review.cases[1].alias, 'Former player');
  await remove(reviewer);
  const held = (await get(key('POSTCARDS', drawn)))!;
  assert.ok(!held.body.S!.includes(reviewer.subject));
  assert.equal(JSON.parse(held.body.S!).cases[0].history[0].action, 'Suspend');
  assert.equal((await club.directory()).find(r => r.id === opened)?.status, 'Paused');
  await assert.rejects(club.execute(host, { type: 'list', theme: 'Books' }), err('FORBIDDEN'));
});
