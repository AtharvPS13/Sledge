import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { TransactionCanceledException, GetItemCommand, PutItemCommand, DeleteTableCommand, ScanCommand } from '@aws-sdk/client-dynamodb';
import { init, localStore } from '../../../infra/local/store.ts';
import { createRoomService, encodeRoom, type RoomState, type CreateRoom } from './rooms.ts';
import { createSeatService } from './seats.ts';
const store = localStore({ FIXTURE_NAMESPACE: 'b3-' + randomUUID().slice(0, 8) });
const { client, TableName } = store;
const now = Date.now(), day = 86_400_000;
let clock = now;
const rooms = createRoomService(client, TableName, { clock: () => clock });
const seats = createSeatService(client, TableName, { clock: () => clock, emailMacKey: randomBytes(32) });
const key = randomUUID;
const req: CreateRoom = { title: 'Exchange', budgetINR: 500, plays: false, giftMode: 'either',
  settlement: 'server-only', joinBy: new Date(now + 2 * day).toISOString(),
  sendBy: new Date(now + 3 * day).toISOString(), openAt: new Date(now + 4 * day).toISOString() };
async function actor(address?: string) {
  const subject = randomUUID();
  await client.send(new PutItemCommand({ TableName, Item: {
    PK: { S: 'U#' + subject }, SK: { S: 'PROFILE' }, disabled: { BOOL: false }, sessionCutoff: { N: '0' },
  } }));
  return { subject, issuedAt: Math.floor(now / 1000), email: address ?? subject + '@test.example' };
}
async function create(plays = false) {
  const host = await actor(), room = await rooms.create(host, key(), { ...req, plays });
  return { host, rid: room.data.id, revision: room.revision };
}
async function issue(host: Awaited<ReturnType<typeof actor>>, rid: string, email: string) {
  const revision = (await rooms.read(host, rid)).revision;
  const k = key(), result = await seats.createInvite(host, rid, k, revision, { email });
  assert.ok('invite' in result);
  return { ...result.invite!, room: result.room, k, revision };
}
async function join(p: Awaited<ReturnType<typeof actor>>, rid: string, token: string, alias: string) {
  const offer = await seats.preview(p, rid, token), k = key();
  const body = { token, alias, termsDigest: offer.termsDigest, consent: true };
  return { room: await seats.join(p, rid, k, offer.revision, body), k, body, revision: offer.revision };
}
const err = (message: string) => ({ message });
before(() => init(store));
after(async () => { await client.send(new DeleteTableCommand({ TableName })); client.destroy(); });
test('plain text checks preserve the invitation, role and revision until a valid submission', async () => {
  const { host, rid, revision } = await create(), member = await actor();
  await assert.rejects(seats.createInvite(host, rid, key(), revision, { email: '<Mira>@example.test' }), err('INVALID'));
  const { token } = await issue(host, rid, member.email);
  const offer = await seats.preview(member, rid, token);
  const input = { token, termsDigest: offer.termsDigest, consent: true };
  for (const alias of ['Mira()', '<Winter>', 'A\u202eB']) {
    await assert.rejects(seats.join(member, rid, key(), offer.revision, { ...input, alias }), err('INVALID'));
  }
  assert.equal((await rooms.read(host, rid)).revision, offer.revision);
  const joined = await seats.join(member, rid, key(), offer.revision, { ...input, alias: 'तारा 林' });
  assert.equal(joined.data.role, 'participant');
  await assert.rejects(seats.saveCard(member, rid, key(), joined.revision, {
    rosterEpoch: joined.data.epoch, wish: ['Paper\u2067'], avoidSeatIds: [],
  }), err('INVALID'));
  assert.equal((await rooms.read(member, rid)).revision, joined.revision);
  assert.deepEqual((await seats.ownCard(member, rid)).wish, []);
});

test('wrong inbox, canonical email, no plaintext email/token, replay and duplicate subject', async () => {
  const { host, rid } = await create();
  const a = await actor(' Mixed+tag@Test.Example '), b = await actor();
  const inv = await issue(host, rid, a.email);
  await assert.rejects(seats.preview(b, rid, inv.token), err('UNAVAILABLE'));
  const prev = await seats.preview(a, rid, inv.token);
  assert.equal('emailMac' in prev, false);
  const replay = await seats.createInvite(host, rid, inv.k, inv.revision, { email: a.email.trim().toLowerCase() });
  assert.ok('reissue' in replay && replay.reissue);
  assert.ok(!JSON.stringify(replay).includes(inv.token));
  const j = await join(a, rid, inv.token, 'Snow');
  assert.equal(j.room.data.role, 'participant');
  assert.equal((await seats.join(a, rid, j.k, j.revision, j.body)).data.self.seat, j.room.data.self.seat);
  const second = await issue(host, rid, a.email), offer = await seats.preview(a, rid, second.token);
  await assert.rejects(seats.join(a, rid, key(), offer.revision, { token: second.token, alias: 'Again', termsDigest: offer.termsDigest, consent: true }), err('UNAVAILABLE'));
  const raw = JSON.stringify((await client.send(new ScanCommand({ TableName }))).Items);
  assert.ok(!raw.includes(inv.token));
  assert.ok(!raw.toLowerCase().includes('mixed+tag@test.example'));
});
test('reissue, revoke, expired invitation (before TTL deletion), and stale terms', async () => {
  const { host, rid } = await create();
  const a = await actor(), old = await issue(host, rid, a.email), current = await issue(host, rid, a.email);
  await assert.rejects(seats.preview(a, rid, old.token), err('UNAVAILABLE'));
  const offer = await seats.preview(a, rid, current.token);
  await assert.rejects(seats.join(a, rid, key(), offer.revision, { token: current.token, alias: 'A', termsDigest: 'x'.repeat(43), consent: true }), err('STALE'));
  await seats.revokeInvite(host, rid, key(), current.room.revision, current.id);
  await assert.rejects(seats.preview(a, rid, current.token), err('UNAVAILABLE'));
  const b = await actor(), expired = await issue(host, rid, b.email);
  clock = now + day;
  try { await assert.rejects(seats.preview(b, rid, expired.token), err('UNAVAILABLE')); } finally { clock = now; }
});
test('two subjects racing one token: one durable participant only', async () => {
  const { host, rid } = await create(), a = await actor('same@test.example'), b = await actor(a.email);
  const inv = await issue(host, rid, a.email);
  const offer = await seats.preview(a, rid, inv.token);
  const race = await Promise.allSettled([a,b].map((p,i) => seats.join(p, rid, key(), offer.revision,
    { token: inv.token, alias: 'Seat'+i, termsDigest: offer.termsDigest, consent: true })));
  assert.equal(race.filter(x => x.status === 'fulfilled').length, 1);
  assert.equal((await rooms.read(host, rid)).data.summary.active, 1);
});
test('two valid invites racing last seat: at most 12 players', async () => {
  const { host, rid } = await create(true);
  // Set up ten existing seats; the two competing admissions use the real transaction.
  const item = (await client.send(new GetItemCommand({ TableName,
    Key: { PK: { S: 'R#'+rid }, SK: { S: 'STATE' } }, ConsistentRead: true }))).Item!;
  const state = JSON.parse(item.state.S!) as RoomState;
  for(let i=0;i<10;i++) state.seats.push({ seat: key(), subject: key(), display: 'Existing'+i, active: true, readyEpoch: null, wish: [], avoidSeatIds: [] });
  state.revision++;
  await client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
  const a = await actor(), b = await actor(), ia = await issue(host,rid,a.email), ib = await issue(host,rid,b.email);
  const offer = await seats.preview(a,rid,ia.token);
  const race = await Promise.allSettled([[a,ia],[b,ib]].map(([p, inv],i) =>
    seats.join(p as typeof a,rid,key(),offer.revision,{ token: (inv as typeof ia).token, alias: 'Last'+i,
      termsDigest: offer.termsDigest, consent: true })));
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
  assert.equal((await rooms.read(host,rid)).data.summary.active,12);
});
test('roster invalidates readiness, own edit resets only own stamp, duplicate alias and private veto denied to peer/host', async () => {
  const { host, rid } = await create(true), a = await actor(), b = await actor();
  const ia = await issue(host,rid,a.email);
  let ra = (await join(a,rid,ia.token,'Alice')).room;
  ra = await seats.ready(a,rid,key(),ra.revision,{ rosterEpoch: ra.data.epoch, consent: true });
  assert.equal(ra.data.self.ready,true);
  const ib = await issue(host,rid,b.email), offer = await seats.preview(b,rid,ib.token);
  await assert.rejects(seats.join(b,rid,key(),offer.revision,{ token:ib.token,alias:'alice',termsDigest:offer.termsDigest,consent:true }),err('UNAVAILABLE'));
  let rb = (await join(b,rid,ib.token,'Bob')).room;
  assert.equal((await rooms.read(a,rid)).data.self.ready,false);
  await assert.rejects(seats.ready(a,rid,key(),rb.revision,{ rosterEpoch:ra.data.epoch,consent:true }),err('STALE'));
  rb = await seats.ready(b,rid,key(),rb.revision,{ rosterEpoch:rb.data.epoch,consent:true });
  ra = await seats.ready(a,rid,key(),rb.revision,{ rosterEpoch:rb.data.epoch,consent:true });
  const updated = await seats.saveCard(a,rid,key(),ra.revision,{ rosterEpoch:ra.data.epoch,wish:['Private wish'],avoidSeatIds:[rb.data.self.seat] });
  assert.equal(updated.data.self.ready,false);
  assert.equal((await rooms.read(b,rid)).data.self.ready,true);
  assert.ok(!JSON.stringify(await rooms.read(b,rid)).includes('Private wish'));
  assert.ok(!JSON.stringify(await rooms.read(host,rid)).includes('Private wish'));
  assert.deepEqual((await seats.ownCard(a,rid)).avoidSeatIds,[rb.data.self.seat]);
  await assert.rejects(seats.saveCard(a,rid,key(),updated.revision,{ rosterEpoch:updated.data.epoch,wish:['<script>'],avoidSeatIds:[] }),err('INVALID'));
  await assert.rejects(seats.saveCard(a,rid,key(),updated.revision,{ rosterEpoch:updated.data.epoch,wish:[],avoidSeatIds:[updated.data.self.seat] }),err('INVALID'));
});
test('throttle wrong inbox attempts (five per ten-minute bucket)', async () => {
  const { host,rid } = await create(), a = await actor(), wrong = await actor(), i = await issue(host,rid,a.email);
  for(let n=0;n<5;n++) await assert.rejects(seats.preview(wrong,rid,i.token),err('UNAVAILABLE'));
  await assert.rejects(seats.preview(wrong,rid,i.token),err('RATE_LIMITED'));
  clock += 600_000;
  try { await assert.rejects(seats.preview(wrong,rid,i.token),err('UNAVAILABLE')); } finally { clock = now; }
});
test('twelve outstanding invitations, reissue at limit, and owner-only mutation', async () => {
  const { host,rid } = await create(), outsider = await actor();
  let first;
  for(let n=0;n<12;n++) {
    const i = await issue(host,rid,'limit'+n+'@test.example');
    first ??= i;
  }
  const full = await rooms.read(host,rid);
  await assert.rejects(seats.createInvite(host,rid,key(),full.revision,{ email:'overflow@test.example' }),err('PAUSED'));
  await assert.rejects(seats.createInvite(outsider,rid,key(),full.revision,{ email:'bad@test.example' }),err('UNAVAILABLE'));
  await assert.rejects(seats.revokeInvite(outsider,rid,key(),full.revision,first!.id),err('UNAVAILABLE'));
  const replacement = await issue(host,rid,'limit0@test.example');
  assert.notEqual(replacement.id,first!.id);
  assert.equal(replacement.room.data.role,'non-playing-host');
  assert.equal('unusedInvites' in replacement.room.data && replacement.room.data.unusedInvites?.length,12);
});

test('a canceled join retries only the transaction and allocates one seat', async () => {
  const { host, rid } = await create();
  const player = await actor(), inv = await issue(host, rid, player.email);
  let writes = 0;
  client.middlewareStack.add((next, ctx) => async args => {
    if (ctx.commandName === 'TransactWriteItemsCommand' && ++writes === 1) {
      throw new TransactionCanceledException({ $metadata: {}, message: 'conflict',
        CancellationReasons: [{ Code: 'None' }, { Code: 'TransactionConflict' }] });
    }
    return next(args);
  }, { step: 'initialize', name: 'joinConflict' });
  try {
    const { room, k, body, revision } = await join(player, rid, inv.token, 'Robin');
    assert.equal(room.data.summary.active, 1);
    assert.equal((await seats.join(player, rid, k, revision, body)).revision, room.revision);
    assert.equal(writes, 2);
  } finally { client.middlewareStack.remove('joinConflict'); }
});
