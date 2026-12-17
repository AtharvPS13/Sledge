import { CognitoJwtVerifier } from 'aws-jwt-verify';

export type Principal = Readonly<{ subject: string; issuedAt: number }>;
export type FreshPrincipal = Principal & Readonly<{ authenticatedAt: number }>;
export type Profile = Readonly<{ disabled: boolean; sessionCutoff: number }>;
export class AuthError extends Error {
  constructor() { super('Sign in again'); }
}

import { endpoints, type CognitoSettings } from './config.ts';

// Only this trusted adapter gets bearer credentials. The room service receives a principal.
export function createPrincipalAdapter(settings: CognitoSettings,
  profile: (subject: string) => Promise<Profile>, fetchUserInfo: typeof fetch = fetch) {
  const { origin } = endpoints(settings);
  const verifier = CognitoJwtVerifier.create({
    userPoolId: settings.userPoolId, clientId: settings.clientId, tokenUse: 'access', scope: 'openid',
  });
  async function authenticate(header: string | undefined) {
    const token = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(header ?? '')?.[1];
    if (!token) throw new AuthError();
    let claims;
    try { claims = await verifier.verify(token); } catch { throw new AuthError(); }
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub) || !Number.isSafeInteger(claims.iat) ||
        claims.iat > Math.floor(Date.now() / 1000) || !Number.isSafeInteger(claims.exp) ||
        claims.exp <= Math.floor(Date.now() / 1000)) throw new AuthError();
    const current = await profile(claims.sub);
    if (!current || current.disabled !== false || !Number.isSafeInteger(current.sessionCutoff) ||
        current.sessionCutoff < 0 || claims.iat <= current.sessionCutoff) throw new AuthError();
    return { token, authenticatedAt: claims.auth_time, principal: Object.freeze({ subject: claims.sub, issuedAt: claims.iat }) };
  }
  return {
    // Warm the provider's keys; also useful for isolated signed-token tests.
    verifier,
    async principal(header: string | undefined): Promise<Principal> {
      return (await authenticate(header)).principal;
    },
    async freshPrincipal(header: string | undefined): Promise<FreshPrincipal> {
      const { principal, authenticatedAt } = await authenticate(header);
      const now = Math.floor(Date.now() / 1000);
      if (typeof authenticatedAt !== 'number' || !Number.isSafeInteger(authenticatedAt) ||
          authenticatedAt <= 0 || authenticatedAt > principal.issuedAt || now - authenticatedAt > 300) throw new AuthError();
      return Object.freeze({ ...principal, authenticatedAt });
    },
    async verifiedEmail(header: string | undefined): Promise<Principal & { email: string }> {
      const { token, principal } = await authenticate(header);
      let info;
      try {
        const response = await fetchUserInfo(origin + '/oauth2/userInfo', {
          headers: { Authorization: 'Bearer ' + token }, redirect: 'error',
          cache: 'no-store', signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw new AuthError();
        info = await response.json();
      } catch { throw new AuthError(); }
      if (!info || info.sub !== principal.subject ||
          (info.email_verified !== true && info.email_verified !== 'true') ||
          typeof info.email !== 'string') throw new AuthError();
      const email = info.email.trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError();
      return { ...principal, email };
    },
  };
}
