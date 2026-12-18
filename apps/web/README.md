# Ready and reveal controller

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

Use the revision of the view that prompted the action. Save any edited draft before confirming readiness and use the refreshed revision. A changed revision requires another deliberate action. Each mutation uses a fresh UUID and quoted revision. A server `RETRY` permits one retry with the same key for non-open commands. A failed reveal always requires another explicit open.

Only focused status reads run on a timer. A new revision triggers a full room read. An open response stays private until a second room read confirms the same seat, revision and active version. Anchored letters start in `checking` with only hide/check actions. C7 owns progress and withdrawal, C9 owns proof results, and C8 connects the screens and authenticated sessions.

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

Node tests deliberately deliver replies after cancellation. Chromium runs the browser bundle against intercepted requests and test-only controls at 320 and 1440 pixels. This covers the controller in isolation. Hosted login, live services, production screens and settlement require separate integration checks.
