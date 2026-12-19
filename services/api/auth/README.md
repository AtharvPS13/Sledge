# C4 sign-in boundary

With Node 24, run `npm ci --workspaces=false --ignore-scripts && npm run check && npm test` in this directory.
From the repository root, use the [CI environment](../../../.github/workflows/auth.yml) to run `python infra/check_auth_template.py` and `sam validate --lint --template-file infra/auth.yaml --region ap-south-1`. Both checks run offline.

## Managed registration rollout

[The sign-in stack](../../../infra/auth.yaml) defaults to administrator-created accounts. Setting `EnableEmailSignup=true` lets anyone register with a verified email. This does not grant postcard club access or a room seat.

1. For the approved staging pool, **explicitly pass `EnableEmailSignup=true` on the first update**. The new parameter has no previous value. Keep that value on subsequent updates. Retain the existing `DomainPrefix`, `CallbackUrl` and `LogoutUrl` exactly, including paths and trailing slashes.
2. Review a change set before execution. Expect only the pool’s registration setting to change. Stop on replacement of the pool or any change to the client, domain or `Branding`. The template creates default branding on fresh stacks. Preserve the existing [custom managed style](https://github.com/LightCreator1007/Sledge/issues/208) and its assets on staging. Keep a private recovery copy of the current style before rollout.
3. After an approved update, compare the pool ID, client ID and hosted origin with the previous outputs. Check the original sign-in URL, custom logo and artwork on desktop and mobile. With an approved test inbox, verify confirmation, callback, sign-out, recovery and acceptance of an invitation addressed to that inbox.
4. To close registration, update only `EnableEmailSignup=false`. Preserve the existing accounts, URLs and custom style.

## Application boundaries

Use Cognito’s managed email, password and recovery screens with a public client. Keep client secrets and custom OTP handlers out of the browser.

- C5 browser: import `@sledge/auth/browser`, supply trusted deployment config, `sessionStorage` and a callback using `history.replaceState`. Navigate to the URL from `start()`, call `complete(new URL(location.href))` on the exact callback, attach `accessToken()` only to the configured API. On failure start again; don't retry the same authorization code. Use `start(true)` for fresh login. On sign-out navigate to the returned provider logout URL even if revocation failed; report that failure. Refresh credentials are in memory only for revocation, never for silent refresh.
- D3 API: `createPrincipalAdapter` verifies a bearer with the pinned pool/client/scope and calls the trusted strong profile reader. The reader must provision/read an enabled profile for a new authenticated subject without ever resetting an existing disabled profile or cutoff. Cutoff and issuedAt are integer UTC **seconds**, not milliseconds. Mutating writes must also condition on the profile; a principal is not a role. For invite redemption use `verifiedEmail`, not ID-token claims or request-supplied email.
- Tests use a synthetic issuer configuration, ephemeral RSA keys and a fake OAuth transport only in the test file. They exercise actual SDK/library verification and PKCE checks but not live Cognito, managed recovery mail, hosted login UI or real network. Never bundle tests or a caller-controlled identity selector into the deployment. B9 must separately configure the isolated local session map if AWS is not available.

References: [Cognito token verification](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html), [Cognito userInfo](https://docs.aws.amazon.com/cognito/latest/developerguide/userinfo-endpoint.html), [openid-client](https://github.com/panva/openid-client).
