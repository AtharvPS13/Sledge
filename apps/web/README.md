# Web controllers

## Race the Alpine Express

Follow the [local setup](../../README.md#clean-local-start) and run `npm run dev`. Open
[Platform 404](http://127.0.0.1:5173/old-timetable.html) and choose **Race the Alpine Express**.
In a signed-in session choose **Profile → Play Alpine Express** below Station colours.

Steer with ← → or A/D, jump with ↑ or Space, spend a boost with B and pause with Escape.
Touch controls work together. At the split, stay left for the arches or boost right onto the
lip and jump from the chevrons. Jump left before the tunnel. Retry keeps the course and
the best run until you choose New run or exit. **Play by turns** offers six untimed decisions.

After `npm run build`, run `node scripts/release-build-race.mjs` to check the independently
compressed 404 responses and Profile launch cost. Run `node --test apps/web/site/race.test.mjs`
for the fixed-step simulation and `npm run test:site` with Chromium and DynamoDB Local for both launchers.

## Create, join and resume (C5)

The C8 shell calls the entry controller with the existing C4 auth object and trusted configured origins. No UI styling is included.

```ts
import { createEntryController } from "./entry.ts"
const entry = createEntryController({ appOrigin: location.origin, apiOrigin, auth, render: renderEntry })
// Only on the invitation route, before auth or any API request:
if (location.hash || location.search) {
  if (entry.captureInvite(new URL(location.href), path => history.replaceState(null, "", path))) {
    await entry.preview()
  }
}
```

Canonical private link: `/rooms/{roomId}#token={43-character-base64url-token}`. The shell must capture/scrub synchronously on arrival, before auth or third-party content. Tokens are never query parameters, rendered offer data, local/session storage, OIDC state or logs. A full-page sign-in discards the transient token: send the user back to the original private link after the clean C4 callback. Use C4 managed account recovery / fresh sign-in for a wrong inbox; the server alone checks verified email. The public shell must not call capture on the OIDC callback itself.

| Intent | Call |
| --- | --- |
| Create room | `entry.create(terms)` (UTC ISO dates, budget including shipping, host plays, gift mode, settlement; zero budget allowed) |
| Make private link | `await entry.createInvite(email)` (returns a one-time link for the explicit copy control only; never render/log/store the token elsewhere) |
| Revoke unused | `entry.revokeInvite(inviteId)` using current host room |
| Review terms | `entry.preview()` publishes only the bound offer |
| Accept | `entry.accept(alias, consent)` with explicit consent against the current offer |
| Sign in / recover | Navigate to the URL from `await entry.signIn(fresh)`; reopen the invitation after callback |
| Retry uncertain mutation | `entry.retry()` reuses the exact key, body and expected revision; respect retryAfterMs |
| Return / refresh own rooms | `entry.resume()`, then `entry.resume(true)` for next page; `entry.select(roomId)` revalidates membership |
| Decline, change account, sign out, leave page | `entry.reset()` (or `entry.dispose()` on unmount), clear copy control and all rendered old state |

Render the entire new state, not a merge with old private data. Disable commands while busy or when retryPending is true. A stale offer requires a new preview and deliberate consent; an unavailable invite is neutral (wrong inbox, forwarded, consumed or expired). A host invite replay deliberately returns only reissue: the explicit reissue action obtains a new token and invalidates the old unused one. Do not automatically replay a stale mutation. Retry keys stay in memory; after a reload or auth change, resume own rooms first to discover a possibly successful create/join instead of submitting again. C8 hands a successful room to the controller below. Production bundle: `dist/release/web/entry.js`.

## Ready and reveal (C6)

C6 connects the [v1 room transport](../../services/api/rooms/transport.ts) to a render callback. The application shell supplies the configured HTTPS API origin and the C4 in-memory access token getter. The origin comes from trusted configuration. Never take it from an invitation or query string.

```ts
import { bindLifecycle, createController } from './controller.ts'

const room = createController({ origin: apiOrigin, accessToken: auth.accessToken, render })
const unmount = bindLifecycle(room)
await room.enter(roomId, 'player')
```

Replace the entire rendered view on each callback. An absent letter means immediately unmount any private content. On every room, account or role change call `enter` again, even for the same room ID. A playing host uses separate `host` and `player` views. On sign-out or navigation away call `unmount()` before leaving the session. This disposes the controller and removes listeners.

| User action | Controller call |
| --- | --- |
| Save card | `act({ type: 'saveCard', revision, draft: { wish, avoidSeatIds } })` |
| Confirm the saved card with explicit consent | `act({ type: 'ready', revision, consent: true })` |
| Close admissions or draw | `act({ type: 'freeze', revision })` or `act({ type: 'draw', revision })` |
| Open privately | `act({ type: 'open', revision })` |
| Hide or refresh | `hide()` or `refresh()` |
| Observe a newer revision | `revision(number)` |

Use the revision of the view that prompted the action. Save any edited draft before confirming readiness and use the refreshed revision. A changed revision requires another deliberate action. Room writes use a fresh UUID and quoted revision. Never automatically repeat an open, draw, gift update, delivery confirmation or close.

Only focused status reads run on a timer. A new revision triggers a full room read. An open response stays private until a second room read confirms the same seat, revision and active version. Anchored letters start in `checking` with only hide/check actions. C9 owns proof results and C8 connects the screens and authenticated sessions.

## Purchase and withdrawal

Use the current render callback values. Disable actions while busy and replace the whole view on every update. Only show permission to order when `view.canOrder === true`. An acknowledged letter alone cannot grant it. A 409 or lost reservation reply clears the letter and refreshes the room. Room status has no private progress. Ask the player to open again to see whether the reservation committed. Never automatically repeat a reservation.

| Action | Controller input |
| --- | --- |
| Acknowledge, protect, mark bought or sent | Pass `act({ type, revision, version, assignmentId })` with `ack`, `reserve`, `bought` or `sent` from the current letter’s allowed actions. |
| Confirm arrival | Use `act({ type: 'received', revision, version, incomingRef })` with the receiver’s `room.incoming`. A playing host in player mode first requests `act({ type: 'checkIncoming', revision })`. |
| End an unfinished exchange | Only an authorized host with `view.canClose` can confirm `act({ type: 'close', revision, confirmIncomplete: true })`. This preserves protected gifts and ends access to letters. |
| Withdraw | Ask explicitly about off-platform purchases and confirm the consequences. Use `act({ type: 'leave', revision, confirm: true, untrackedPurchase })`. All three `withdrawn` values (`left`, `pending`, `hold`) end room access, even while repairs continue. |
| Uncertain withdrawal | `exitUnconfirmed` clears room access in this view. Check the signed-in room list on Home. Never replay a departure or claim success without its receipt. |
| Report | Use `act({ type: 'report', revision, target, reason })`. Select `room`, `letter` or `incoming`. The controller takes the reference from the view. Show the returned `caseId` even if the room refresh needs a retry. |

After reservation, only handmade gifts may skip the purchase step, and only if the current letter permits sending. A receiver can confirm an incoming gift before opening their own letter. The last receipt closes a complete room. Only a closed response with `closeReason: "complete"` earns the Christmas morning scene. Older replies without that field stay neutral. No additional gift history is stored.

Before the draw, leaving as host closes the room and cancels invitations. A departing guest changes the roster and resets readiness. After the draw, a repair or hold seals old letters. Show only the current giver’s changed or unchanged notice. Both require a fresh review, including any required receipt check. Never explain which private constraint prevented a repair. Held rooms retain reporting and authorized early closure.

For account deletion, finish C4 fresh login first. The backend checks authentication age. Call `const remove = room.prepareDeletion()` to clear the room and bind the confirmation to this session. After the user answers the purchase question and confirms deletion, call `await remove({ confirm: true, untrackedPurchase })` once. Reconfirm after a session change or focus loss. On `cleanupPending`, sign out through C4 and explain that access is disabled and cleanup is pending. Never claim that provider or backup deletion finished.

## Checking an anchored letter

Supply `proof(roomId, version)` to `createController`. Return independently pinned room settings as `pins`, the frozen seat IDs for that version as `roster`, and a trusted `readMemo(signature)` compatible with the [browser verifier](../../packages/verification/README.md#browser). Return undefined when the binding is missing. Never derive pins or seats from the receipt. The shell must supply this information separately, including after a repair.

After opening, send `act({ type: 'check', revision, version, assignmentId })` from the displayed letter. A check reads the private receipt and sends only the signature to the Memo reader. A five-second check timeout or missing evidence offers retry without an inclusion badge. Historical and mismatched results clear the private view. A successful check revalidates the room before exposing the next action. After an acknowledgement or reservation, check the new response again before proceeding. Server-only letters skip the check entirely.

## Public theme previews (C10)

```ts
import { createPublicPreviewController } from './public-preview.ts'
const previews = createPublicPreviewController()
render(previews.view())
// Pass this handler to FestivalThemesScreen, except navigation and template intents:
const onIntent = intent => render(previews.act(intent))
```

The browse view retains the full static catalog for total counts; `results()` returns the
matching example cards. Filtering combines category and case-insensitive keyword; reset
clears both. Keep state in memory and discard the controller when leaving the preview.
The shell owns back-to-welcome and the explicit private-room draft handoff; neither
action creates or joins a room here. No HTTP, auth, browser storage, contact data, roster,
or real capacity is used. All sizes, dates and terms are examples, not availability.
Production bundle: `dist/release/web/public-preview.js`. The same example catalog powers
the gallery without importing gallery fixtures into production.

## Missing pages and recovery

`npm run build` includes an independent `site/404.html` with only `lost.css` and `lost.js`. The page needs no account, settings or storage. Home works without JavaScript. The race described above is optional. Its replay and best time disappear when the game closes.

In Profile, choose **Make a passenger pass** under **Your avatar**. Choose a name and outfit, then select **Save pass**. The portrait in the header reopens the editor. The signed-in account keeps the portrait and name across reloads. After the first name, two saved renames are allowed. Outfit changes remain unlimited. The private pass never sets a room alias. Use the [test station](http://127.0.0.1:5173/play/0#profile) only with synthetic data.

The opening story supports tapping the left or right side, swiping horizontally and holding to pause. The scene bars and arrow keys also navigate. On desktop, brush the falling snow aside with the mouse or use the snowflake button to stop it. Reduced motion disables snowfall. The analog clock follows local device time. First Light is the default palette. Profile offers two other colours for the current session.

With `npm run dev`, visit `/cold-pass` on the loopback origin for an HTTP 404. Only missing HTML documents use the illustrated page. API, session, invitation, callback and asset paths keep separate responses. The release rehearsal checks these boundaries and simulates an HTTP 404; deployment routing is unchanged. Configuration, network and session failures stay in the ticket office. Starting over uses a clean URL and discards any sign-in code or invitation.

## Checks

Run in `apps/web` with Node 24.

```sh
npm ci --workspaces=false --prefix ../../packages/contracts --ignore-scripts
npm ci --workspaces=false --ignore-scripts
npm run check
export PLAYWRIGHT_BROWSERS_PATH=0
npx --no-install playwright install --only-shell chromium
npm test
```

Node tests deliberately deliver replies after cancellation. Chromium runs the browser bundle against intercepted requests and test-only controls at 320 and 1440 pixels. This covers the controllers in isolation, including browser fragment scrubbing, explicit acceptance and responsive keyboard controls. The signed HTTP/DynamoDB Local test in `services/api/rooms/transport.test.ts` exercises real server email-binding, invite expiry/consumption and same-key lost-response recovery. The userInfo and JWT keys are synthetic; no live Cognito or AWS credentials are used. Hosted login, live services, production screens and settlement require separate integration checks.

## Postcard safety rehearsal

In staging, sign in and choose **Discover → Open postcard club**. Use separate demo accounts. For an isolated rehearsal the loopback server includes a test account menu, which can impersonate any participant, Steward or Backup. Use the Discover page to open a room, expand Safety and help, choose a room alias, hide and block it, then report a category. The applicant queue and complaint queue have separate authorization. Keep the local requests synthetic.

- For a rehearsal, switch to Steward. Review the reported room alias and category. Choose a decision and reason. Quarantine or suspension pauses activity for everyone in this room. A report alone never decides guilt. The affected participant can appeal. Only a different reviewer may decide an appeal. Restoration does not undo personal blocks.
- Two distinct reviewers outside the participant cohort must be configured. If either goes off duty, stop admission. For a live service, add a verified duty signal, independent escalation path and audit access before enabling it. Handle imminent danger through the established emergency response process. Never post evidence to a public issue.
- The club holds private cases in the room row, scheduled for expiry seven days after the request deadline. Block pairs are scoped to the club table. Use synthetic demo accounts and retire demo data after the demonstration. No permanent storage or retention period for live cases is authorized.
- Set the staging parameters PostcardHosts, PostcardMembers and PostcardReviewers to comma-separated Cognito subjects. Hosts are included in the four-player minimum. At least two distinct reviewers must be outside the player group. Only use designated demo identities. Leave all three parameters empty to disable the club. Test that the directory is unavailable and all public writes are denied before removing steward coverage.

## Hosted private entry

Build from the root with `npm run build`. Serve only `dist/release/site/` and its bundled artwork, styles and fonts. Use a clean output directory: the build refuses unexpected website files, `VITE_` overrides, private key blocks and common literal credential assignments. These checks cover recognized patterns, so keep all secrets outside the source tree and release artifacts.

Supply same-origin `/settings.json` over HTTPS from the trusted deployment pipeline, separately from the build. Anyone can read this file. It requires four public strings: `userPoolId`, `clientId`, `hostedOrigin` (the Cognito managed login origin) and `apiOrigin` (the API HTTPS origin, no path or trailing slash). The only optional string is the pinned public `devnetPublisher` address. Unknown or invalid fields stop sign-in. Never send client secrets, user tokens, local identity overrides, RPC keys or signing material.

Serve the entry document at /, /callback and /rooms/{id} with no redirect. Register the exact site URL ending in /callback for sign-in and / for logout. Do not rewrite assets, settings or API calls to HTML. Serve these stable filenames with revalidation. Both HTML documents restrict scripts and styles to the site and block native form submissions. Before sign-in the app restricts connections to the site, the API, Cognito managed login and its regional issuer. When Devnet is configured, allow the exact `https://api.devnet.solana.com` origin as well. Set an HTTP `Content-Security-Policy` header with these exact destinations from first load and `frame-ancestors 'none'` at the host. HTML policy tags cannot prevent framing. Avoid logging callback queries. Test cache behavior, callback URLs, CORS, provider recovery, revocation and expiry before release.

The browser treats names, room titles and gift ideas as text. The server saves the private pass on the account profile. Concurrent edits use a revision check and account deletion replaces the profile with a tombstone. Room writes use shared validation in the client and the API. A visitor can always edit their local page. The API decides membership, roles, consent and allowed actions from verified identity and current room state.

After a full sign-in, paste the original private invitation in the dashboard. The page removes the fragment before loading configuration. It never saves invitation links or bearer tokens to persistent browser storage. Reloading requires sign-in. The operator pins the publisher and sets API admission to match the hosted entry. With Devnet enabled, new exchanges require published commitments. The browser loads the separate receipt reader only to verify a receipt. It sends the transaction signature to the configured Devnet origin without account credentials. Earlier rooms retain their mode. The postcard club uses the same authenticated API and separate room aliases.

With Chromium and DynamoDB Local, run `npm run test:site` after the release build. The test intercepts browser traffic, simulates the provider with ephemeral keys and exercises the real controllers and local room API. No AWS account is used. See staging issues #117–#119 for live checks.

### Functional screen handoff

- Start at Home, choose Create or select a private room. The local Host creates private rooms. Other test identities join using invitations. Declining dismisses the offer. Only the host can revoke a link.
- Letters lists draws without disclosing recipients. Reopen a room to check the current version before revealing. Use Report an issue on the room, open letter or incoming delivery. A server-only draw has no chain receipt.
- In the club, Postcard inbox lists arrived cards for the signed-in passenger. Open a room and choose Read postcard.
- Profile uses the signed session. Confirming deletion disables the account and requests cleanup. This does not promise immediate erasure or remove a Cognito user. Use disposable local identities only.
- The workspace workflow runs the browser journeys above with a local database and simulated provider. No live account, publisher or cloud credentials are needed.
