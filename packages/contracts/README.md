# Shared HTTP contracts for /v1

Run `npm ci --workspaces=false --ignore-scripts`, `npm run check` and `npm test` in this directory with Node 24. The tests use D3's [synthetic examples](../../tests/backend/visibility_cases.json) directly. Keep those fixtures out of browser builds.

Use the schemas exported by `@sledge/contracts` on the server before serialization and in the controller before rendering. Choose the expected response from the request and the authenticated role. On a parse failure, clear private data and offer a safe retry. Never log the rejected body or return raw validation errors.

| Route or result | Schema and responsibility |
| --- | --- |
| Room | `roomResponse` matches envelope revision and active version to the room. Use `hostRoom` or `playerRoom` for the expected projection. A playing host switches to a separate participant view to see their own card. |
| Confirmation | `roster` contains other aliases only. `ownDraft` belongs to the authenticated seat. Only host views carry readiness rows. A non-playing host has a null seat. During `confirming`, `confirmBy` is the optional first check-in time for both views. Compare it to the envelope’s `serverTime`. Passing it does not drop seats or prevent confirmation. |
| Sent gift | `incoming` carries a version and a separate opaque reference. The backend issues it only to the recipient after dispatch. |
| Closed exchange | Only `phase: "closed"` may carry `closeReason`. `complete` requires a draw; `incomplete` includes early closure. An older reply without an outcome means the exchange ended. Never infer completion from the phase, readiness, or a single delivery. |
| Deliberate open | `assignmentResponse` carries a current open letter or a non-open state with only a safe action. Polling must never request the private letter. On a mismatch or historical proof, clear the open view and disable spending. |
| Private receipt | On the server, first authorize the session, membership, room and expiry. Pass the current edge and server-recorded opening facts for that room to `canReadReceipt`. Only then return a `receiptResponse`. No caller-supplied access facts. |
| Pending or denied | Use `pendingResponse` for HTTP 202 and `errorResponse` for errors. Both a missing room and an outsider receive HTTP 404 with `UNAVAILABLE` and `retry`. |

The controller translates D1 presentation props to the [proposal's wire fields](../../specs/proposal.md#11-contracts). For example, `budgetInr` maps to `budgetINR`, `joinByIso` to `joinBy`, and `settlementMode` to `mode`. The `intent` enum names actions. Neither an intent nor a `can` list grants permission.

Server-only rooms omit pins. Devnet rooms include the handle, network, genesis, program and publisher. Private receipt byte fields use unpadded base64url. The parser checks structure only. The verifier must independently bind the expected pins, frozen roster, index, version, proof and finalised record before showing inclusion.

## Offline view fixtures

Use [one synthetic JSON view](fixtures/) per gallery story. The [driver](fixtures.ts) uses the v1 contracts and accepts a render callback and a fake reply function. Neither the driver nor the JSON is imported by the runtime entry point. Keep these relative imports in development and test code. The placeholder pins and verification labels are fictional and provide no chain evidence.

```ts
import { createDriver } from './fixtures.ts'
import sealed from './fixtures/sealed.json' with { type: 'json' }
import opened from './fixtures/8open5.json' with { type: 'json' }

const driver = createDriver(render, action => action === 'open' ? opened : sealed)
driver.show(sealed)
await driver.onIntent('open')
driver.show(sealed)
```

Call `show` immediately with a safe replacement on hide, revision, role or session change. A new intent also cancels its predecessor. Return a promise from the fake reply to delay a response. [The race test](fixtures.test.ts) advances the room to version two before resolving a version-one open.

The 18 [§11.3 scenarios](../../specs/proposal.md#113-ui-and-service-handoff) include the changed recipient and the retained reservation. `sealed`, `checking`, `serverOnly`, `wish`, `incoming` and `expired` complete the tag coverage. Read current verification from the open letter. Historical and mismatched outcomes use the top-level `verification` field with no private letter content.

After the Node checks above, run these commands in this directory. Playwright uses a test-only rendering surface at 320, 390, 768 and 1440 pixels with networking disabled. D1 owns the presentation gallery in `packages/ui`.

```sh
PLAYWRIGHT_BROWSERS_PATH=0 npx --no-install playwright install --only-shell chromium
PLAYWRIGHT_BROWSERS_PATH=0 npm run test:browser
```
