import * as oidc from 'openid-client';
import { endpoints, type CognitoSettings } from './config.ts';

type Settings = CognitoSettings & { callback: string; logout: string };
type Pending = { verifier: string; state: string; nonce: string; until: number };
const key = 'sledge.oidc.pending';
function exactHttps(value: string) {
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) throw Error('Invalid redirect');
  return u.href;
}

// The app passes sessionStorage and a history.replaceState callback; never localStorage.
// Instances hold bearer credentials only in memory; refresh tokens are never used for sign-in.
export function createBrowserAuth(settings: Settings, storage: Pick<Storage, 'getItem'|'setItem'|'removeItem'>,
  clearUrl: (url: string) => void, transport?: oidc.CustomFetch) {
  const { issuer, origin } = endpoints(settings);
  const redirect = exactHttps(settings.callback);
  const logout = exactHttps(settings.logout);
  const config = new oidc.Configuration({
    issuer, authorization_endpoint: origin + '/oauth2/authorize',
    token_endpoint: origin + '/oauth2/token', jwks_uri: issuer + '/.well-known/jwks.json',
    revocation_endpoint: origin + '/oauth2/revoke',
    id_token_signing_alg_values_supported: ['RS256'], response_types_supported: ['code'],
    code_challenge_methods_supported: ['S256'],
  }, settings.clientId, { id_token_signed_response_alg: 'RS256' }, oidc.None());
  oidc.enableNonRepudiationChecks(config);
  if (transport) config[oidc.customFetch] = transport;
  let session: { access: string; refresh?: string; until: number; inbox?: string; login: number } | undefined;
  let generation = 0;
  return {
    async start(fresh = false) {
      ++generation;
      session = undefined;
      const p: Pending = {
        verifier: oidc.randomPKCECodeVerifier(), state: oidc.randomState(), nonce: oidc.randomNonce(),
        until: Date.now() + 10 * 60_000,
      };
      storage.setItem(key, JSON.stringify(p));
      const url = oidc.buildAuthorizationUrl(config, {
        redirect_uri: redirect, response_type: 'code', scope: 'openid email',
        code_challenge: await oidc.calculatePKCECodeChallenge(p.verifier), code_challenge_method: 'S256',
        state: p.state, nonce: p.nonce, ...(fresh ? { prompt: 'login' } : {}),
      });
      return url;
    },
    async complete(callback: URL) {
      const attempt = ++generation;
      session = undefined;
      const raw = storage.getItem(key);
      storage.removeItem(key);
      // Scrub even failed callbacks. No token or code survives in the URL.
      clearUrl(redirect);
      if (!raw || callback.origin + callback.pathname !== redirect || callback.hash ||
          callback.searchParams.getAll('state').length !== 1 || callback.searchParams.getAll('code').length !== 1) {
        throw Error('Sign in again');
      }
      try {
        const p = JSON.parse(raw) as Pending;
        if (!p || !Number.isFinite(p.until) || p.until <= Date.now() ||
            !p.state || !p.nonce || !p.verifier) throw Error();
        const tokens = await oidc.authorizationCodeGrant(config, callback, {
          expectedState: p.state, expectedNonce: p.nonce, pkceCodeVerifier: p.verifier, idTokenExpected: true,
        });
        const claims = tokens.claims();
        if (claims?.token_use !== 'id') throw Error();
        const scopes = (tokens.scope ?? 'openid email').split(' ');
        if (tokens.token_type.toLowerCase() !== 'bearer' || !scopes.includes('openid') ||
            !scopes.includes('email') || !tokens.expires_in || tokens.expires_in > 600 || attempt !== generation) throw Error();
        // Display only. The API checks the verified inbox independently on every redemption.
        const email = claims.email;
        const inbox = claims.email_verified === true && typeof email === 'string' &&
          email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)
            ? email.replace(/^(.)([^@]*)@/u, '$1•••@') : undefined;
        // Only used to decide when to ask the user to sign in again. The API verifies freshness independently.
        const time = claims.auth_time;
        const login = typeof time === 'number' && Number.isSafeInteger(time) && time <= claims.iat ? time : 0;
        session = { access: tokens.access_token, refresh: tokens.refresh_token, until: Date.now() + tokens.expires_in * 1000, inbox, login };
      } catch { throw Error('Sign in again'); }
    },
    accessToken() {
      return session && session.until > Date.now() ? session.access : undefined;
    },
    inboxHint() {
      return session && session.until > Date.now() ? session.inbox : undefined;
    },
    recentLogin() {
      const now = Date.now();
      const age = Math.floor(now / 1000) - (session?.login ?? 0);
      return !!session && session.until > now && age >= 0 && age <= 300;
    },
    async signOut() {
      ++generation;
      const refresh = session?.refresh;
      session = undefined;
      storage.removeItem(key);
      const url = new URL(origin + '/logout');
      url.search = new URLSearchParams({ client_id: settings.clientId, logout_uri: logout }).toString();
      let revoked = !refresh;
      if (refresh) {
        try { await oidc.tokenRevocation(config, refresh, { token_type_hint: 'refresh_token' }); revoked = true; }
        catch { /* Still sign out at the provider; caller must report failed revocation. */ }
      }
      return { url, revoked };
    },
  };
}
