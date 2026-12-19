import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { createPrivacyService } from './privacy.ts';
import { createRepairService } from './repair.ts';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID as uuid, sign } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { DeleteTableCommand, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { init, localStore } from '../../../infra/local/store.ts';
import { createLambdaAdapter } from './lambda-adapter.ts';
import { createMaintenance, createTransport } from './transport.ts';
import { createRoomService, encodeRoom, id, key, num, parseState, roomKey, str } from './rooms.ts';
import { publicationKey } from '../../publisher/job.ts';
import { createRoomCommands } from './commands.ts';
import { createEntryController, type EntryView } from '../../../apps/web/entry.ts';
import { createController, type View } from '../../../apps/web/controller.ts';

const store = localStore({ FIXTURE_NAMESPACE: 'b9-' + uuid().slice(0, 8) });
const { client, TableName } = store, { get } = createRoomCommands(client, TableName);
const signing = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...signing.publicKey.export({ format: 'jwk' }), kty: 'RSA', kid: 'fixture', alg: 'RS256', use: 'sig' };
const cognito = { userPoolId: 'ap-south-1_fixture', clientId: 'fixture', hostedOrigin: 'https://fixture.auth.ap-south-1.amazoncognito.com' };
const allowedOrigin = 'https://sledge.example.test', issuer = 'https://cognito-idp.ap-south-1.amazonaws.com/' + cognito.userPoolId;
const entries: unknown[] = [];
const transport = createTransport(client, TableName, { cognito, allowedOrigin, emailMacKey: Buffer.alloc(32, 1),
  log: entry => { entries.push(entry); },
  // Fixture Cognito userInfo endpoint; JWT checks still use the real signature verifier.
  fetchUserInfo: async (_url, init) => {
    const token = new Headers(init?.headers).get('authorization')!;
    const sub = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub;
    return Response.json({ sub, email: sub + '@example.test', email_verified: true });
  } });
transport.verifier.cacheJwks({ keys: [jwk] });
const gateway = createLambdaAdapter(allowedOrigin, async () => transport, createMaintenance(client, TableName));
const sweep = async () => (await gateway.maintenance({ kind: 'maintenance' })).ok;
const server = createServer(async (req, res) => {
  // Emulate HTTP API payload v2 over loopback. Only the fixture controls the JWT keys.
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  const url = new URL(req.url!, 'http://127.0.0.1');
  const result = await gateway.http({
    version: '2.0', rawPath: url.pathname, rawQueryString: url.search.slice(1),
    requestContext: { http: { method: req.method } }, headers: req.headers,
    isBase64Encoded: false, body: chunks.length ? Buffer.concat(chunks).toString('utf8') : null,
  });
  res.writeHead(result.statusCode, result.headers);
  res.end(result.body);
});
let base: string;
before(async () => {
  await init(store);
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No fixture listener');
  base = 'http://127.0.0.1:' + address.port;
});
after(async () => {
  server.close(); await once(server, 'close');
  await client.send(new DeleteTableCommand({ TableName })); client.destroy();
});
async function actor() {
  const subject = uuid();
  await client.send(new PutItemCommand({ TableName, Item: { ...key('U#' + subject, 'PROFILE'),
    disabled: { BOOL: false }, sessionCutoff: num(0) } }));
  return subject;
}
function bearer(subject: string, patch: object = {}) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const message = b64({ alg: 'RS256', kid: 'fixture' }) + '.' + b64({ sub: subject, iss: issuer,
    iat: now, exp: now + 600, auth_time: now, client_id: cognito.clientId, token_use: 'access', scope: 'openid', ...patch });
  return 'Bearer ' + message + '.' + sign('RSA-SHA256', Buffer.from(message), signing.privateKey).toString('base64url');
}
async function request(path: string, method = 'GET', token?: string, data?: unknown, headers: Record<string,string> = {}) {
  return fetch(base + path, { method, headers: { origin: allowedOrigin, ...(token ? { authorization: token } : {}),
    ...(data === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
}
test('a private pass has two atomic renames and unlimited outfit edits', async () => {
  const token = bearer(await actor()), route = '/v1/me/pass';
  const outfit = { portrait: 'Winter elf', scarf: 'Plum', sky: 'Dawn', hat: 'Crown', glasses: 'Round', knit: 'Solid' };
  const save = (name: string, revision: number, extra = {}) =>
    request(route, 'PUT', token, { ...outfit, name, ...extra }, { 'if-match': '"' + revision + '"' });
  assert.equal((await request(route)).status, 401);
  assert.equal((await save('<Mira>', 0)).status, 400);
  assert.equal((await save('Frost', 0, { changes: 0 })).status, 400);
  assert.equal((await (await save('Frost', 0)).json()).pass.changes, 0);
  assert.equal((await (await save(' Frost ', 1, { hat: 'Classic' })).json()).pass.changes, 0);
  const race = await Promise.all([save('A', 2), save('B', 2)]);
  assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
  assert.equal((await (await save('C', 3)).json()).pass.changes, 2);
  assert.equal((await save('D', 4)).status, 409);
  assert.equal((await save('C', 4, { scarf: 'Rose' })).status, 200);
  assert.equal((await (await request(route, 'GET', bearer(await actor()))).json()).pass, null);
});

const day = (n: number) => new Date(Date.now() + 86_400_000 * n).toISOString();
const terms = { title: 'PRIVATE-TRANSPORT-CANARY', budgetINR: 700, plays: true, giftMode: 'bought', settlement: 'server-only',
  joinBy: day(1), sendBy: day(2), openAt: day(3) };
const command = (revision: number) => ({ 'if-match': '"' + revision + '"', 'idempotency-key': uuid() });

test('C8: four signed sessions reveal only their own assignment and a protected exit holds the room', async t => {
  const players = await Promise.all(['Pine', 'Maple', 'Birch', 'Aspen'].map(async alias => {
    const subject = await actor(), token = bearer(subject);
    const entry = clientFor(subject);
    let view: View = {};
    const wire: string[] = [];
    const room = createController({ origin: allowedOrigin, accessToken: () => token.slice(7),
      render: next => { view = next; },
      send: async req => {
        const headers = new Headers(req.headers);
        headers.set('origin', allowedOrigin);
        const response = await fetch(base + new URL(req.url).pathname, {
          method: req.method, headers, body: req.body ? await req.text() : undefined,
        });
        wire.push(await response.clone().text());
        return response;
      } });
    t.after(() => { room.dispose(); entry.controller.dispose(); });
    return { alias, subject, token, entry, room, wire, view: () => view, rev: () => view.room!.revision };
  }));
  const [host, ...guests] = players;
  await host.entry.controller.create({ ...terms, settlement: 'server-only', giftMode: 'bought' });
  const rid = host.entry.last().room!.id;
  for (const guest of guests) {
    await host.entry.controller.select(rid);
    const link = await host.entry.controller.createInvite(guest.subject + '@example.test');
    assert.ok(link);
    guest.entry.capture(link);
    await guest.entry.controller.preview();
    await guest.entry.controller.accept(guest.alias, true);
    assert.equal(guest.entry.last().room?.role, 'participant');
  }
  await host.room.enter(rid, 'host');
  await host.room.act({ type: 'freeze', revision: host.rev() });
  for (const p of players) {
    await p.room.enter(rid, 'player');
    await p.room.act({ type: 'saveCard', revision: p.rev(), draft: { wish: [p.alias + ' wish'], avoidSeatIds: [] } });
    await p.room.act({ type: 'ready', revision: p.rev(), consent: true });
    assert.equal(p.view().room?.self.ready, true);
  }
  await host.room.enter(rid, 'host');
  assert.equal(host.view().room?.summary.ready, 4);
  await host.room.act({ type: 'draw', revision: host.rev() });
  assert.equal(host.view().room?.phase, 'active');
  assert.ok(players.every(p => p.wire.every(raw => !/recipient|assignmentId|edges|witnesses/.test(raw))));
  for (const p of players) {
    await p.room.enter(rid, 'player');
    assert.equal(p.view().letter, undefined);
    await p.room.act({ type: 'open', revision: p.rev() });
    const letter = p.view().letter;
    assert.ok(letter);
    assert.notEqual(letter.recipient.seat, p.view().room?.self.seat);
    assert.equal(letter.recipient.wish.length, 1);
    assert.equal(p.wire.join('').match(/"recipient":/g)?.length, 1);
  }
  const path = '/v1/rooms/' + rid + '/me/';
  const guest = guests.at(-1)!;
  const spoof = await request(path + 'open', 'POST', host.token,
    { version: 1, giver: guest.view().room!.self.seat }, command(guest.rev()));
  assert.equal(spoof.status, 400);
  assert.ok(!/recipient|assignmentId|wish/.test(await spoof.text()));
  const assignmentId = guest.view().letter!.assignmentId;
  assert.ok(host.wire.every(raw => !raw.includes(assignmentId)));
  for (const type of ['ack', 'reserve'] as const) {
    await guest.room.act({ type, revision: guest.rev(), version: 1, assignmentId });
  }
  assert.equal(guest.view().canOrder, true);
  await guest.room.act({ type: 'leave', revision: guest.rev(), confirm: true, untrackedPurchase: false });
  assert.equal(guest.view().withdrawn, 'hold');
  assert.equal(guest.view().letter, undefined);
  await host.room.poll();
  assert.equal(host.view().room?.phase, 'hold');
  assert.equal(host.view().letter, undefined);
  assert.ok(!host.view().canOrder);
});

test('real HTTP CORS, JWT verification and exact private role checks; no private identifiers in logs', async () => {
  const owner = await actor(), other = await actor(), token = bearer(owner);
  const denied = await request('/v1/health', 'GET', undefined, undefined, { origin: 'https://evil.test' });
  assert.equal(denied.status, 403); assert.equal(denied.headers.get('access-control-allow-origin'), null);
  const lookalike = await request('/v1/me/rooms', 'GET', token, undefined, { origin: allowedOrigin + '.invalid' });
  assert.equal(lookalike.status, 403);
  assert.equal(lookalike.headers.get('access-control-allow-origin'), null);
  assert.equal(lookalike.headers.get('cache-control'), 'private, no-store');
  const preflight = await request('/v1/rooms', 'OPTIONS', undefined, undefined, {
    'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization, content-type, if-match',
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin);
  assert.equal((await request('/v1/rooms', 'OPTIONS', undefined, undefined, {
    'access-control-request-method': 'POST', 'access-control-request-headers': 'x-test-subject',
  })).status, 403);
  assert.equal((await request('/v1/me/rooms', 'GET', undefined, undefined, { 'x-test-subject': owner })).status, 401);
  assert.equal((await request('/v1/me/rooms', 'GET', bearer(owner, { token_use: 'id' }))).status, 401);
  assert.equal((await request('/v1/rooms', 'POST', token, { ...terms, owner: other }, command(0))).status, 400);
  const created = await request('/v1/rooms', 'POST', token, terms, command(0));
  assert.equal(created.status, 201); assert.equal(created.headers.get('cache-control'), 'private, no-store');
  const rid = (await created.json()).data.id, path = '/v1/rooms/' + rid;
  assert.equal((await request(path, 'GET', bearer(other))).status, 404);
  assert.equal((await request(path + '/freeze', 'POST', bearer(other), { epoch: 0 }, command(0))).status, 404);
  assert.equal((await request(path + '/freeze', 'POST', token, { epoch: 0 }, command(0))).status, 200);
  const stale = await request(path + '/me/card', 'PUT', token, { rosterEpoch: 1, wish: ['tea'], avoidSeatIds: [] }, command(0));
  assert.equal(stale.status, 409); assert.equal((await stale.json()).error.code, 'STALE');
  assert.equal((await request(path + '/me/card', 'PUT', token, { rosterEpoch: 1, wish: ['x'.repeat(17000)], avoidSeatIds: [] }, command(1))).status, 400);
  const list = await request('/v1/me/rooms', 'GET', token);
  assert.ok((await list.json()).data.some((r: { id: string }) => r.id === rid));
  assert.equal((await request('/v1/maintenance', 'POST', token, {})).status, 404);
  assert.equal((await request(path + '/cases/fake', 'GET', token)).status, 404);
  const serialized = JSON.stringify(entries);
  for (const secret of [owner, other, token, rid, terms.title]) assert.ok(!serialized.includes(secret));
  assert.ok(entries.length > 0);
  assert.ok(entries.every(e => Object.keys(e as object).sort().join(',') === 'action,latencyMs,requestId,status'));
});

async function activeRoom() {
  const people = await Promise.all(Array.from({ length: 5 }, actor));
  const token = bearer(people[0]), created = await request('/v1/rooms', 'POST', token, terms, command(0));
  const rid = (await created.json()).data.id, path = '/v1/rooms/' + rid;
  const state = parseState(await get(roomKey(rid)));
  state.phase = 'active'; state.revision = state.activeVersion = state.epoch = 1;
  state.seats = people.map((subject, i) => ({ subject, seat: uuid(), display: 'Fixture ' + i, active: true,
    readyEpoch: 1, wish: [], avoidSeatIds: [] }));
  state.edges = state.seats.map((s, i) => ({ giver: s.seat, receiver: state.seats[(i + 1) % 5].seat,
    version: 1, assignmentId: uuid(), incomingRef: uuid(), status: 'acknowledged', openedVersion: 1, ackVersion: 1 }));
  await client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
  return { people, token, rid, path, state };
}

test('private scheduler recovers a fenced room and deletion, while HTTP requires fresh identity', async () => {
  const { people, token, rid, path } = await activeRoom();
  const leaving = bearer(people[2]);
  const receipt = await request(path + '/me/leave', 'POST', leaving, { confirm: true, untrackedPurchase: false }, command(1));
  assert.equal(receipt.status, 202);
  assert.equal((await request(path, 'GET', leaving)).status, 404);
  assert.equal((await request(path + '/me/open', 'POST', token, { version: 1 }, command(2))).status, 409);
  assert.equal(await sweep(), true);
  assert.equal((await (await request(path, 'GET', token)).json()).activeVersion, 2);
  const deleteBody = { confirm: true, untrackedPurchase: false };
  const staleLogin = bearer(people[1], { auth_time: Math.floor(Date.now() / 1000) - 301 });
  assert.equal((await request('/v1/me', 'DELETE', staleLogin, deleteBody)).status, 401);
  const deleting = bearer(people[1]);
  assert.equal((await request('/v1/me', 'DELETE', deleting, deleteBody)).status, 202);
  assert.equal((await request(path, 'GET', deleting)).status, 401);
  for (let i = 0; i < 20 && await get(key('U#' + people[1], 'PURGE')); i++) await sweep();
  assert.equal(await get(key('U#' + people[1], 'PURGE')), undefined);
  const cleaned = parseState(await get(roomKey(rid)));
  assert.ok(!cleaned.seats.some(s => s.subject === people[1]));
  assert.ok(await get(key('SYS#MAINT', 'CURSOR')));
});

for (const winner of ['leave', 'reserve']) {
  test('HTTP reserve vs withdrawal: ' + winner + ' commits first, stale replay discloses no assignment', async () => {
    const { people, token, rid, path, state } = await activeRoom();
    const departing = bearer(people[1]), edge = state.edges![0];
    const canary = 'private-wish-' + uuid();
    state.seats[1].wish = [canary];
    state.seats[1].avoidSeatIds = [state.seats[4].seat];
    await client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
    const start = entries.length, headers = command(1);
    const reserve = () => request(path + '/me/reserve', 'POST', token,
      { version: 1, assignmentId: edge.assignmentId }, headers);
    const leave = () => request(path + '/me/leave', 'POST', departing,
      { confirm: true, untrackedPurchase: false }, command(1));

    // Force the winner between the loser's read and its conditional write. No timing sleeps.
    let first: Response | undefined;
    let armed = true;
    client.middlewareStack.add((next, context) => async args => {
      if (armed && context.commandName === 'TransactWriteItemsCommand') {
        armed = false;
        first = await (winner === 'leave' ? leave() : reserve());
      }
      return next(args);
    }, { step: 'initialize', name: 'httpRace' });
    let second: Response;
    try { second = await (winner === 'leave' ? reserve() : leave()); }
    finally { client.middlewareStack.remove('httpRace'); }
    assert.ok(first);
    const markers = [canary, state.seats[1].display, state.seats[4].seat, edge.assignmentId,
      edge.incomingRef, ...people, token, departing, headers['idempotency-key']];
    const safe = async (response: Response, status: number) => {
      assert.equal(response.status, status);
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      const body = await response.text();
      for (const marker of markers) assert.ok(!body.includes(marker));
      return JSON.parse(body);
    };
    if (winner === 'leave') {
      assert.equal((await safe(first, 202)).phase, 'repairing');
      assert.equal((await safe(second, 409)).error.code, 'STALE');
      assert.equal((await safe(await request(path, 'GET', token), 200)).data.phase, 'repairing');
    } else {
      assert.equal(first.status, 200);
      assert.equal(first.headers.get('cache-control'), 'private, no-store');
      assert.deepEqual((await first.json()).data.recipient.wish, [canary]);
      assert.deepEqual(await safe(second, 200), { withdrawn: true, hold: true });
    }
    await safe(await request(path, 'GET', departing), 404);
    await safe(await request(path + '/me/card', 'GET', departing), 404);
    // Restart from persisted state, without any of the first worker's closures.
    assert.ok(await createMaintenance(client, TableName)());
    const view = await safe(await request(path, 'GET', token), 200);
    const repaired = winner === 'leave';
    assert.deepEqual([view.data.phase, view.activeVersion, view.revision], [repaired ? 'active' : 'hold', repaired ? 2 : 1, 3]);
    assert.equal((await safe(await reserve(), 409)).error.code, repaired ? 'STALE' : 'PAUSED');
    const final = parseState(await get(roomKey(rid)));
    assert.equal(final.revision, 3);
    if (repaired) {
      assert.equal(final.edges!.length, 4);
      assert.ok(final.edges!.every(e => e.status === 'unseen' && e.receiver !== edge.receiver && e.giver !== edge.receiver));
    } else {
      assert.equal(final.edges![0].status, 'reserved');
      assert.equal(final.edges![0].assignmentId, edge.assignmentId);
    }
    const logs = entries.slice(start);
    assert.ok(logs.length >= 5);
    const ledger = await get(key('R#' + rid, 'CMD#' + people[0] + '#' + headers['idempotency-key']));
    if (repaired) assert.equal(ledger, undefined);
    else assert.deepEqual(Object.keys(ledger!).sort(), ['PK', 'SK', 'action', 'digest', 'purgeAtEpoch', 'revision', 'until']);
    const serialized = JSON.stringify(logs);
    for (const marker of [...markers, rid, terms.title]) assert.ok(!serialized.includes(marker));
  });
}

test('invite preview and join use verified provider email, never request identity', async () => {
  const host = await actor(), member = await actor(), stranger = await actor();
  const ownerToken = bearer(host), invitedToken = bearer(member);
  const create = await request('/v1/rooms', 'POST', ownerToken, terms, command(0));
  assert.equal(create.status, 201);
  const rid = (await create.json()).data.id, path = '/v1/rooms/' + rid;
  const invite = await request(path + '/invites', 'POST', ownerToken, { email: member + '@example.test' }, command(0));
  assert.equal(invite.status, 200);
  const { token } = (await invite.json()).invite;
  assert.equal((await request(path + '/preview', 'POST', bearer(stranger), { token })).status, 404);
  assert.equal((await request(path + '/preview', 'POST', bearer(stranger), { token, email: member + '@example.test' })).status, 400);
  const preview = await request(path + '/preview', 'POST', invitedToken, { token });
  assert.equal(preview.status, 200);
  const { termsDigest, revision } = await preview.json();
  const join = { token, alias: 'Friend', termsDigest, consent: true };
  assert.equal((await request(path + '/join', 'POST', invitedToken, join, command(revision))).status, 200);
  assert.equal((await request(path, 'GET', invitedToken)).status, 200);
  assert.equal((await request(path, 'GET', bearer(stranger))).status, 404);
  assert.ok(!JSON.stringify(entries).includes(token));
});

test('trusted provisioning is conditional after signature validation and never resurrects disabled tombstones', async () => {
  const provisioned = createTransport(client, TableName, { cognito, allowedOrigin, emailMacKey: Buffer.alloc(32, 1), provisionProfiles: true });
  provisioned.verifier.cacheJwks({ keys: [jwk] });
  const subject = uuid(), Key = key('U#' + subject, 'PROFILE');
  const call = (token: string) => provisioned.handle(new Request(allowedOrigin + '/v1/me/rooms', { headers: { authorization: token } }));
  assert.equal((await call(bearer(subject, { token_use: 'id' }))).status, 401);
  assert.equal(await get(Key), undefined);
  const token = bearer(subject);
  const first = await Promise.all([call(token), call(token)]);
  assert.deepEqual(first.map(r => r.status), [200, 200]);
  assert.equal((await get(Key))?.disabled?.BOOL, false);
  await client.send(new PutItemCommand({ TableName, Item: { ...Key, disabled: { BOOL: true }, sessionCutoff: num(0) } }));
  assert.equal((await call(token)).status, 401);
  assert.equal((await get(Key))?.disabled?.BOOL, true);
});

test('anchored receipt HTTP route is private, current-only and not a deployed anchor enable switch', async () => {
  const people = await Promise.all(Array.from({ length: 5 }, actor)), owner = await actor(), token = bearer(owner);
  const anchorTerms = { ...terms, plays: false, settlement: 'solana-devnet-memo' };
  assert.equal((await request('/v1/rooms', 'POST', token, anchorTerms, command(0))).status, 409);
  // Trusted service fixture only; HTTP cannot choose trusted pins or enable this mode.
  const anchored = createRoomService(client, TableName, { anchoring: { network: 'devnet',
    genesis: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', publisher: '11111111111111111111111111111111',
    program: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' } });
  const created = await anchored.create({ subject: owner, issuedAt: Math.floor(Date.now() / 1000) }, uuid(), anchorTerms);
  const rid = created.data.id, path = '/v1/rooms/' + rid;
  const state = parseState(await get(roomKey(rid)));
  state.phase = 'confirming'; state.epoch = 1;
  state.seats = people.map((subject, i) => ({ subject, seat: id(), display: 'Fixture ' + i, active: true,
    readyEpoch: 1, wish: ['private'], avoidSeatIds: [] }));
  await client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
  const drawn = await request(path + '/draw', 'POST', token, { epoch: 1 }, command(state.revision));
  assert.equal(drawn.status, 200); assert.equal((await drawn.json()).data.phase, 'pending');
  const member = bearer(people[0]);
  assert.equal((await request(path + '/me/receipt', 'GET', member)).status, 409);
  const pending = parseState(await get(roomKey(rid))).pending!;
  const job = (await get(publicationKey(pending.job)))!, signature = '1'.repeat(64);
  job.status = str('verified'); job.signature = str(signature); job.signatures = { L: [str(signature)] };
  delete job.duePK; delete job.dueSK;
  await client.send(new PutItemCommand({ TableName, Item: job }));
  assert.equal(await sweep(), true);
  const live = parseState(await get(roomKey(rid)));
  assert.equal(live.activeVersion, 1);
  assert.equal((await request(path + '/me/receipt', 'GET', member)).status, 404);
  assert.equal((await request(path + '/me/open', 'POST', member, { version: 1 }, command(live.revision))).status, 200);
  const receipt = await request(path + '/me/receipt', 'GET', member);
  assert.equal(receipt.status, 200); assert.equal(receipt.headers.get('cache-control'), 'private, no-store');
  const data = (await receipt.json()).data;
  assert.equal(data.giver, state.seats[0].seat);
  assert.equal(data.signature, signature);
  assert.equal((await request(path + '/me/receipt', 'GET', bearer(people[1]))).status, 404);
  assert.equal((await request(path + '/me/receipt', 'GET', token)).status, 404);
  assert.equal((await request(path + '/me/receipt', 'GET')).status, 401);
  assert.equal((await request(path + '/me/receipt?version=1', 'GET', member)).status, 400);
  assert.ok(!JSON.stringify(entries).includes(data.salt));
});

function clientFor(subject: string, loseJoin = false) {
    const views: EntryView[] = [], calls: { path: string, key: string | null, body: string | null }[] = [];
    const access = bearer(subject).slice(7);
    let lost = false;
    const controller = createEntryController({ appOrigin: allowedOrigin, apiOrigin: allowedOrigin,
      auth: { accessToken: () => access, start: async () => { throw Error('not a live login'); } },
      render: v => views.push(v),
      send: async req => {
        const url = new URL(req.url), headers = new Headers(req.headers);
        headers.set('origin', allowedOrigin);
        const body = req.body ? await req.text() : null;
        calls.push({ path: url.pathname + url.search, key: headers.get('idempotency-key'), body });
        const response = await fetch(base + url.pathname + url.search,
          { method: req.method, headers, body: body ?? undefined });
        if (loseJoin && !lost && url.pathname.endsWith('/join')) {
          lost = true; assert.equal(response.status, 200); await response.text(); throw Error('lost response');
        }
        return response;
      } });
    return { controller, views, calls, last: () => views.at(-1)!, capture: (link: string) => {
      const url = new URL(link);
      assert.equal(controller.captureInvite(url, path => assert.equal(path, url.pathname)), true);
    } };
}

test('C5 controller over signed HTTP: forwarded/expired/consumed links denied, lost join retries exactly once, resume works', async () => {
  const [owner, friend, wrong, expired] = await Promise.all(Array.from({ length: 4 }, actor));
  const host = clientFor(owner);
  await host.controller.create({ ...terms, budgetINR: 0 } as Parameters<typeof host.controller.create>[0]);
  const rid = host.last().room!.id, path = '/v1/rooms/' + rid;
  const link = await host.controller.createInvite(friend + '@example.test');
  assert.ok(link);
  const rawToken = new URL(link).hash.slice('#token='.length);
  assert.ok(!JSON.stringify(host.views).includes(rawToken));
  const forwarded = clientFor(wrong);
  forwarded.capture(link);
  await forwarded.controller.preview();
  assert.equal(forwarded.last().error?.code, 'UNAVAILABLE');
  await forwarded.controller.accept('Forwarded', true);
  assert.equal(forwarded.calls.length, 1);
  assert.equal((await request(path + '/join', 'POST', bearer(wrong),
    { token: rawToken, alias: 'Forwarded', termsDigest: 'A'.repeat(43), consent: true },
    command(host.last().room!.revision))).status, 404);
  const receiver = clientFor(friend, true);
  receiver.capture(link);
  await receiver.controller.preview();
  const offer = receiver.last().offer!;
  assert.ok(offer); assert.equal(offer.budgetINR, 0);
  await receiver.controller.accept('Friend', true);
  assert.equal(receiver.last().retryPending, true);
  await receiver.controller.retry();
  assert.equal(receiver.last().room?.role, 'participant');
  const joins = receiver.calls.filter(c => c.path.endsWith('/join'));
  assert.equal(joins.length, 2); assert.equal(joins[0].key, joins[1].key); assert.equal(joins[0].body, joins[1].body);
  const state = parseState(await get(roomKey(rid)));
  assert.equal(state.seats.filter(s => s.subject === friend).length, 1);
  assert.equal(state.seats.length, 2);
  const relaunch = clientFor(friend);
  await relaunch.controller.resume();
  assert.ok(relaunch.last().rooms?.some(r => r.id === rid));
  relaunch.capture(link); await relaunch.controller.preview();
  assert.equal(relaunch.last().error?.code, 'UNAVAILABLE'); assert.equal(relaunch.last().offer, undefined);
  assert.equal((await request(path + '/join', 'POST', bearer(friend),
    { token: rawToken, alias: 'Friend', termsDigest: offer.termsDigest, consent: true }, command(state.revision))).status, 404);
  await host.controller.select(rid);
  const expiredLink = await host.controller.createInvite(expired + '@example.test');
  assert.ok(expiredLink);
  const expiredState = parseState(await get(roomKey(rid))), ref = expiredState.invites!.at(-1)!;
  ref.expiresAt = new Date(Date.now() - 1000).toISOString();
  const inviteKey = key('R#' + rid, 'INV#' + ref.digest), row = (await get(inviteKey))!;
  row.expiresAt = str(ref.expiresAt);
  await client.send(new PutItemCommand({ TableName, Item: row }));
  await client.send(new PutItemCommand({ TableName, Item: encodeRoom(expiredState) }));
  const late = clientFor(expired);
  late.capture(expiredLink); await late.controller.preview();
  assert.equal(late.last().error?.code, 'UNAVAILABLE'); assert.equal(late.last().offer, undefined);
  assert.equal((await request(path + '/join', 'POST', bearer(expired),
    { token: new URL(expiredLink).hash.slice('#token='.length), alias: 'Late', termsDigest: expiredState.termsDigest, consent: true },
    command(expiredState.revision))).status, 404);
  for (const c of [host, forwarded, receiver, relaunch, late]) {
    assert.ok(c.calls.every(r => !r.path.includes(rawToken)));
    assert.ok(!JSON.stringify(c.views).includes(rawToken));
    c.controller.dispose();
  }
  assert.ok(!JSON.stringify(entries).includes(rawToken));
});

// Synthetic replay only. No seed, rank or clock controls cross the HTTP boundary.
async function laboratory(size: number) {
  const people = await Promise.all(Array.from({ length: size }, actor));
  const created = await request('/v1/rooms', 'POST', bearer(people[0]), terms, command(0));
  assert.equal(created.status, 201);
  const rid: string = (await created.json()).data.id;
  const state = parseState(await get(roomKey(rid)));
  state.phase = 'confirming';
  state.epoch = 1;
  state.seats = people.map((subject, i) => ({ subject, seat: String(i + 1), display: 'Fixture ' + i,
    active: true, readyEpoch: 1, wish: [], avoidSeatIds: [] }));
  if (size === 10) {
    state.phase = 'active';
    state.activeVersion = 1;
    for (const [a, b] of [[1,7], [2,5], [3,9], [6,10]]) state.seats[a - 1].avoidSeatIds.push(String(b));
    state.edges = [4,8,6,7,10,9,2,5,1,3].map((to, i) => ({
      giver: String(i + 1), receiver: String(to), version: 1, assignmentId: uuid(), incomingRef: uuid(),
      openedVersion: 1, ackVersion: 1, status: i === 1 ? 'reserved' : i === 4 ? 'bought' : 'acknowledged',
    }));
  }
  await client.send(new PutItemCommand({ TableName, Item: encodeRoom(state) }));
  return { rid, path: '/v1/rooms/' + rid, people, state };
}

const settleExit = (rid: string) => createRepairService(client, TableName).resume(rid);

async function purgeAfter(expiry: number) {
  const privacy = createPrivacyService(client, TableName, { clock: () => expiry + 1000 });
  let cursor = await privacy.sweepExpired();
  while (cursor) cursor = await privacy.sweepExpired(cursor);
}

test('C12 §14: changed acknowledgement, retained locks, stale tab, fulfilment, close and purge', async t => {
  const { rid, path, people, state } = await laboratory(10);
  const tokens = people.map(subject => bearer(subject));
  const read = async () => parseState(await get(roomKey(rid)));
  async function post(player: number, action: string, data: object, status = 200) {
    const res = await request(path + '/me/' + action, 'POST', tokens[player - 1], data, command((await read()).revision));
    assert.equal(res.status, status, action + ' returned ' + res.status);
    return res.json();
  }
  const stale = { version: 1, assignmentId: state.edges![7].assignmentId };
  assert.equal((await post(4, 'leave', { confirm: true, untrackedPurchase: false }, 202)).phase, 'repairing');
  assert.equal((await request(path, 'GET', tokens[3])).status, 404);
  // Select the second of four equally optimal repairs in this isolated test process.
  const rank = t.mock.method(crypto, 'randomInt', (limit: number) => {
    assert.equal(limit, 4);
    return 1;
  });
  syncBuiltinESMExports();
  try { assert.equal(await settleExit(rid), true); }
  finally { rank.mock.restore(); syncBuiltinESMExports(); }
  const current = await read();
  assert.equal(current.activeVersion, 2);
  assert.equal((await post(8, 'reserve', stale, 409)).error.code, 'STALE');
  const expected = [5,8,6,0,10,9,2,7,1,3];
  for (const [index, target] of expected.entries()) {
    if (!target) continue;
    const player = index + 1;
    const view = await (await request(path, 'GET', tokens[index])).json();
    const changed = player === 1 || player === 8;
    assert.equal(view.data.self.notice.type, changed ? 'CHECK_AGAIN' : 'UNCHANGED');
    const letter = (await post(player, 'open', { version: 2 })).data;
    assert.equal(letter.recipient.seat, String(target));
    const ref = { version: 2, assignmentId: letter.assignmentId };
    if (changed) assert.equal((await post(player, 'reserve', ref, 409)).error.code, 'PAUSED');
    await post(player, 'ack', ref);
    if (player === 2 || player === 5) {
      assert.equal(current.edges!.find(e => e.giver === String(player))?.status, player === 2 ? 'reserved' : 'bought');
    } else await post(player, 'reserve', ref);
    if (player !== 5) await post(player, 'bought', ref);
    await post(player, 'sent', ref);
    const incoming = await request(path + '/me/incoming', 'GET', tokens[target - 1]);
    assert.equal(incoming.status, 200);
    await post(target, 'received', await incoming.json());
  }
  const closed = await read();
  assert.deepEqual([closed.phase, closed.closeReason], ['closed', 'complete']);
  assert.equal((await request(path)).status, 401);
  await purgeAfter(Date.parse(closed.expiresAt));
  assert.ok(!await get(roomKey(rid)));
  assert.equal((await request(path, 'GET', tokens[0])).status, 404);
});

for (const size of [4, 5]) {
  test('C12 fresh HTTP draw and exit from ' + size, async () => {
    const { rid, path, people, state } = await laboratory(size);
    const drawn = await request(path + '/draw', 'POST', bearer(people[0]), { epoch: 1 }, command(state.revision));
    assert.equal(drawn.status, 200);
    const result = await drawn.json();
    assert.equal(result.activeVersion, 1);
    const exit = await request(path + '/me/leave', 'POST', bearer(people[1]),
      { confirm: true, untrackedPurchase: false }, command(result.revision));
    assert.ok([200, 202].includes(exit.status));
    await settleExit(rid);
    const final = parseState(await get(roomKey(rid)));
    assert.equal(final.phase, size === 4 ? 'hold' : 'active');
    if (size === 5) assert.deepEqual([final.activeVersion, final.edges?.length], [2, 4]);
  });
}
