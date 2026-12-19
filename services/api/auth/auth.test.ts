import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { createPrincipalAdapter, AuthError } from './principal.ts';
import { createBrowserAuth } from './browser.ts';
import { endpoints } from './config.ts';
import type { CustomFetch } from 'openid-client';

const settings = {
  userPoolId: 'ap-south-1_example', clientId: 'exampleclient',
  hostedOrigin: 'https://example.auth.ap-south-1.amazoncognito.com',
  callback: 'https://example.test/callback', logout: 'https://example.test/',
};
const { issuer } = endpoints(settings);
const key = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...key.publicKey.export({ format: 'jwk' }), kty: 'RSA', kid: 'test', alg: 'RS256', use: 'sig' };
const now = Math.floor(Date.now() / 1000);
const claims = { iss: issuer, sub: 'user-1', iat: now, exp: now + 600 };
const b64 = (data: object) => Buffer.from(JSON.stringify(data)).toString('base64url');
function jwt(payload: object) {
  const msg = b64({ alg: 'RS256', kid: 'test' }) + '.' + b64(payload);
  return msg + '.' + sign('RSA-SHA256', Buffer.from(msg), key.privateKey).toString('base64url');
}
const access = { ...claims, client_id: settings.clientId, token_use: 'access', scope: 'openid email' };
const bearer = (overrides = {}) => 'Bearer ' + jwt({ ...access, ...overrides });
const json = (value: unknown, status = 200) => Response.json(value, { status });
test('signed access tokens, exact issuer, client, scope, type, signature and expiry', async () => {
  const adapter = createPrincipalAdapter(settings, async () => ({ disabled: false, sessionCutoff: 0 }));
  adapter.verifier.cacheJwks({ keys: [jwk] });
  assert.deepEqual(await adapter.principal(bearer()), { subject: 'user-1', issuedAt: now });
  for (const patch of [
    { iss: 'https://evil.test' }, { client_id: 'wrong' }, { scope: 'email' },
    { token_use: 'id' }, { exp: now - 1 }, { exp: now }, { sub: '' }, { iat: now + 100 },
  ]) await assert.rejects(adapter.principal(bearer(patch)), AuthError);
  await assert.rejects(adapter.principal(bearer().slice(0, -8) + 'AAAAAAAA'), AuthError);
  await assert.rejects(adapter.principal(undefined), AuthError);
});
test('disabled/cutoff checks, a fresh signed session recovers', async () => {
  let profile = { disabled: true, sessionCutoff: 0 };
  const adapter = createPrincipalAdapter(settings, async () => profile);
  adapter.verifier.cacheJwks({ keys: [jwk] });
  await assert.rejects(adapter.principal(bearer()), AuthError);
  profile = { disabled: false, sessionCutoff: now };
  await assert.rejects(adapter.principal(bearer()), AuthError);
  profile.sessionCutoff = now - 1;
  assert.equal((await adapter.principal(bearer())).subject, 'user-1');
});
test('redemption checks verified email and same subject from pinned userInfo', async () => {
  let info = { sub: 'user-1', email: ' Test+tag@Example.test ', email_verified: 'true' };
  const adapter = createPrincipalAdapter(settings, async () => ({ disabled: false, sessionCutoff: 0 }),
    async (url, init) => {
      assert.equal(url, settings.hostedOrigin + '/oauth2/userInfo');
      assert.equal((init?.headers as Record<string,string>).Authorization, bearer());
      assert.equal(init?.redirect, 'error');
      return json(info);
    });
  adapter.verifier.cacheJwks({ keys: [jwk] });
  assert.equal((await adapter.verifiedEmail(bearer())).email, 'test+tag@example.test');
  for (const patch of [{ sub: 'user-2' }, { email_verified: 'false' }, { email_verified: 'yes' }, { email: 'bad' }]) {
    const original = info;
    info = { ...info, ...patch };
    await assert.rejects(adapter.verifiedEmail(bearer()), AuthError);
    info = original;
  }
});
function browserFixture(change: object = {}, scope = 'openid email', expire = 600) {
  const data = new Map<string,string>();
  let authorization: URL;
  let scrub = '';
  let exchanges = 0, revoked = false;
  const transport: CustomFetch = async (url, options) => {
    if (String(url) === issuer + '/.well-known/jwks.json') return json({ keys: [jwk] });
    if (String(url) === settings.hostedOrigin + '/oauth2/revoke') {
      revoked = true;
      return new Response(null, { status: 200 });
    }
    assert.equal(String(url), settings.hostedOrigin + '/oauth2/token');
    exchanges++;
    const body = new URLSearchParams(String(options.body));
    assert.equal(body.get('redirect_uri'), settings.callback);
    assert.equal(body.get('client_id'), settings.clientId);
    const challenge = createHash('sha256').update(body.get('code_verifier') ?? '').digest('base64url');
    if (challenge !== authorization.searchParams.get('code_challenge')) return json({ error: 'invalid_grant' }, 400);
    return json({
      token_type: 'Bearer', access_token: jwt(access), refresh_token: 'synthetic-refresh',
      expires_in: expire, scope,
      id_token: jwt({ ...claims, aud: settings.clientId, token_use: 'id', nonce: authorization.searchParams.get('nonce'), ...change }),
    });
  };
  const auth = createBrowserAuth(settings, {
    getItem: k => data.get(k) ?? null, setItem: (k,v) => { data.set(k,v); }, removeItem: k => { data.delete(k); },
  }, u => { scrub = u; }, transport);
  return {
    auth, data, get scrub() { return scrub; }, get exchanges() { return exchanges; }, get revoked() { return revoked; },
    async start() {
      authorization = await auth.start();
      assert.equal(authorization.searchParams.get('scope'), 'openid email');
      assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
      const url = new URL(settings.callback);
      url.search = new URLSearchParams({ code: 'synthetic-code', state: authorization.searchParams.get('state')! }).toString();
      return url;
    },
  };
}
test('browser PKCE sign-in, memory-only bearer, callback scrub, logout and replay recovery', async () => {
  const f = browserFixture();
  const cb = await f.start();
  await f.auth.complete(cb);
  assert.equal(f.auth.accessToken(), jwt(access));
  assert.equal(f.data.size, 0);
  assert.equal(f.scrub, settings.callback);
  const result = await f.auth.signOut();
  assert.equal(f.auth.accessToken(), undefined);
  assert.equal(result.revoked, true);
  assert.equal(f.revoked, true);
  assert.equal(result.url.pathname, '/logout');
  await assert.rejects(f.auth.complete(cb));
  await f.auth.complete(await f.start());
  assert.ok(f.auth.accessToken());
});
test('show only a masked and verified inbox hint during an active session', async () => {
  for (const verified of [true, false]) {
    const f = browserFixture({ email: 'lark@example.test', email_verified: verified });
    await f.auth.complete(await f.start());
    assert.equal(f.auth.inboxHint(), verified ? 'l•••@example.test' : undefined);
    assert.equal(f.data.size, 0);
    await f.auth.signOut();
    assert.equal(f.auth.inboxHint(), undefined);
  }
});
test('a recent verified sign-in is required to offer deletion, even with a newly issued token', async () => {
  for (const auth_time of [now, now - 301, undefined, now + 1]) {
    const f = browserFixture({ auth_time });
    await f.auth.complete(await f.start());
    assert.equal(f.auth.recentLogin(), auth_time === now);
    await f.auth.signOut();
    assert.equal(f.auth.recentLogin(), false);
  }
});
test('callback state rejected before exchange; wrong verifier rejected by provider', async () => {
  const f = browserFixture();
  const cb = await f.start();
  cb.searchParams.set('state','wrong');
  await assert.rejects(f.auth.complete(cb));
  assert.equal(f.exchanges, 0);
  assert.equal(f.data.size, 0);
  const next = await f.start();
  const [k, v] = [...f.data][0];
  f.data.set(k, JSON.stringify({ ...JSON.parse(v), verifier: 'x'.repeat(43) }));
  await assert.rejects(f.auth.complete(next));
  assert.equal(f.exchanges, 1);
  assert.equal(f.auth.accessToken(), undefined);
});
test('nonce, ID issuer/client/expiry and returned scope/lifetime failures', async () => {
  for (const f of [
    browserFixture({ nonce: 'wrong' }), browserFixture({ iss: 'https://evil.test' }),
    browserFixture({ aud: 'wrong' }), browserFixture({ token_use: 'access' }), browserFixture({ exp: now - 100 }),
    browserFixture({ auth_time: String(now) }), browserFixture({}, 'email'), browserFixture({}, 'openid email', 601),
  ]) {
    await assert.rejects(f.auth.complete(await f.start()));
    assert.equal(f.data.size, 0);
    assert.equal(f.auth.accessToken(), undefined);
    assert.equal(f.scrub, settings.callback);
  }
});

test('sensitive action requires a recent signed auth_time, not just a freshly minted token', async () => {
  const adapter = createPrincipalAdapter(settings, async () => ({ disabled: false, sessionCutoff: 0 }));
  adapter.verifier.cacheJwks({ keys: [jwk] });
  assert.deepEqual(await adapter.freshPrincipal(bearer({ auth_time: now })), {
    subject: 'user-1', issuedAt: now, authenticatedAt: now,
  });
  for (const auth_time of [undefined, now - 301, now + 1, String(now)]) {
    await assert.rejects(adapter.freshPrincipal(bearer({ auth_time })), AuthError);
  }
});
