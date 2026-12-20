# B2 room transaction boundary

## B12 · Preset prompts in the postcard club

The local rehearsal and the configured staging demo use `/v1/postcards`. Club roles come from server configuration. A disabled reviewer no longer counts toward the required two independent stewards. A configured demo account does not establish live duty coverage.

Use the existing authenticated POST envelope with `id`, current `revision` and the following exact fields. Refresh the directory on stale revisions. Seat approval alone never opts someone in.

| Action in `type` | Additional fields | Result |
| --- | --- | --- |
| `promptConsent` | `policyVersion: 1`, `accepted: true` or `false` | An approved, eligible seat opts in separately. Withdrawing removes its answers from display even after a later opt-in. |
| `prompt` | `promptId: "BooksOrCocoa"`, `choice: "Books"` or `"Cocoa"` | One response per 60 seconds, at most three per member per room including withdrawn posts. A cooldown returns 429. No free text. |
| `hidePrompt` | `contentId` | Replace the answer for this viewer with just the ID and `hidden: true`. Keep this ID for reporting. |
| `reportPrompt` | `contentId`, `category` from `Harassment`, `Privacy`, `Other` | One private case per reporter per answer. Assigned reviewers see preset evidence without reporter identity. A report alone does not suspend anyone. |

Before the draw, opted-in participants get a `prompts` array of content IDs, prompt IDs, choices and room aliases or hidden placeholders. No array means the board is unavailable. Missing independent reviewers or a hold pauses the board. A personal block suppresses both directions. Hide before blocking to preserve the reporting placeholder. The existing review and independent appeal commands handle cases. No prompts influence matching. Evidence stays in the disposable room row under the existing expiry.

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

## B3 seat lifecycle

Use `createSeatService(client, TableName, { emailMacKey })` with an independently generated server-only key of at least 32 bytes; do not use a checked-in value. Invite creation takes `{email}`; raw token is only returned on the first successful command. Construct share URLs with a fragment, never place it in query parameters or provider redirect. If that response is lost, reissue with a new key (invalidates prior unused invite); the ledger never stores the token.

Preview and join must use `auth.verifiedEmail`'s trusted principal, not a body email or ID token. Preview returns limited terms and current revision. Join requires token, alias, matching terms digest, explicit consent, expected revision, and UUID command key. Consumption, roster/epoch update, navigation pointer and ledger commit in one transaction. All room writes fence the current revision and profile cutoff. Rate limit counts five preview/redemption attempts per subject per fixed ten-minute window; gateway and IP abuse limits belong to B9. Expired/revoked tokens and wrong inbox return the same unavailable error.

Card and ready mutations require active self seat and current roster epoch; no acting on another seat. Playing-host self-card is exposed via the trusted `ownCard` service method; existing HostVM cannot include ownDraft without changing shared C1 contracts. Coordinate UI integration with D2/D4 rather than leaking all drafts. #24 closes admission and stamps a new epoch; #37 handles retention/purge and earlier closure. The existing rooms workflow exercises all B2 and B3 groups against DynamoDB Local.

## B4 initial draw and reveal

`createDrawService(client, TableName)` freezes at a validated revision/epoch, deletes outstanding invite rows, increments epoch and gives the group a two-hour confirmation window. The owner explicitly draws once only after all current seats consent. It calls the existing matching package with its default cryptographic random source. An impossible graph, globally forced edge or fewer than four players yields the same INFEASIBLE response without a private diagnostic. Unconfirmed rooms are paused. Anchored rooms with trusted pins enter the B8 pending bridge instead of activating immediately. The same command ledger and CAS condition from B3 ensure one version wins.

A current authenticated active seat can explicitly open its own letter at the active version and expected revision. This persists an opened stamp before returning the assignment contract. Neither normal room reads nor host status returns the graph or private wishes; no request can select a giver seat. Reopening checks the current version and authenticated seat again. B8 gates anchored prepare/activation and receipts on the durable verified job; acknowledgements and lock transitions belong to #26. The room workflow now also runs when matching changes.

## B5 purchase protection

`createProgressService(client, TableName)` shares the room CAS and command ledger. Ack/reserve/bought/sent require current authenticated giver, explicitly opened version, matching assignmentId and revision. Reserve must commit before telling a user they may spend. Only ack of the active version permits reserve or later progress. Reserve and later are locks even when sent/received. Purchased rooms enforce reserve → bought → sent; a handmade room permits reserve → sent. Repeated commands never downgrade an edge. Anchored mode stays paused until B8 establishes exact settlement.

Only the intended receiver gets a sent edge's opaque `incomingRef`; no giver ID. The `incoming` self-only method supports playing hosts where the current HostVM cannot expose incoming fields. Received requires current version, intended receiver and marked sent; final receipt closes complete. Explicit owner close of unfinished rooms requires `{reason:"incomplete",confirmIncomplete:true}`, shortens room retention and preserves protected edges. No payment processing, automatic unlock, or release of obligations. #32 implements dropout/repair and #37 owns explicit purge/retention of opaque obligations.

Authorized closed-room projections include the stored `closeReason` (`complete` or `incomplete`) when available. They retain the report action and omit assignments, incoming references, per-person progress, rosters and drafts. The existing retention window applies.

## B6 exit and recovery

Call `createRepairService(client, TableName).leave(principal, rid, key, revision, { confirm: true, untrackedPurchase: false })` with the participant’s actual answer about off-system orders. The transaction removes the caller’s pointer and access, records the command receipt and fences any affected draw. Retrying the same key returns the original receipt without granting room access. Only a confirmed exit may retry against a newer revision of the same membership. A failed purchase always requires a fresh check.

After a server-only exit, the API worker can call `resume(rid)` immediately. A scheduler should also call `sweep(cursor?)` and follow the returned cursor until exhausted. It reads up to 25 `REPAIR` hints per page from `DueIndex`, rechecks the base room and conditionally replaces one whole version. Both methods are internal. An incident lock, off-system purchase, invalid draw, impossible repair or fewer than four survivors puts the room on hold. No path releases a lock. Pending publication keeps an immutable candidate and queues later exits; B8 resumes the exact verified job before activating or withholding.

The existing Room transactions workflow runs `npm --prefix services/api/rooms run check` and `npm --prefix services/api/rooms test` against DynamoDB Local. The §14 fixture accepts every legal optimum and exercises fresh acknowledgements, interrupted repairs and purchase races without a production seed.

## B7 privacy and cleanup

`createPrivacyService(client, TableName, { stewards })` defaults to no case readers. Configure the steward subject allowlist from trusted server configuration only. A current enabled member can report the room or a currently permitted letter with `{reason,contentRef}`; only whitelisted categories are accepted, with five reports/hour and UUID/revision idempotency. No free-text summary, subject or wish content is stored in the case. Case reads require an exact case reference and a live configured steward identity; the response exposes only category, scope, creation time and reference. Cases expire after 30 days.

For account removal, pass a principal from `auth.freshPrincipal(header)` (signed Cognito `auth_time` within five minutes) to `disable(principal,{confirm:true,untrackedPurchase:boolean})`. Disabling the profile and queuing cleanup are atomic. A still-valid token cannot restore access. The internal worker calls `sweepAccounts(cursor?)`, or `purgeAccount(subject)` for one job, repeatedly; each job checkpoints a page of at most 25 table rows, including historical seats whose pointers were removed. Active exits reuse B6 fencing and preserve protected gifts. Identifying seat fields, account pointers and command rows are removed. Keep the minimal disabled profile tombstone, including `providerDeletionPending`; actual Cognito account removal requires the authorised identity-provider process. Do not enable a deleted profile. A worker must resume pages until complete; the proposed 24-hour cleanup target requires scheduling and monitoring in #33. The service does not claim deletion of provider, backups or immutable settlement metadata.

Postcard cleanup removes the player’s application, preferences, posts, exclusions, draw links and deliveries. Open rooms stay open unless their host leaves, in which case they are unlisted. A locked exchange goes on hold when an active member is removed. Completed rooms stay complete. Reports and decisions retain their safety effect without identifying the removed account. The worker removes only that account’s block pairs after all room pages have been processed. A concurrent room or block update causes a retry from the last checkpoint.

Internal `sweepExpired(cursor?)` explicitly deletes expired API items and stale navigation pointers in bounded pages; run until the cursor is exhausted, then restart on the next schedule. TTL remains a backstop. Private reads independently enforce expiry. Publisher rows and disabled profiles are excluded. No new IAM permissions or infrastructure are deployed in B7. Existing room and auth CI cover the service boundaries against DynamoDB Local and synthetic signed tokens.

## B9 transport and maintenance (first slice of #33)

`createTransport(client, TableName, { cognito, allowedOrigin, emailMacKey, stewards, log })` returns a standard `Request → Response` HTTP handler. Provide a validated HTTPS static origin, pinned Cognito settings, server-owned invite MAC key and trusted steward configuration. All private routes authenticate a signed access token and a live profile; invite preview/join also verify provider email, and account removal checks fresh signed authentication. No test-identity header or role/body override exists. Only the exact configured origin gets CORS response headers; responses use private no-store, opaque request IDs and schema-defined errors. The optional log callback receives action class, status, request ID and latency only. Mutations require UUID keys and quoted numeric If-Match where applicable. Server-only room routes and account cleanup are wired; current anchored receipt reads are wired, but deployed anchored room creation remains disabled. Profile provisioning must be done through the trusted onboarding process and must preserve disabled tombstones.

`maintenance()` is a separate internal invocation, never an HTTP route. It advances one bounded page each of the repair, account and expiry sweepers and checkpoints continuation cursors at `SYS#MAINT / CURSOR`. Duplicate invocations are safe; conditional state writes preserve fences. The future EventBridge/Lambda wrapper should schedule this entry point, restrict invocations and monitor backlog. Tests send real HTTP requests over a disposable loopback listener with synthetic signed JWTs, mocked Cognito userInfo and DynamoDB Local; no deployed route or test identity path is introduced.

The second #33 slice adds SAM/API Gateway assembly and review-only roles. Remaining #33 work: account-specific Access Analyzer validation, approved static hosting/origin deployment, authorized IdP removal process, budget review and approved staging smoke. No cloud resources or policy attachments in this PR.

## B8 pending bridge

Trusted room creation with explicitly configured pins can use the existing Memo mode. The operator controls admission using `ExchangeAdmission` and `DevnetPublisher`. Set `ExchangeAdmission=paused` to fence new creates and allow existing rooms and idempotent retries to continue. Review the publisher stack and verify an initial draw and repair before selecting `solana-devnet-memo`. New requests for server-only settlement are rejected in that mode. Pass the exact public address to Netlify in `settings.json` and allow only the Devnet RPC origin for receipt verification. Existing pins never change. Initial draw/repair stores a private candidate (edges, fresh witnesses, exact public tuple) and a public-only `J#handle / V#version` job in the same revision transaction. The API never signs or calls Solana. The private maintenance worker strongly reads the job and compares record, publisher, mode, expiry and journaled signature; it conditions activation on that terminal verified row and the unchanged room revision. Pending stays inaccessible. Mismatches and terminal failures hold. The authenticated current receipt returns the snapshot’s opaque room-local seat IDs for proof verification, without additional names, wishes, identities, or assignment edges. If an exit races settlement, advance the settled predecessor but withhold the candidate; solve again relative to the last visible graph and locks, using a fresh monotone version. No historical or withheld witness is served.

`GET /v1/rooms/{rid}/me/receipt` requires a signed enabled current giver, active version and a durably opened letter; there is no caller-selected seat or version. Responses remain private/no-store. Anchored assignments report `checking`, not `included`; the client must independently read and verify the receipt and only then enable purchase. Backend progress requires the active verified snapshot, current assignment and acknowledgement, not a caller-supplied verification flag. Tests use synthetic terminal journal rows and a simulated memo reader, not real chain evidence; D4's independent rehearsal and approved deployment remain separate gates.
