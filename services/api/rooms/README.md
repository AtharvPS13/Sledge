# B2 room transaction boundary

Node 24 from the repo root:

```sh
npm ci --prefix packages/contracts --ignore-scripts
npm ci --prefix infra/local --ignore-scripts
npm ci --prefix services/api/auth --ignore-scripts
npm ci --prefix services/api/rooms --ignore-scripts
npm --prefix services/api/rooms run check
npm --prefix infra/local run db:local # another terminal; wait for local endpoint
npm --prefix services/api/rooms test
```

The tests use an isolated randomly named DynamoDB Local table and synthetic subjects. They never seed a live endpoint.

**Trusted service interface:** `createRoomService(client, TableName)` accepts a server-authenticated principal (`subject`, `issuedAt` in UTC seconds), never a subject selected from HTTP request data. The trusted identity adapter must provision an enabled profile exactly once; disabled and cutoff profiles must not be reset. B9 owns the actual API/HTTP routing and safe error responses. Use the strongly consistent room read and explicit private view, not the stored state; do not log SDK request data, private state or raw error details.

`create(principal, uuid, body)` uses strict title, budget, UTC dates, plays, giftMode and settlement fields. Dates normalize before hashing; send-by must allow two hours after join closes. It commits the profile condition, room, owner's navigation pointer and subject-scoped 24-hour ledger together. An identical retry returns the current permitted projection, not an old response; changed payloads return KEY_REUSED. After a timeout retry the same UUID. Anchoring is disabled until trusted pins are provided by a later settlement slice. The host's default display alias is "Host"; seat lifecycle in #17 owns alias/roster changes.

State is encoded into `R#id/STATE` with separate conditional revision, expiry and TTL attributes; private JSON is bounded to 120 KiB to leave overhead below 128 KiB. The current contract permits host readiness and participant-only draft/roster; B3/B4 must preserve host/player privacy while implementing self-actions. No invitation, draw, purchase, publisher, or HTTP endpoint is implemented by B2. Expiry is max open date + 14 days here; #37 will enforce earlier closure purge and account cleanup. No cloud writes are needed.
