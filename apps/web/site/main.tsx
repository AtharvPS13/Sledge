import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { useState } from 'react'
import { createBrowserAuth } from '../../../services/api/auth/browser.ts'
import { endpoints } from '../../../services/api/auth/config.ts'
import { createEntryController, type EntryView } from '../entry.ts'
import { createController, privateLetter, type View } from '../controller.ts'
import { privateScreens, roomHandlesError } from './private.tsx'
import { Profile, ReportReceipt } from './Account.tsx'
import { Departures, StationShell, type Destination } from './Station.tsx'
import { SleighSpinner } from './Scenery.tsx'
import { Discover } from './Discover.tsx'
import { RobinStamp, Story, TicketOffice } from './Story.tsx'
import { Directory } from './Directory.tsx'
import { PassengerPass, passengerService, Portrait, ProfilePass, type Pass } from './Passenger.tsx'
import { Confirm, CopyInvitation, Create, Invitation, InvitationProblem, RetryRequest } from './Booking.tsx'
import { devnetGenesis, devnetMemoProgram } from '../../../packages/contracts/index.ts'
import type { ThemePreviewCard } from '../../../packages/ui/src/contracts/themes.ts'

const root = createRoot(document.getElementById('app')!)
const replace = (path: string) => history.replaceState(null, '', path)

// Only retry reads. An authorization code or a room mutation might already have been consumed.
async function resilientFetch(input: Request | string, options?: RequestInit) {
  const request = new Request(input, options)
  if (request.method !== 'GET') return fetch(request)
  for (let attempt = 0; ; attempt++) {
    request.signal.throwIfAborted()
    try {
      const response = await fetch(request)
      if (attempt === 2 || ![500, 502, 503, 504].includes(response.status) || response.headers.has('Retry-After'))
        return response
      await response.body?.cancel()
    } catch (error) {
      if (attempt === 2 || request.signal.aborted || !(error instanceof TypeError)) throw error
    }
    await new Promise(resolve => setTimeout(resolve, 250 * 2 ** attempt))
  }
}

async function settings() {
  const response = await resilientFetch('/settings.json', {
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
  }).catch(() => null)
  if (!response) return null
  if (!response.ok || location.protocol !== 'https:') throw Error()
  const config = await response.json()
  const { apiOrigin, userPoolId, clientId, hostedOrigin, devnetPublisher } = config
  const fields = ['apiOrigin', 'userPoolId', 'clientId', 'hostedOrigin', 'devnetPublisher']
  if (
    Object.keys(config).some(key => !fields.includes(key)) ||
    (devnetPublisher !== undefined && typeof devnetPublisher !== 'string') ||
    [apiOrigin, userPoolId, clientId, hostedOrigin].some(value => typeof value !== 'string') ||
    !apiOrigin.startsWith('https://') ||
    new URL(apiOrigin).origin !== apiOrigin ||
    /[*,;]/.test(apiOrigin + hostedOrigin)
  )
    throw Error()
  const publisher = devnetPublisher
  if (publisher !== undefined && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(publisher)) throw Error()
  const { issuer, origin } = endpoints({ userPoolId, clientId, hostedOrigin })
  // Narrow the document policy before sign-in or any authenticated request.
  const policy = document.createElement('meta')
  policy.httpEquiv = 'Content-Security-Policy'
  policy.content = `connect-src 'self' ${apiOrigin} ${origin} ${new URL(issuer).origin}${publisher ? ' https://api.devnet.solana.com' : ''}`
  document.head.append(policy)
  const auth = createBrowserAuth(
    {
      userPoolId,
      clientId,
      hostedOrigin,
      callback: location.origin + '/callback',
      logout: location.origin + '/',
    },
    sessionStorage,
    replace,
    (url, { body, ...options }) => resilientFetch(url, {
      ...options, body: body instanceof Uint8Array ? new Uint8Array(body) : body,
    }),
  )
  return { auth, apiOrigin, publisher }
}

function loading(message: string) {
  root.render(<div className="opening" role="status"><SleighSpinner/>{message}</div>)
}

function stationStyles() {
  if (document.querySelector('link[href="/site.css"]')) return true
  return new Promise<boolean>(resolve => {
    const link = document.createElement('link')
    function finish(ready: boolean) {
      clearTimeout(timer)
      if (!ready) link.remove()
      resolve(ready)
    }
    const timer = setTimeout(() => finish(false), 12000)
    link.rel = 'stylesheet'
    link.href = '/site.css'
    link.onload = () => finish(true)
    link.onerror = () => finish(false)
    document.head.append(link)
  })
}

async function boot() {
  const callback = location.pathname === '/callback' ? new URL(location.href) : undefined
  const invited = location.pathname.startsWith('/rooms/')
  const welcome = location.pathname === '/' && !location.search && !location.hash
  replace('/')
  // Scrub invitations and sign-in codes before loading any styles or illustrations.
  loading('Opening Sledge…')
  const [styled, station] = await Promise.all([stationStyles(), settings().catch(() => undefined)])
  if (!styled) {
    return root.render(<main className="opening">
      <h1>Check your connection</h1>
      <p role="alert">The station couldn’t finish loading.</p>
      <button onClick={start}>Try again</button>
    </main>)
  }
  if (!station) {
    const offline = station === null
    return root.render(<TicketOffice message={offline ? 'Check your connection' : 'Station settings unavailable'}>
      <p role="alert">{offline
        ? 'We couldn’t reach Sledge. Reconnect to the internet, then try again.'
        : 'Sledge couldn’t open sign-in safely. Try again later. If this continues, contact the site owner.'}</p>
      {(callback || invited) && <p>Start a new sign-in. If you have an invitation, use the original link after signing in.</p>}
      <button data-action="primary" onClick={() => {
        // A retry starts from the clean URL. Never replay a callback or invitation.
        start()
      }}>Try again</button>
    </TicketOffice>)
  }
  const { auth, apiOrigin, publisher } = station
  let signingIn = false
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
  async function signIn() {
    if (signingIn) return
    signingIn = true
    try {
      location.assign(await auth.start(true))
    } catch {
      signingIn = false
      login('Sign in couldn’t start. Allow session storage and try again.')
    }
  }
  function login(message: string) {
    root.render(<TicketOffice message={message} signIn={signIn} />)
  }
  if (welcome) return root.render(<Story signIn={signIn} />)
  if (!callback)
    return login(invited ? 'Invitation protected. Sign in to continue.' : 'Private gift exchanges')
  try {
    await auth.complete(callback)
  } catch {
    return login('Sign in again')
  } finally {
    replace('/')
  }
  let entry: EntryView = {},
    view: View = {},
    host = false,
    active = false,
    link = '',
    stopped = false
  const desk = createEntryController({
    appOrigin: location.origin,
    apiOrigin,
    auth,
    send: resilientFetch,
    render: (next) => {
      entry = next
      paint()
    },
  })
  const proofModule = '/room-proof.js'
  const room = createController({
    proof: publisher ? (_roomId, _version, current, roster) => {
      if (!current.pins || !roster) return undefined
      return { roster, pins: { handle: current.pins.handle, publisher, network: 'devnet',
        genesis: devnetGenesis, program: devnetMemoProgram },
        async readMemo(signature) {
          const { checkMemo }: typeof import('./room-proof.ts') = await import(proofModule)
          return checkMemo(publisher, signature)
        },
      }
    } : undefined,
    origin: apiOrigin,
    accessToken: auth.accessToken,
    send: resilientFetch,
    render: (next) => {
      view = next
      if (view.withdrawn || view.exitUnconfirmed) return desk.reset()
      paint()
    },
  })
  function clearInvite() {
    link = ''
  }
  let passenger: Pass | undefined
  let editor: 'welcome' | 'edit' | undefined
  async function accountFetch(input: Request | string, options?: RequestInit) {
    const response = await resilientFetch(input, options)
    if (response.status === 401) expire()
    return response
  }
  const loadAccount = passengerService(apiOrigin, auth.accessToken, accountFetch)
  const profile = await loadAccount().catch(() => undefined)
  if (stopped) return
  passenger = profile?.pass ?? undefined
  const club = profile?.club
  let postcards = false
  function sendPostcard(command?: object) {
    return accountFetch(apiOrigin + '/v1/postcards', {
      method: command ? 'POST' : 'GET', cache: 'no-store', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { authorization: 'Bearer ' + auth.accessToken(), 'content-type': 'application/json' },
      body: JSON.stringify(command),
    })
  }
  function clearPass() {
    passenger = undefined
    editor = undefined
  }
  function editPass() {
    clearInvite()
    if (view.letter) room.hide()
    editor = 'edit'
    paint()
  }
  function stop() {
    stopped = true
    clearPass()
    clearInvite()
    room.dispose()
    desk.dispose()
  }
  async function endSession(reason: 'switch' | 'logout' | 'cleanup') {
    if (stopped) return
    stop()
    loading('Signing out…')
    const { url, revoked } = await auth.signOut()
    const cleanup = reason === 'cleanup'
    if (cleanup || !revoked) {
      root.render(<TicketOffice message={cleanup ? 'Account disabled. Cleanup pending.' : 'This tab is signed out'}>
        {cleanup && <p>You no longer have access to your exchanges. Data cleanup is still in progress.
          Your sign-in provider manages its own account.</p>}
        {!revoked && <p role="alert">We couldn’t revoke your session with the sign-in provider.
          Finish signing out there before leaving this device.</p>}
        <button data-action="primary" onClick={() => location.replace(url)}>Finish signing out</button>
      </TicketOffice>)
    } else if (reason === 'switch') await signIn()
    else location.replace(url)
  }
  function expire() {
    if (!stopped) {
      stop()
      login('Session expired. Sign in again.')
    }
  }
  window.addEventListener('pagehide', () => {
    stop()
    root.unmount()
  }, { once: true })
  function conceal() {
    if (active && privateLetter(view)) flushSync(room.hide)
  }
  window.addEventListener('blur', conceal)
  window.addEventListener('popstate', conceal)
  document.addEventListener('visibilitychange', () => {
    if (!auth.accessToken()) expire()
    else if (view.withdrawn || view.exitUnconfirmed) return
    else if (document.hidden && active) {
      clearInvite()
      flushSync(room.suspend)
    }
    else if (active) void room.resume()
  })
  const timer = setInterval(() => {
    if (stopped || !auth.accessToken()) {
      clearInterval(timer)
      expire()
    }
  }, 1000)
  function paint() {
    if (stopped) return
    if (!auth.accessToken() || entry.error?.code === 'UNAUTHENTICATED' || view.error === 'UNAUTHENTICATED')
      return expire()
    if (view.cleanupPending) {
      void endSession('cleanup')
      return
    }
    root.render(<App />)
  }
  let screen: Destination | 'invitation' = 'home'
  let template: ThemePreviewCard | undefined
  let dirty = false
  let leaving: Destination | undefined
  async function home(next: Destination = 'home', theme?: ThemePreviewCard) {
    if (!active && screen === 'create' && next === 'create') return
    if (dirty) {
      leaving = next
      return paint()
    }
    if (postcards) replace('/')
    postcards = false
    screen = next
    template = theme
    clearInvite()
    active = false
    room.suspend()
    desk.reset()
    if (next === 'home' || next === 'letters') await desk.resume()
  }
  async function follow() {
    const r = entry.room
    if (!r) return
    dirty = false
    active = true
    host = r.role !== 'participant'
    room.suspend()
    await room.enter(
      r.id,
      r.role === 'non-playing-host' ||
        (host && (r.phase === 'open' || (r.phase === 'confirming' && r.self.ready)))
        ? 'host'
        : 'player',
    )
    await room.resume()
  }
  async function select(id: string) {
    await desk.select(id)
    await follow()
  }
  function Invitations() {
    const [revoke, confirm] = useState<string>()
    const r = view.room!
    if (r.role === 'participant') return null
    const unused = r.unusedInvites ?? []
    return (
      <section className="invitation-desk">
        {r.summary.active >= 12 ? <h2>All seats are taken</h2> : <>
        <div className="invite-title"><h2>Invite your friends</h2><RobinStamp/></div>
        <p>One private link per verified inbox. Share it yourself. A fresh link replaces any unused one for that address.</p>
        {entry.reissue && <p role="status">The link can’t be recovered. Reissue it for the same inbox.</p>}
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const email = String(new FormData(e.currentTarget).get('email'))
            clearInvite()
            await desk.select(r.id)
            if (!entry.room || stopped) return
            link = (await desk.createInvite(email)) ?? ''
            await room.refresh()
          }}
        >
          <label>
            Verified email
            <input type="email" name="email" maxLength={254} required autoComplete="off" spellCheck={false}
              onChange={() => { if (link) { clearInvite(); paint() } }} />
          </label>
          <div className="row">
            {!entry.reissue && <button data-action="primary" className="wax">Create invitation</button>}
            {(unused.length > 0 || entry.reissue) && <button data-action="secondary">Reissue invitation</button>}
          </div>
        </form>
        {link && unused.length > 0 && <div className="share-invite"><CopyInvitation link={link}/></div>}
        </>}
        {unused.map((inv, i) => (
          <button data-action="negative" className="revoke" key={inv.id} onClick={() => confirm(inv.id)}>
            Revoke invitation {i + 1} · expires {new Date(inv.expiresAt).toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short',
            })} IST
          </button>
        ))}
        {revoke && <Confirm acceptAction="negative" title="Revoke this invitation?" cancelLabel="Cancel" acceptLabel="Confirm revocation"
          cancel={() => confirm(undefined)} accept={async () => {
            confirm(undefined)
            clearInvite()
            await desk.select(r.id)
            if (!entry.room || stopped) return
            await desk.revokeInvite(revoke)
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
    clearInvite,
    home: () => home(),
    onWishEdit: changed => { dirty = changed },
  })
  function App() {
    const offer = entry.offer
    const problem = view.error ?? entry.error?.code
    const busy = !!entry.busy || !!view.busy
    const current = active ? undefined : screen
    const inbox = auth.inboxHint()
    const account = inbox ? `Signed in as ${inbox}` : 'Signed in with verified email'
    const routes = {
      home: () => home(), discover: () => home('discover'), create: () => home('create'),
      letters: () => home('letters'), profile: () => home('profile'),
    }
    return (
      <StationShell routes={routes} current={current} busy={busy || !!entry.retryPending}
        account={<>
          {passenger && <button className="pass-badge" disabled={busy || entry.retryPending} onClick={editPass}
            aria-label={`Passenger pass: ${passenger.name}`}>
            <Portrait pass={passenger}/><bdi>{passenger.name}</bdi>
          </button>}
          <button onClick={() => endSession('logout')}>Sign out</button>
        </>}>
        {editor && <PassengerPass account={loadAccount} saved={passenger} welcome={editor === 'welcome'} close={pass => {
          editor = undefined
          if (pass) passenger = pass
          paint()
        }}/>}
        {leaving && <Confirm acceptAction="negative" title="Leave this draft?" cancelLabel="Keep editing" acceptLabel="Discard draft"
          cancel={() => { leaving = undefined; paint() }} accept={() => {
            const next = leaving
            leaving = undefined
            dirty = false
            void home(next)
          }}>
          <p>{active ? 'Leaving will discard your unsaved wishes and exclusions.' :
            'These terms haven’t been submitted. Leaving will discard your changes.'}</p>
        </Confirm>}
        <ReportReceipt view={view} retry={room.refresh}/>
        {problem && !view.caseId && !entry.retryPending && current !== 'home' && current !== 'invitation' &&
          !(active && (!view.room || roomHandlesError(view))) && (
          <p role="alert">{current === 'profile' ? 'We couldn’t confirm the deletion request. Sign in again to check your access.' :
            current === 'letters' ? 'We couldn’t check your letters. Refresh the list to check access.' :
            problem === 'INVALID' ? 'Check your entry and try again.' :
            'Action unavailable. Review the current details before retrying.'}</p>
        )}
        {entry.retryPending && <RetryRequest entry={entry} retry={async () => {
          const replay = await desk.retry()
          if (active) {
            link = replay ?? ''
            await room.refresh()
          } else await follow()
        }}/>}
        <fieldset disabled={(busy && !privateLetter(view)) || entry.retryPending}>
          {busy && current !== 'home' && !privateLetter(view) && <p className="rail-loading" role="status"><SleighSpinner/>Updating…</p>}
          {active ? (
            view.room ? (
              <Room />
            ) : view.withdrawn || view.exitUnconfirmed ? (
              <Withdrawal />
            ) : !busy && view.error === 'RETRY' && !view.caseId ? (
              <div className="booking-retry">
                <h1>We couldn’t verify the update</h1>
                <p role="alert">Check the room before trying again.</p>
                <button data-action="primary" onClick={room.refresh}>Refresh room</button>
              </div>
            ) : !busy && !view.caseId ? (
              <p role="alert">
                {view.verification === 'mismatch'
                  ? 'Receipt mismatch. Stop shopping.'
                  : 'Room unavailable. Return Home to refresh.'}
              </p>
            ) : null
          ) : screen === 'profile' ? (
            <Profile identity={account} room={room} recentLogin={auth.recentLogin} switchAccount={() => endSession('switch')}>
              {profile ? <ProfilePass pass={passenger} edit={editPass}/> :
                <p role="alert">Your pass couldn’t load. Sign in again to retry.</p>}
            </Profile>
          ) : screen === 'letters' ? (
            <Letters entry={entry} select={select} />
          ) : screen === 'discover' ? (
            club && postcards ? <>
              <button className="club-switch" onClick={() => home('discover')}>Private exchange themes</button>
              {!editor && <Directory role={club} send={sendPostcard}/>}
            </> : <Discover draft={theme => home('create', theme)}
              joinClub={club ? () => { replace('/'); postcards = true; paint() } : undefined}/>

          ) : screen === 'create' ? (
            <Create key={template?.id} devnet={!!publisher} desk={desk} follow={follow} template={template} dirty={() => { dirty = true }}/>
          ) : screen === 'invitation' ? (
            offer ? <Invitation key={offer.revision} offer={offer} desk={desk} account={account} follow={follow}
              decline={() => home()}/> : entry.error ?
              <InvitationProblem error={entry.error} desk={desk} back={() => home()}/> : null
          ) : (
            <Departures entry={entry} select={select} resume={desk.resume} create={routes.create}>
              <details>
                <summary>Join by invitation</summary>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const raw = String(new FormData(e.currentTarget).get('invite'))
                    e.currentTarget.reset()
                    screen = 'invitation'
                    if (desk.captureInvite(new URL(raw, location.origin), () => replace('/')))
                      await desk.preview()
                  }}
                >
                  <label>
                    Private invitation
                    <input name="invite" type="url" required autoComplete="off" spellCheck={false} />
                  </label>
                  <button data-action="primary">Review invitation</button>
                </form>
              </details>
            </Departures>
          )}
        </fieldset>
      </StationShell>
    )
  }
  await home()
  if (!stopped && profile && !passenger && entry.rooms?.length === 0 && !entry.nextCursor && !entry.error) {
    editor = 'welcome'
    paint()
  }
}
function start() {
  boot().catch(() => root.render(<TicketOffice message="Sledge couldn’t open">
    <p role="alert">Return Home and sign in again to check your exchanges.</p>
    <a href="/">Back to Home</a>
  </TicketOffice>))
}
start()
