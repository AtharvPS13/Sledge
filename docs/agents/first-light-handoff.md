# Sledge First Light release handoff

> **Later update** — [Snow line takeover](snow-line-handoff.md) records the deployed web revision, draft PR #221 and the outstanding secondary button redesign. The release snapshot below is historical.

Snapshot at 05:02 IST on 20 December 2026. See the [coordination board](https://github.com/LightCreator1007/Sledge/issues/2) and [release log](https://github.com/LightCreator1007/Sledge/issues/119) for later changes.

## What is live

[Open Sledge](https://lovely-sorbet-c401ed.netlify.app/). This is the hosted staging deployment. The web release is based on 9bcca8a, with matching API and scheduled maintenance code in us-east-1. PRs #200, #204, #205 and #206 are merged. The Cognito client uses the custom First Light station image, wordmark, colors and favicon from #208.

- Choose **Sign in** and **Create an account**. Private exchanges allow self-registration with email verification. The first signed request provisions a profile. The first passenger name is free, with two subsequent changes. Appearance remains editable from Profile.
- A host creates an invitation for the recipient’s verified email and shares it privately. After sign-in, the guest opens **Join by invitation** on Departures and pastes the original link. The app clears private links from the address bar.
- The postcard club is limited to the approved demonstration cohort. The five players and two separate reviewer accounts do not constitute live public moderation coverage.
- [Race the Alpine Express](https://lovely-sorbet-c401ed.netlify.app/cold-pass) is served with an intentional 404. Three hits exhaust the three hearts. Retry restores all three.
- [Check draw receipts](https://lovely-sorbet-c401ed.netlify.app/receipts) reads two public synthetic Devnet transactions. Both finalized at 5,000 lamports each. The repair references the first root. The two authorized publications are exhausted. Private draws use the server. Do not sign or republish.

## Evidence

Every served file matched the Netlify archive. The live checks covered five independent sessions, pass persistence, email-bound invitations, readiness, distinct non-self private assignments, withdrawal and automatic repair. The approved postcard group finished a full exchange including acknowledgement. The hosted receipt reader verified both records. Keyboard and touch-sized browser checks covered game start, pause and resume.

Both Lambda handlers were verified after updating code. Their environments, IAM roles and timeouts remained unchanged. The schedule stayed enabled. A 15-minute sample showed 15 maintenance and 655 API invocations without Lambda errors or throttles. This is a point-in-time check.

## Next operator

1. Check the latest head and CI for #209. Its initial Linux run failed the 320 × 620 Join visibility assertion. Keep the assertion, verify keyboard focus and test the merged tree before shipping the station CSS. See [incident](https://github.com/LightCreator1007/Sledge/issues/3#issuecomment-7876667517).
2. Check #211 before any future auth stack update. For this pool, retain verified email registration and the current managed style. Keep the URLs and existing client. Review the change set for replacement or a branding reset. Follow the [auth guide](../../services/api/auth/README.md).
3. Under #119, verify actual email delivery, confirmation and recovery with an approved inbox. Repeat the invitation and 404 flows on physical phones. Record redacted results. Synthetic sessions and browser emulation do not cover those checks.
4. Rehearse rollback in isolation. Preserve the previous complete site archive with settings, headers and redirects, compatible handler archives, the current style and service configuration. For a live recovery, coordinate the write fence and scheduler pause first. Verify current room revisions after restoring compatible code. Never overwrite newer room data with an old snapshot.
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
