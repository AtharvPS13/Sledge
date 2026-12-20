# Reproducing Sledge

For the 20 December 2026 release, see the [Winter Hacks writeup, evidence and captain checklist](winter-hacks.md).

Ten friends have drawn names. Two people have protected their gift assignments. A third leaves. Redrawing everyone risks duplicate orders. Sledge first pauses spending, revokes the departing member and looks for a valid assignment that changes the fewest surviving givers. It preserves protected pairs and rules out exclusions in both directions. If a protected pair would break or fewer than four people remain, shopping stays on hold.

## What a reviewer can run

The reference build is [dcb48f9](https://github.com/LightCreator1007/Sledge/commit/dcb48f9c6a9063621371428adcfcc97b7fe6a914). The default rehearsal uses a server-controlled draw. The visual gallery, signed HTTP journey, local Lambda replay and independent Devnet check are separate demonstrations. There is no hosted, end-to-end exchange in this build.

To reproduce the recorded build in an empty directory, use Git and Node 24.

```sh
git clone https://github.com/LightCreator1007/Sledge.git
cd Sledge
git checkout --detach dcb48f9c6a9063621371428adcfcc97b7fe6a914
```

Keep this guide open. The recorded revision predates these documentation changes.

1. Follow the [root instructions](../../README.md#clean-local-start). The gallery lets you inspect individual screens. Stop it with Ctrl+C after checking the wish, reveal and withdrawal views. Run the browser, build and database checks from the root. The fixture probe is separate from the room API.
2. Keep DynamoDB Local running. For just the signed HTTP regression, run the following from the repository root.

   ```sh
   node --test --test-name-pattern C12 services/api/rooms/transport.test.ts
   ```

   Expect three passing cases. The ten-member fixture starts with a prepared first draw. The test selects one of four tied optimal repairs. Two of nine surviving assignments change, seven stay, and both protected gifts survive. An old reservation gets HTTP 409. The changed members must acknowledge before reserving. Sent and received are simulated, closure is automatic and a test clock advances to purge. Two fresh draws cover a four-to-three hold and a five-to-four repair. The provider is simulated and tokens are signed for isolated test identities. The [auth suite](../../services/api/auth/auth.test.ts) checks browser sign-out separately.
3. Stop the local probe and database with Ctrl+C. For the separate Lambda exercise follow [B11](../../infra/local/README.md#b11-local-release-recording-49) from a full-history clone with Docker and SAM CLI. Use an isolated checkout for its independent package installs. Keep the previous reader commit locally available.
4. For the optional two-version evidence use the [offline publisher check](../../services/publisher/README.md#two-version-rehearsal). No wallet, signing, transaction or deployment is needed to reproduce the tests.

## Evidence and limits

- [Clean install, browser and integration checks](https://github.com/LightCreator1007/Sledge/actions/runs/50298343711) and [SAM recording](https://github.com/LightCreator1007/Sledge/actions/runs/50298343637) ran on the reference build. The latter exports a masked transcript and a 21-second cast for seven days. Rebuild locally after expiry. Match the candidate SHA before reusing a recording.
- **SAM local + DynamoDB Local, synthetic identities.** A separate five-person draw moves from active v1 through repairing to active v2 with four survivors. DynamoDB Local rejects the competing reservation with ConditionalCheckFailed. The previous reader can read the fence and a separate pending fixture. No cloud endpoint, hosted Cognito, live email, scheduled cleanup or AWS account operation is demonstrated.
- [Two finalized Devnet Memos](https://github.com/LightCreator1007/Sledge/pull/100#issuecomment-7840524984) were recorded separately using synthetic assignments. The second commits to the first root. Proofs show inclusion in a version. They cannot prove a fair draw, authorize a purchase or guarantee RPC availability. The server still sees assignments. The public record is linkable and Devnet can reset. A failed anchored room stays fenced.
- Gallery screens use synthetic data. Preview entries are examples. There is no real purchasing, delivery tracking or public matching. Keep private assignments, tokens, receipts, wallet files and unfiltered logs out of recordings and reports.

## Credits and tools

Sledge is [MIT licensed](../../LICENSE). The [workspace lockfile](../../package-lock.json) identifies dependency versions and transitive packages. Upstream licenses apply to their respective packages.

| Area | Direct dependencies and tools |
| --- | --- |
| UI | React, React DOM, Tailwind CSS, Vite, their build plugins and system font stacks. The gallery uses project components and fixtures. No downloaded font, photo or music is needed. |
| Services | AWS SDK for JavaScript (DynamoDB and SSM), AWS JWT Verify, openid-client, Zod, YAML, AWS SAM CLI, DynamoDB Local and Docker |
| Verification | Solana Kit and Solana Program Memo, Node crypto and browser Web Crypto |
| Build and tests | Node.js, npm, TypeScript, type definitions, esbuild, Vitest, Testing Library, jsdom, axe-core, vitest-axe, Playwright, Chromium, Python and GitHub Actions |
| Development assistance | The team used OpenAI Codex, Antigravity and Pi Agent. ChatGPT assisted with planning and review. Codegraph, Context7 and Solana MCP supported source and documentation lookup. |

Project skills are [pinned separately](../../skills-lock.json). Preserve the [AWS notice](../../.agents/licenses/AWS-NOTICE.txt), [AWS license](../../.agents/licenses/AWS-LICENSE.txt) and [frontend skill license](../../.agents/skills/frontend-design/LICENSE.txt). Before submission, reconcile any additional contributor tools and film assets with the team.

## Independent reproduction check

The captain accepted the independent Local workspace CI run in place of a second developer for this release. For a manual repeat, use a new checkout without a saved session, credentials, existing dependencies or seeded data. Record the commit, OS, Node version, gallery result, three C12 outcomes and any missing step on [#47](https://github.com/LightCreator1007/Sledge/issues/47). Report failures by step and error category only. A CI run can establish the commands work on a fresh runner. A teammate can also check whether the instructions make sense without prior context.
