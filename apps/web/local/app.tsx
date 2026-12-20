import { Directory } from '../site/Directory.tsx'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { privateScreens, roomHandlesError } from '../site/private.tsx'
import { PassengerPass, passengerService, Portrait, ProfilePass, type Pass } from '../site/Passenger.tsx'
import { SleighSpinner } from '../site/Scenery.tsx'
import { Profile, ReportReceipt } from '../site/Account.tsx'
import { Confirm, CopyInvitation, Create, Invitation, InvitationProblem, RetryRequest } from '../site/Booking.tsx'
import { useState } from 'react'
import { Departures, StationShell } from '../site/Station.tsx'
import { Dropdown } from '../site/Dropdown.tsx'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import './style.css'
import '../site/station.css'
import { createEntryController, type EntryView } from '../entry.ts'
import { createController, privateLetter, type View } from '../controller.ts'
import { email, names, origin, pilotNames } from './shared.ts'

const root = createRoot(document.getElementById('root')!)
const [, profile = '0', id] = /^\/play\/(\d+)(?:\/rooms\/([\w-]+))?$/.exec(location.pathname) ?? []
const me = names[+profile]
const host = profile === '0'
const path = (player: string, room = id) => '/play/' + player + (room ? '/rooms/' + room : '')
let screen = id ? '' : location.hash.slice(1)
const discover = location.search === '?discover'
const stationTabs = ['', 'home', 'profile', 'letters', 'create']
// Keep station tabs in one document. Room links and player changes still start a fresh session.
if (!discover) window.addEventListener('hashchange', () => {
  const next = location.hash.slice(1)
  if (id || !token || entry.busy || entry.retryPending || view.busy || view.cleanupPending ||
      !stationTabs.includes(next)) return location.reload()
  screen = next
  room.suspend()
  desk.reset()
  if (!next || next === 'home' || next === 'letters') void desk.resume()
})
const invited = location.hash.startsWith('#token=')
let invite = invited ? location.hash : ''
if (!discover && (id || !stationTabs.includes(screen)) && (location.hash || location.search))
  history.replaceState(null, '', location.pathname)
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
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    credentials: 'omit',
    body: req.body ? await req.text() : undefined,
  })
}

let token = ''
const accessToken = () => token
const account = passengerService(origin, accessToken, send)
let saved: Pass | undefined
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
    if (view.withdrawn || view.exitUnconfirmed) return desk.reset()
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
  root.render(<div className="opening" role="status"><SleighSpinner/>Opening Sledge…</div>)
  const session = await fetch('/session/' + profile, { method: 'POST', headers: local })
  if (!session.ok) throw Error()
  token = await session.text()
  saved = (await account()).pass ?? undefined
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
  root.unmount()
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
function conceal() {
  if (privateLetter(view)) flushSync(room.hide)
}
window.addEventListener('blur', conceal)
window.addEventListener('popstate', conceal)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) conceal()
})

function follow() {
  if (entry.room) location.replace(path(profile, entry.room.id))
}
// A room refresh unmounts the form. Keep the share capability only in this tab's memory.
let pendingLink: { friend: string; url: string } | undefined
function Invitations() {
  const [choice, choose] = useState(pendingLink?.friend ?? '')
  const [revoke, confirm] = useState<string>()
  const r = view.room!
  const joined = r.role === 'participant' ? [] : (r.readiness?.map((p) => p.display) ?? [])
  const available = names.filter((n) => n !== names[0] && !joined.includes(n))
  const friend = available.includes(choice) ? choice : available[0]
  const index = String(names.indexOf(friend))
  const link = pendingLink?.friend === friend ? pendingLink.url : undefined
  return (
    <section className="invitation-desk">
      {!friend || r.summary.active >= 12 ? <h2>All seats are taken</h2> : <>
      <h2>Invite your friends</h2>
      <Dropdown label="Invite a friend" value={friend} options={available} onChange={name => {
        pendingLink = undefined
        choose(name)
      }}/>
      <Button data-action="primary"
        onClick={async () => {
          pendingLink = undefined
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
            <Button data-action="secondary" onClick={() => location.assign(link)}>Review as {friend}</Button>
            <CopyInvitation link={link}/>
          </div>
        </div>
      )}
      </>}
      {r.role !== 'participant' &&
        r.unusedInvites?.map((inv, i) => (
          <Button data-action="negative"
            variant="secondary"
            key={inv.id}
            onClick={() => confirm(inv.id)}
          >
            Revoke invitation {i + 1} · expires {new Date(inv.expiresAt).toLocaleString()}
          </Button>
        ))}
      {revoke && <Confirm acceptAction="negative" title="Revoke this invitation?" cancelLabel="Cancel" acceptLabel="Confirm revocation"
        cancel={() => confirm(undefined)} accept={async () => {
          confirm(undefined)
          pendingLink = undefined
          await desk.select(id)
          if (entry.room) await desk.revokeInvite(revoke)
          await room.refresh()
        }}>
        <p>The unused link will stop working. Anyone who already joined keeps their seat.</p>
      </Confirm>}
    </section>
  )
}

const { Room, Letters, Withdrawal } = privateScreens({
  desk,
  room,
  read: () => view,
  isHost: () => host,
  Invitations,
  home: () => location.assign('/play/' + profile),
  clearInvite: () => {
    pendingLink = undefined
  },
})

function App() {
  const [pass, setPass] = useState(saved)
  const [editing, edit] = useState(false)
  if (view.cleanupPending)
    return (
      <main className="paper">
        <h1>Account disabled. Cleanup pending.</h1>
        <p>Restart the local app to reset test identities.</p>
      </main>
    )

  const home = '/play/' + profile
  const station = id ? home : ''
  const routes = {
    home: id ? home : '#home', discover: home + '?discover', create: host ? station + '#create' : undefined,
    letters: station + '#letters', profile: station + '#profile',
  }
  const tab = screen === 'letters' || screen === 'profile' || (screen === 'create' && host)
  const current = discover ? 'discover' : id ? undefined : tab ? screen : 'home'
  const busy = !!(entry.busy || view.busy)
  return (
    <StationShell routes={discover && !me ? { discover: routes.discover } : discover ? {
        ...routes, home, create: host ? home + '#create' : undefined, profile: home + '#profile', letters: home + '#letters'
      } : routes} current={current} busy={busy || !!entry.retryPending}
      account={<>
        {pass && <button className="pass-badge" disabled={busy || entry.retryPending} onClick={() => edit(true)}
          aria-label={`Passenger pass: ${pass.name}`}>
          <Portrait pass={pass}/><bdi>{pass.name}</bdi>
        </button>}
        <Dropdown label="Playing as" value={profile} options={Object.entries(discover ? pilotNames : names)}
          onChange={player => { conceal(); location.assign(path(player) + (discover ? '?discover' + location.hash : '')) }} disabled={busy || entry.retryPending}/>
      </>}
    >
      {editing && <PassengerPass account={account} saved={pass} welcome={false} close={next => {
        if (next) setPass(next)
        edit(false)
      }}/>}
      {discover ? !editing && <Directory role={!me ? 'reviewer' : host ? 'host' : 'member'} send={command => send(new Request(origin + '/v1/postcards', {
        method: command ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body: JSON.stringify(command),
      }))}/> : current === 'home' ? (
        <>
          <Departures entry={entry} resume={desk.resume} create={routes.create}
            select={rid => location.assign(path(profile, rid))} />
          <p className="rail-local">Local playthrough · Use test names and wishes only. Anyone on this device can switch players.</p>
        </>
      ) : <Exchange busy={busy} pass={pass} editPass={() => edit(true)}/>}
    </StationShell>
  )
}

function Exchange({ busy, pass, editPass }: { busy: boolean; pass?: Pass; editPass: () => void }) {
  const r = view.room,
    offer = entry.offer
  const back = () => {
    desk.reset()
    location.replace('/play/' + profile)
  }
  const error = view.error ?? entry.error?.code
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
    <div className="exchange-layout">
      <div className="paper">
        <ReportReceipt view={view} retry={room.refresh}/>
        {error && !view.caseId && !invited && !entry.retryPending && !roomHandlesError(view) && (
          <p role="alert">{messages[error] ?? 'Could not complete that action. Refresh and try again.'}</p>
        )}
        {error && !view.caseId && !invited && id && !offer && !r && !entry.retryPending && (
          <Button data-action="primary" onClick={() => location.reload()}>Reload room</Button>
        )}
        {entry.retryPending && <RetryRequest entry={entry} retry={async () => { await desk.retry(); follow() }}/>}
        {view.verification === 'mismatch' && !r && <p role="alert">Receipt mismatch. Stop shopping.</p>}
        <fieldset disabled={(busy && !privateLetter(view)) || entry.retryPending} aria-busy={busy}>
          {!id &&
            (screen === 'letters' ? (
              <>
                <Letters entry={entry} select={(rid) => location.assign(path(profile, rid))} />
                <a href={'/play/' + profile + '?discover#inbox'}>Postcard inbox</a>
              </>
            ) : screen === 'profile' ? (
              <Profile
                room={room}
                identity={
                  me + ' · Local test player. Deletion affects everyone using this identity until restart.'
                }
              >
                <ProfilePass pass={pass} edit={editPass}/>
              </Profile>
            ) : (
              <Create desk={desk} follow={follow}/>
            ))}
          {offer && <Invitation offer={offer} desk={desk} account={`Invitation for ${me}`} alias={me}
            follow={follow} decline={back}/>}
          {invited && !offer && entry.error && <InvitationProblem error={entry.error} desk={desk} back={back}/>}
          {r && <Room />}
          {(view.withdrawn || view.exitUnconfirmed) && <Withdrawal />}
          {busy && !privateLetter(view) && <p role="status">Updating…</p>}
        </fieldset>
      </div>
      <aside className="side">
        <h2>Local playthrough</h2>
        <p>
          Use test names and wishes only. Anyone on this device can switch players. No emails, payments or
          blockchain transactions.
        </p>
        <p>
          Invite a friend, review as that player and join. Use <b>Playing as</b> to return to Host. Repeat
          until at least four people have joined.
        </p>
      </aside>
    </div>
  )
}
