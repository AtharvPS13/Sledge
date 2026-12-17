# Shared HTTP contracts for /v1

Run `npm ci --ignore-scripts`, `npm run check` and `npm test` in this directory with Node 24. The tests use D3's [synthetic examples](../../tests/backend/visibility_cases.json) directly. Keep those fixtures out of browser builds.

Use the schemas exported by `@sledge/contracts` on the server before serialization and in the controller before rendering. Choose the expected response from the request and the authenticated role. On a parse failure, clear private data and offer a safe retry. Never log the rejected body or return raw validation errors.

| Route or result | Schema and responsibility |
| --- | --- |
| Room | `roomResponse` matches envelope revision and active version to the room. Use `hostRoom` or `playerRoom` for the expected projection. A playing host switches to a separate participant view to see their own card. |
| Confirmation | `roster` contains other aliases only. `ownDraft` belongs to the authenticated seat. Only host views carry readiness rows. A non-playing host has a null seat. |
| Sent gift | `incoming` carries a version and a separate opaque reference. The backend issues it only to the recipient after dispatch. |
| Deliberate open | `assignmentResponse` carries a current open letter or a non-open state with only a safe action. Polling must never request the private letter. On a mismatch or historical proof, clear the open view and disable spending. |
| Private receipt | On the server, first authorize the session, membership, room and expiry. Pass the current edge and server-recorded opening facts for that room to `canReadReceipt`. Only then return a `receiptResponse`. No caller-supplied access facts. |
| Pending or denied | Use `pendingResponse` for HTTP 202 and `errorResponse` for errors. Both a missing room and an outsider receive HTTP 404 with `UNAVAILABLE` and `retry`. |

The controller translates D1 presentation props to the [proposal's wire fields](../../specs/proposal.md#11-contracts). For example, `budgetInr` maps to `budgetINR`, `joinByIso` to `joinBy`, and `settlementMode` to `mode`. The `intent` enum names actions. Neither an intent nor a `can` list grants permission.

Server-only rooms omit pins. Devnet rooms include the handle, network, genesis, program and publisher. Private receipt byte fields use unpadded base64url. The parser checks structure only. The verifier must independently bind the expected pins, frozen roster, index, version, proof and finalised record before showing inclusion.
