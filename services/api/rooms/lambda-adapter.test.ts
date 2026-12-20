import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLambdaAdapter } from './lambda-adapter.ts';
import { productionSettings } from './lambda.ts';

const allowedOrigin = 'https://sledge.example.test';
function event(method = 'GET', path = '/v1/rooms', headers = {}, body?: string, isBase64Encoded = false) {
  return { version: '2.0', rawPath: path, rawQueryString: '', requestContext: { http: { method } },
    headers: { origin: allowedOrigin, ...headers }, ...(body === undefined ? {} : { body }), isBase64Encoded };
}
test('Lambda v2 entrypoint separates HTTP from schedule and does not leak malformed events or errors', async () => {
  const calls: Request[] = [];
  let starts = 0, sweeps = 0;
  const api = createLambdaAdapter(allowedOrigin, async () => {
    starts++;
    return { handle: async req => { calls.push(req); return Response.json({ example: true }, { status: 201, headers: { 'cache-control': 'private, no-store' } }); },
      maintenance: async () => { sweeps++; return true; } };
  });
  assert.equal((await api.http(event('GET', '/v1/health'))).statusCode, 200);
  assert.equal(starts, 0);
  const request = event('POST', '/v1/rooms', { authorization: 'Bearer synthetic', 'content-type': 'application/json' },
    Buffer.from('{"title":"Synthetic"}').toString('base64'), true);
  const reply = await api.http(request);
  assert.equal(reply.statusCode, 201);
  assert.equal(reply.headers['cache-control'], 'private, no-store');
  assert.equal(await calls[0].text(), '{"title":"Synthetic"}');
  assert.equal(calls[0].headers.get('authorization'), 'Bearer synthetic');
  for (const bad of [event('POST', '/v1/rooms', {}, '%%%%', true), event('GET', '/v1/rooms', {}, 'abc'),
    event('POST', '/v1/rooms', {}, 'x'.repeat(16_385)), event('GET', '/v1/../maintenance'), { kind: 'maintenance' }]) {
    assert.equal((await api.http(bad)).statusCode, 400);
  }
  assert.equal((await api.http(event('GET', '/v1/rooms', { origin: 'https://bad.example' }))).statusCode, 403);
  await assert.rejects(api.maintenance(request), /Invalid scheduled invocation/);
  assert.equal(sweeps, 0);
  assert.deepEqual(await api.maintenance({ kind: 'maintenance' }), { ok: true });
  assert.equal(sweeps, 1);
  const broken = createLambdaAdapter(allowedOrigin, async () => { throw new Error('SECRET-SDK-CANARY'); });
  const failed = await broken.http(event());
  assert.equal(failed.statusCode, 503);
  assert.ok(!failed.body.includes('SECRET-SDK-CANARY'));
});

test('production environment accepts only explicit staging settings, never test endpoints', () => {
  const env = { STAGE: 'staging', TABLE_NAME: 'sledge-fixture', ALLOWED_ORIGIN: allowedOrigin, USER_POOL_ID: 'ap-south-1_fixture',
    CLIENT_ID: 'fixture', HOSTED_ORIGIN: 'https://fixture.auth.ap-south-1.amazoncognito.com',
    INVITE_MAC_PARAMETER: '/sledge/staging/invite-mac', STEWARDS: 'steward_1,steward-2' };
  assert.deepEqual(productionSettings(env).stewards, ['steward_1', 'steward-2']);
  assert.equal(productionSettings(env).pilot, undefined);
  const club = { ...env, POSTCARD_HOSTS: 'host', POSTCARD_MEMBERS: 'a,b,c', POSTCARD_REVIEWERS: 'r1,r2' };
  assert.deepEqual(productionSettings(club).pilot?.eligible, ['host', 'a', 'b', 'c']);
  for (const invalid of ['r1', 'r1,r1', 'a,r1', 'host,r1', 'r1,*'])
    assert.throws(() => productionSettings({ ...club, POSTCARD_REVIEWERS: invalid }));
  for (const patch of [{ STAGE: 'local' }, { AWS_ENDPOINT_URL: '' }, { AWS_ENDPOINT_URL_DYNAMODB: 'http://localhost:8000' },
    { DDB_ENDPOINT: 'http://127.0.0.1:8000' }, { FIXTURE_NAMESPACE: 'demo' }, { LOCAL_AUTH_MODE: '' }, { LOCAL_CLOCK: '0' },
    { TEST_IDENTITY: 'fixture' }, { SEED_ENDPOINT: '/seed' }, { ALLOWED_ORIGIN: 'http://example.test' },
    { INVITE_MAC_PARAMETER: '/sledge/staging/publisher-secret' }, { STEWARDS: '*' }]) assert.throws(() => productionSettings({ ...env, ...patch }));
});

test('production cutover requires a pinned publisher and exposes an explicit admission pause', () => {
  const env = { STAGE: 'staging', TABLE_NAME: 'sledge-fixture', ALLOWED_ORIGIN: allowedOrigin, USER_POOL_ID: 'ap-south-1_fixture',
    CLIENT_ID: 'fixture', HOSTED_ORIGIN: 'https://fixture.auth.ap-south-1.amazoncognito.com',
    INVITE_MAC_PARAMETER: '/sledge/staging/invite-mac' };
  assert.equal(productionSettings(env).roomCreation.admission, 'server-only');
  assert.equal(productionSettings({ ...env, EXCHANGE_ADMISSION: 'paused' }).roomCreation.admission, 'paused');
  assert.throws(() => productionSettings({ ...env, EXCHANGE_ADMISSION: 'solana-devnet-memo' }));
  const publisher = '1'.repeat(32);
  const enabled = productionSettings({ ...env, EXCHANGE_ADMISSION: 'solana-devnet-memo', DEVNET_PUBLISHER: publisher });
  assert.equal(enabled.roomCreation.admission, 'solana-devnet-memo');
  assert.equal(enabled.roomCreation.anchoring?.publisher, publisher);
});
