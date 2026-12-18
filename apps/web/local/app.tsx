import { Directory } from './Directory.tsx'
import { createRoot } from 'react-dom/client'
import { useState, type FormEvent } from 'react'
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
const discover=location.search === '?discover'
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
    host && (entry.room?.phase === 'open' || (entry.room?.phase === 'confirming' && entry.room.self.ready))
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
  if(discover) return render()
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

const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
function form(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()
  return new FormData(e.currentTarget)
}
function follow() {
  if (entry.room) location.replace(path(profile, entry.room.id))
}
function Create() {
  return (
    <form
      onSubmit={async (e) => {
        const data = form(e)
        const date = (name: string) => new Date(data.get(name) + 'T18:00:00+05:30').toISOString()
        await desk.create({
          title: String(data.get('title')),
          budgetINR: Number(data.get('budget')),
          plays: true,
          settlement: 'server-only',
          giftMode: 'bought',
          joinBy: date('join'),
          sendBy: date('send'),
          openAt: date('open'),
        })
        follow()
      }}
    >
      <p className="kicker">Secret gift exchange · 4–12 players</p>
      <h1>Start a gift exchange</h1>
      <p>
        You’re playing as the host. Invite at least three friends, collect their wishes and draw names in
        private.
      </p>
      <label>
        Room name
        <input name="title" required maxLength={60} defaultValue="Winter gift club" />
      </label>
      <label>
        Gift budget including shipping (₹)
        <input type="number" name="budget" min="0" max="100000" required defaultValue="700" />
      </label>
      <fieldset>
        <legend>Schedule · 6 pm IST</legend>
        <div className="row">
          {['join', 'send', 'open'].map((name, i) => (
            <label key={name}>
              {['Join by', 'Send by', 'Open gifts'][i]}
              <input
                type="date"
                name={name}
                required
                min={day(1)}
                max={day(29)}
                defaultValue={day([2, 7, 10][i])}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit">Create room</Button>
    </form>
  )
}

// A room refresh unmounts the form. Keep the share capability only in this tab's memory.
let pendingLink: { friend: string; url: string } | undefined
function Invitations() {
  const [choice, choose] = useState(pendingLink?.friend ?? '')
  const [feedback, message] = useState('')
  const r = view.room!
  const joined = r.role === 'participant' ? [] : (r.readiness?.map((p) => p.display) ?? [])
  const available = names.filter((n) => !joined.includes(n))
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

function Wishes({ done }: { done: () => void }) {
  const r = view.room!
  if (r.role !== 'participant') return null
  return (
    <form
      onSubmit={async (e) => {
        const data = form(e)
        const wish = String(data.get('wish')).trim()
        await room.act({
          type: 'saveCard',
          revision: r.revision,
          draft: { wish: wish ? [wish] : [], avoidSeatIds: data.getAll('avoid').map(String) },
        })
        if (view.room && !view.error && view.room.revision > r.revision)
          await room.act({ type: 'ready', revision: view.room.revision, consent: true })
        if (view.room?.self.ready) done()
        if (host && view.room?.self.ready) await room.enter(id, 'host')
      }}
    >
      <h2>Your wish list</h2>
      <label>
        Gift wish
        <input
          name="wish"
          maxLength={100}
          defaultValue={r.ownDraft?.wish[0]}
          placeholder="Something you’d like to receive"
        />
      </label>
      <details>
        <summary>Private exclusions</summary>
        <p>Don’t pair me in either direction with</p>
        {r.roster?.map((p) => (
          <label key={p.seat}>
            <input
              type="checkbox"
              name="avoid"
              value={p.seat}
              defaultChecked={r.ownDraft?.avoidSeatIds.includes(p.seat)}
            />{' '}
            {p.display}
          </label>
        ))}
      </details>
      <p>Confirm that you’re ready to take part on these terms.</p>
      <Button type="submit">Save and confirm</Button>
    </form>
  )
}

function Exchange() {
  const [leaving, setLeaving] = useState(false)
  const r = view.room!
  const l = view.letter
  const revision = r.revision
  const incoming = r.role === 'participant' && r.incoming
  return (
    <>
      {r.self.notice?.type === 'CHECK_AGAIN' && (
        <p role="status">Your assignment changed. Check your new letter before buying.</p>
      )}
      {!l ? (
        <Button onClick={() => room.act({ type: 'open', revision })}>Open my letter</Button>
      ) : (
        <section className="ticket">
          <p className="kicker">Your private recipient</p>
          <h2>{l.recipient.display}</h2>
          {l.recipient.wish.map((w) => (
            <p key={w}>{w}</p>
          ))}
          <p role="status">{l.progress === 'sent' ? 'Gift sent' : 'Gift status · ' + l.progress}</p>
          <div className="row">
            {(['ack', 'reserve', 'bought', 'sent'] as const).map(
              (type, i) =>
                l.can.includes(type) && (
                  <Button
                    key={type}
                    onClick={() =>
                      room.act({ type, revision, version: l.version, assignmentId: l.assignmentId })
                    }
                  >
                    {['Confirm recipient', 'Reserve gift', 'Mark bought', 'Mark sent'][i]}
                  </Button>
                ),
            )}
            <Button variant="secondary" onClick={room.hide}>
              Hide letter
            </Button>
          </div>
        </section>
      )}
      {incoming ? (
        <Button onClick={() => room.act({ type: 'received', revision, ...incoming })}>
          Confirm delivery
        </Button>
      ) : (
        host && (
          <Button variant="secondary" onClick={() => room.act({ type: 'checkIncoming', revision })}>
            Check delivery
          </Button>
        )
      )}
      {!leaving ? (
        <Button variant="ghost" onClick={() => setLeaving(true)}>
          Leave room
        </Button>
      ) : (
        <form
          onSubmit={(e) => {
            const data = form(e)
            void room.act({ type: 'leave', revision, confirm: true, untrackedPurchase: data.has('ordered') })
          }}
        >
          <p>Leaving ends your access and may pause everyone’s purchases.</p>
          <label>
            <input name="ordered" type="checkbox" /> I already placed an unrecorded order
          </label>
          <div className="row">
            <Button variant="wax" type="submit">
              Confirm withdrawal
            </Button>
            <Button variant="secondary" onClick={() => setLeaving(false)}>
              Stay
            </Button>
          </div>
        </form>
      )}
    </>
  )
}

function Room() {
  const [editing, setEditing] = useState(false)
  const r = view.room!
  const { active, ready } = r.summary
  const confirm = r.phase === 'confirming'
  const revision = r.revision
  return (
    <>
      <p className="kicker">{r.activeVersion ? 'Draw ' + r.activeVersion : 'Private exchange'}</p>
      <h1>{r.title}</h1>
      <div className="row">
        <strong>{active} players</strong>
        {confirm && <strong>{ready} ready</strong>}
        <Button variant="secondary" onClick={room.refresh}>
          Refresh
        </Button>
      </div>
      {r.role !== 'participant' && r.readiness && (
        <ul>
          {r.readiness.map((p) => (
            <li key={p.seat}>
              {p.display}
              {p.ready ? ' · Ready' : ''}
            </li>
          ))}
        </ul>
      )}
      {r.phase === 'open' &&
        (host ? (
          <>
            <Invitations />
            <p>
              Lock the list once everyone has joined. Unused invitations will expire. Everyone then has two
              hours to confirm.
            </p>
            <Button
              variant="wax"
              disabled={active < 4}
              onClick={async () => {
                pendingLink = undefined
                await room.act({ type: 'freeze', revision })
                if (view.room?.phase === 'confirming') await room.enter(id, 'player')
              }}
            >
              Lock guest list
            </Button>
          </>
        ) : (
          <>
            <h2>Waiting for the host</h2>
            <p>Switch to Host to invite more players or lock the guest list.</p>
          </>
        ))}
      {confirm &&
        (r.self.ready && !editing && !(host && r.role === 'participant') ? (
          <>
            <h2>You’re ready</h2>
            <p>Switch players to confirm each wish list, then return to Host to draw names.</p>
            <Button variant="secondary" onClick={() => (host ? room.enter(id, 'player') : setEditing(true))}>
              Edit wishes
            </Button>
            {host && (
              <Button
                disabled={active !== ready}
                onClick={async () => {
                  await room.act({ type: 'draw', revision })
                  if (view.room?.activeVersion) await room.enter(id, 'player')
                }}
              >
                Draw names
              </Button>
            )}
          </>
        ) : r.role === 'participant' ? (
          <Wishes done={() => setEditing(false)} />
        ) : (
          <Button onClick={() => room.enter(id, 'player')}>Write my wish list</Button>
        ))}
      {r.phase === 'active' && <Exchange />}
      {r.phase === 'hold' && <h2>Shopping paused. A safe repair isn’t available.</h2>}
      {['repairing', 'pending'].includes(r.phase) && <h2>Updating the draw. Please wait before buying.</h2>}
      {r.phase === 'closed' && <h2>Exchange complete</h2>}
      {r.phase === 'expired' && <h2>Room expired</h2>}
    </>
  )
}

function App() {
  if(discover) return <Directory token={token} profile={profile} />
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
          <a href={'/play/'+profile+'?discover'}>Discover</a>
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
