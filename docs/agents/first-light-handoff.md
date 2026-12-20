# Sledge First Light release handoff

> **Staging update · 20 December 2026.** The [17:56 IST release record in #119](https://github.com/LightCreator1007/Sledge/issues/119#issuecomment-7886664465) confirms that Netlify deployed `21eeece`. [New exchanges require Solana Devnet receipts](https://github.com/LightCreator1007/Sledge/issues/120). Existing rooms keep their original settlement mode and publisher pins.
>
> The [05:02 IST First Light snapshot](https://github.com/LightCreator1007/Sledge/blob/3e3f4e78e8107600ddf76861dd7f951c17ce3155/docs/agents/first-light-handoff.md) and the subsequent rollback notes below describe the earlier server-only policy. The sample receipts are read-only. Do not sign or republish them.

Verified on 20 December 2026. Check the [deployment tracker](https://github.com/LightCreator1007/Sledge/issues/115) and [release log](https://github.com/LightCreator1007/Sledge/issues/119) for later changes.

## What is live

[Open Sledge](https://lovely-sorbet-c401ed.netlify.app/). Netlify serves the [Snow line web release](https://github.com/LightCreator1007/Sledge/issues/119#issuecomment-7885465747) at `b2e62f0`. The API and scheduled maintenance handlers in `us-east-1` match the earlier `9bcca8a` release archive. Cognito uses the custom First Light station image, wordmark, colors and favicon from #208.

- Choose **Sign in** and **Create an account**. Private exchanges allow self-registration with email verification. The first signed request provisions a profile. The first passenger name is free, with two subsequent changes. Appearance remains editable from Profile.
- A host creates an invitation for the recipient’s verified email and shares it privately. After sign-in, the guest opens **Join by invitation** on Departures and pastes the original link. The app clears private links from the address bar.
- The postcard club is limited to the approved demonstration cohort. The five players and two separate reviewer accounts do not constitute live public moderation coverage.
- [Race the Alpine Express](https://lovely-sorbet-c401ed.netlify.app/cold-pass) is served with an intentional 404. Three hits exhaust the three hearts. Retry restores all three.
- [Check draw receipts](https://lovely-sorbet-c401ed.netlify.app/receipts) reads two public synthetic Devnet transactions. Both finalized at 5,000 lamports each. The repair references the first root. The two authorized publications are exhausted. Private draws use the server. Do not sign or republish.

## Evidence

Every served file matched the Netlify archive. The live checks covered five independent sessions, pass persistence, email-bound invitations, readiness, distinct non-self private assignments, withdrawal and automatic repair. The approved postcard group finished a full exchange including acknowledgement. The hosted receipt reader verified both records. Keyboard and touch-sized browser checks covered game start, pause and resume.

The [API review](https://github.com/LightCreator1007/Sledge/issues/118) matched the client settings, gateway integration and active Lambda packages. The one-minute rule targets the maintenance function. The [rollback rehearsal](https://github.com/LightCreator1007/Sledge/issues/119) restored `f9a0eee` and returned to `b2e62f0` in isolation. The simulated write fence and paused scheduler preserved room revisions at each swap. No live traffic was interrupted.

## Next operator

1. Check [the board](https://github.com/LightCreator1007/Sledge/issues/2), confirm the current release and review the [budget and deployment gate](../../infra/local/README.md#budget-and-deployment-gate). Verify the prior archive before releasing changes.
2. Check #211 before any future auth stack update. For this pool, retain verified email registration and the current managed style. Keep the URLs and existing client. Review the change set for replacement or a branding reset. Follow the [auth guide](../../services/api/auth/README.md).
3. Under #119, verify actual email delivery, confirmation and recovery with an approved inbox. Repeat the invitation and 404 flows on physical phones. Record redacted results. Synthetic sessions and browser emulation do not cover those checks.
4. Before an authorized live rollback, fence writes and pause the maintenance rule. Preserve settings, redirects, headers, handlers, branding and current room versions. Restore the compatible site and handlers. Verify sign-in and current room revisions before resuming the schedule and writes. Never restore stale membership over newer data.
5. Keep general stranger admission closed pending trained, independent moderation. Track any additional publisher work in #120 and captain-only submission in #53. Neither is part of this release.

## Release checks

Use the [clean start](../../README.md#clean-local-start) with Node 24, Chromium and DynamoDB Local. Run the following from the repository root in a clean checkout.

```sh
npm ci --ignore-scripts
npm run check
npm run test:integration
npm run build:gallery
npm run test:e2e
npm run test:local
npm run test:public
npm run test:site
```

Publish only the reviewed release site and intended public configuration. Preserve the origin restrictions and Devnet reader policy. Keep the local gallery, test identities, credentials and private recovery material out of Git and the public bundle.
