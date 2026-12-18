import { Directory } from './Directory.tsx'
import { createRoot } from 'react-dom/client'
import { privateScreens } from '../site/private.tsx'
import { useState } from 'react'
import { LetterShell } from '../../../packages/ui/src/components/LetterShell.tsx'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import './style.css'
import { createEntryController, type EntryView } from '../entry.ts'
import { createController, type View } from '../controller.ts'
import { email, names, origin } from './shared.ts'

const root = createRoot(document.getElementById('root')!)
const [, profile = '0', id] = /^\/play\/(\d+)(?:\/rooms\/([\w-]+))?$/.exec(location.pathname) ?? []
const me = names[+profile]
const host = profile === '0'
const path = (player: string, room = id) => '/play/' + player + (room ? '/rooms/' + room : '')
const discover = location.search === '?discover'
let invite = location.hash.startsWith('#token=') ? location.hash : ''
if (!discover && (location.hash || location.search)) history.replaceState(null, '', location.pathname)
const local = { 'x-sledge-local': '1' }
async function send(req: Request) {
  const url = new URL(req.url)
  if (url.origin !== origin || !url.pathname.startsWith('/v1/')) throw Error()
  const headers = new Headers(req.headers)
  headers.set('x-sledge-local', '1')
  return fetch(url.pathname + url.search, {
    method: req.method,
    headers,
    signal: req.signal,
    redirect: 'error',
    credentials: 'omit',
    body: req.body ? await req.text() : undefined,
  })
}

let token = ''
const accessToken = () => token
let entry: EntryView = {},
  view: View = {}
const desk = createEntryController({
  appOrigin: origin,
  apiOrigin: origin,
  send,
  auth: {
    accessToken,
    start: async () => {
      throw Error('Local only')
    },
  },
  render: (next) => {
    entry = next
    render()
  },
})
const room = createController({
  origin,
  accessToken,
  send,
  render: (next) => {
    view = next
    render()
  },
})
const enter = () =>
  room.enter(
    id,
    entry.room?.role === 'non-playing-host' ||
      (host &&
        (entry.room?.phase === 'open' || (entry.room?.phase === 'confirming' && entry.room.self.ready)))
      ? 'host'
      : 'player',
  )
function render() {
  root.render(<App />)
}

async function start() {
  const session = await fetch('/session/' + profile, { method: 'POST', headers: local })
  if (!session.ok) throw Error()
  token = await session.text()
  if (discover) return render()
  if (invite) {
    const captured = desk.captureInvite(new URL(origin + '/rooms/' + id + invite), () => {})
    invite = ''
    if (captured) await desk.preview()
  } else if (!id) await desk.resume()
  else {
    await desk.select(id)
    if (entry.room) await enter()
  }
}
start().catch(() => root.render(<p role="alert">Local session unavailable. Restart the app and reload.</p>))
window.addEventListener('pagehide', () => {
  pendingLink = undefined
  room.dispose()
  desk.dispose()
  token = ''
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
window.addEventListener('blur', () => {
  if (view.letter || view.busy === 'open') room.hide()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && view.letter) room.hide()
})

function follow() {
  if (entry.room) location.replace(path(profile, entry.room.id))
}
// A room refresh unmounts the form. Keep the share capability only in this tab's memory.
let pendingLink: { friend: string; url: string } | undefined
function Invitations() {
  const [choice, choose] = useState(pendingLink?.friend ?? '')
  const [feedback, message] = useState('')
  const r = view.room!
  const joined = r.role === 'participant' ? [] : (r.readiness?.map((p) => p.display) ?? [])
  const available = names.filter((n) => n !== names[0] && !joined.includes(n))
  const friend = available.includes(choice) ? choice : available[0]
  const index = String(names.indexOf(friend))
  const link = pendingLink?.friend === friend ? pendingLink.url : undefined
  if (!friend) return null
  return (
    <section>
      <label>
        Invite a friend
        <select
          value={index}
          onChange={(e) => {
            choose(names[+e.target.value])
            pendingLink = undefined
            message('')
          }}
        >
          {available.map((n) => (
            <option key={n} value={names.indexOf(n)}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <Button
        onClick={async () => {
          pendingLink = undefined
          message('')
          await desk.select(id)
          if (!entry.room) return
          const result = await desk.createInvite(email(friend))
          if (result)
            pendingLink = { friend, url: location.origin + '/play/' + index + result.slice(origin.length) }
          await room.refresh()
        }}
      >
        Create invitation
      </Button>
      {link && (
        <div className="ticket">
          <p>
            Review this invitation as {friend} here or copy it to another tab. After joining, switch back to
            Host.
          </p>
          <div className="row">
            <Button onClick={() => location.assign(link)}>Review as {friend}</Button>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link)
                  message('Copied')
                } catch {
                  message('Clipboard unavailable. Use Review instead.')
                }
              }}
            >
              Copy invitation
            </Button>
          </div>
          <p role="status">{feedback}</p>
        </div>
      )}
    </section>
  )
}

const { Create, Room } = privateScreens({
  desk,
  room,
  read: () => view,
  isHost: () => host,
  Invitations,
  follow,
  clearInvite: () => {
    pendingLink = undefined
  },
})

function App() {
  if (discover) return <Directory token={token} profile={profile} />
  const r = view.room,
    offer = entry.offer
  const terms = r ?? offer
  const error = view.error ?? entry.error?.code
  const busy = !!(entry.busy || view.busy)
  const messages: Record<string, string> = {
    STALE: 'The room changed. Review the latest details and try again.',
    INVALID: id
      ? 'Check your entry. Wishes cannot include contact details or links.'
      : 'Check the fields. Send at least a day after joining and open gifts on or after sending.',
    UNAVAILABLE: 'This player has no access. Return to Host or open a fresh invitation.',
    INFEASIBLE: 'No draw fits these exclusions. Review the private preferences.',
    UNAUTHENTICATED: 'Reload to renew your local session.',
    PAUSED: 'This action is paused. Refresh and check the room status.',
  }
  return (
    <LetterShell
      brandSubtitle="Local exchange"
      headerActions={
        <>
          <a href={'/play/' + profile + '?discover'}>Discover</a>
          <a href={host ? '/' : '/play/' + profile}>My rooms</a>
          <label>
            Playing as{' '}
            <select value={profile} onChange={(e) => location.assign(path(e.target.value))}>
              {names.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </>
      }
      aside={
        <div className="side">
          {terms && (
            <>
              <h2>Room terms</h2>
              <strong>₹{terms.budgetINR} including shipping</strong>
              {[terms.joinBy, terms.sendBy, terms.openAt].map((d, i) => (
                <p key={i}>
                  {['Join by', 'Send by', 'Open gifts'][i]} ·{' '}
                  {new Date(d).toLocaleDateString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    day: 'numeric',
                    month: 'short',
                  })}
                  , 6 pm IST
                </p>
              ))}
            </>
          )}
          <h2>Local playthrough</h2>
          <p>
            Use test names and wishes only. Anyone on this device can switch players. No emails, payments or
            blockchain transactions.
          </p>
          <p>
            Invite a friend, review as that player and join. Use <b>Playing as</b> to return to Host. Repeat
            until at least four people have joined.
          </p>
          {entry.rooms?.length ? (
            <>
              <h2>My rooms</h2>
              {entry.rooms.map((x) => (
                <a key={x.id} href={path(profile, x.id)}>
                  {x.title} · {x.phase}
                </a>
              ))}
            </>
          ) : null}
        </div>
      }
    >
      <div className="paper">
        {error && (
          <p role="alert">{messages[error] ?? 'Could not complete that action. Refresh and try again.'}</p>
        )}
        {error && id && !offer && !r && !entry.retryPending && (
          <Button onClick={() => location.reload()}>Reload room</Button>
        )}
        {entry.retryPending && (
          <Button
            onClick={async () => {
              await desk.retry()
              follow()
            }}
          >
            Retry
          </Button>
        )}
        <fieldset disabled={busy || entry.retryPending} aria-busy={busy}>
          {!id && (host ? <Create /> : <h1>{me}’s rooms</h1>)}
          {offer && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                await desk.accept(me, true)
                follow()
              }}
            >
              <p className="kicker">Invitation for {me}</p>
              <h1>{offer.title}</h1>
              <p>
                Buy a gift within ₹{offer.budgetINR}, including shipping. Check the schedule before joining.
              </p>
              <label>
                <input type="checkbox" required /> I agree to the room terms and budget.
              </label>
              <Button type="submit">Join room</Button>
            </form>
          )}
          {r && <Room />}
          {view.withdrawn && (
            <>
              <h1>You left the room</h1>
              <p>Switch to a remaining player to see the outcome.</p>
            </>
          )}
          {busy && <p role="status">Updating…</p>}
        </fieldset>
      </div>
    </LetterShell>
  )
}
