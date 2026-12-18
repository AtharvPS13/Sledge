import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { createBrowserAuth } from '../../../services/api/auth/browser.ts'
import { createEntryController, type EntryView } from '../entry.ts'
import { createController, type View } from '../controller.ts'
import { privateScreens } from './private.tsx'

const root = createRoot(document.getElementById('app')!)
const replace = (path: string) => history.replaceState(null, '', path)

async function boot() {
  const callback = location.pathname === '/callback' ? new URL(location.href) : undefined
  const invited = location.pathname.startsWith('/rooms/')
  replace('/')
  const response = await fetch('/settings.json', {
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
  })
  if (!response.ok || location.protocol !== 'https:') throw Error()
  const { apiOrigin, userPoolId, clientId, hostedOrigin } = await response.json()
  if (
    typeof apiOrigin !== 'string' ||
    !apiOrigin.startsWith('https://') ||
    new URL(apiOrigin).origin !== apiOrigin
  )
    throw Error()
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
  )
  function login(message: string) {
    root.render(
      <>
        <h1>Sledge</h1>
        <p role="status">{message}</p>
        <button onClick={async () => location.assign(await auth.start(true))}>Sign in</button>
        <p>Use your verified email. For a private invitation, paste the original link after signing in.</p>
      </>,
    )
  }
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
    render: (next) => {
      entry = next
      paint()
    },
  })
  const room = createController({
    origin: apiOrigin,
    accessToken: auth.accessToken,
    render: (next) => {
      view = next
      paint()
    },
  })
  function clearInvite() {
    link = ''
  }
  function stop() {
    stopped = true
    clearInvite()
    room.dispose()
    desk.dispose()
  }
  async function signOut() {
    stop()
    root.render(<p>Signing out…</p>)
    const { url, revoked } = await auth.signOut()
    if (!revoked) window.alert('Token revocation failed. The local session has been cleared.')
    location.replace(url)
  }
  function expire() {
    if (!stopped) {
      stop()
      login('Session expired. Sign in again.')
    }
  }
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
  window.addEventListener('blur', () => {
    if (active && (view.letter || view.busy === 'open')) room.hide()
  })
  document.addEventListener('visibilitychange', () => {
    if (!auth.accessToken()) expire()
    else if (document.hidden && active) room.suspend()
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
    root.render(<App />)
  }
  let screen: 'home' | 'letters' | 'profile' | 'create' = 'home'
  async function home(next: typeof screen = 'home') {
    screen = next
    clearInvite()
    active = false
    room.suspend()
    desk.reset()
    if (next === 'home' || next === 'letters') await desk.resume()
  }
  async function follow() {
    const r = entry.room
    if (!r) return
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
    const [note, message] = useState('')
    const r = view.room!
    if (r.role === 'participant') return null
    return (
      <section>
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
            <input type="email" name="email" required autoComplete="off" />
          </label>
          <button>Create invitation</button>
        </form>
        {link && (
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                message('Copied. Share only with the invited person.')
              } catch {
                message('Clipboard unavailable. Allow copying and try again.')
              }
            }}
          >
            Copy invitation
          </button>
        )}
        <p role="status">{note}</p>
        {r.unusedInvites?.map((inv, i) => (
          <button
            key={inv.id}
            onClick={async () => {
              clearInvite()
              await desk.select(r.id)
              await desk.revokeInvite(inv.id)
              await room.refresh()
            }}
          >
            Revoke invitation {i + 1} · expires {new Date(inv.expiresAt).toLocaleString()}
          </button>
        ))}
      </section>
    )
  }
  const { Create, Room, Profile, Letters, Withdrawal } = privateScreens({
    desk,
    room,
    read: () => view,
    isHost: () => host,
    Invitations,
    follow,
    clearInvite,
  })
  function App() {
    if (view.cleanupPending)
      return (
        <>
          <h1>Account disabled. Cleanup pending.</h1>
          <button onClick={signOut}>Sign out</button>
        </>
      )
    const offer = entry.offer
    const problem = view.error ?? entry.error?.code
    const busy = !!entry.busy || !!view.busy
    return (
      <>
        <nav>
          <strong>Sledge</strong>
          <button onClick={() => home()} disabled={busy}>
            My rooms
          </button>
          <button disabled={busy} onClick={() => home('letters')}>
            Letters
          </button>
          <button disabled={busy} onClick={() => home('create')}>
            Create
          </button>
          <button disabled={busy} onClick={() => home('profile')}>
            Profile
          </button>
          <button onClick={signOut}>Sign out</button>
        </nav>
        {view.caseId && <p role="status">Report received · {view.caseId}</p>}
        {problem && (
          <p role="alert">Action unavailable ({problem}). Review the current details before retrying.</p>
        )}
        {entry.retryPending && (
          <button
            onClick={async () => {
              const replay = await desk.retry()
              if (active) {
                link = replay ?? ''
                await room.refresh()
              } else await follow()
            }}
          >
            Retry
          </button>
        )}
        <fieldset disabled={busy || entry.retryPending}>
          {busy && <p role="status">Updating…</p>}
          {active ? (
            view.room ? (
              <Room />
            ) : view.withdrawn ? (
              <>
                <h1>You left the room</h1>
                <Withdrawal />
              </>
            ) : !busy ? (
              <p role="alert">
                {view.verification === 'mismatch'
                  ? 'Receipt mismatch. Stop shopping.'
                  : 'Room unavailable. Return to My rooms to refresh.'}
              </p>
            ) : null
          ) : screen === 'profile' ? (
            <Profile identity="Signed in with verified email" />
          ) : screen === 'letters' ? (
            <Letters entry={entry} select={select} />
          ) : screen === 'create' ? (
            <Create />
          ) : offer ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const data = new FormData(e.currentTarget)
                await desk.accept(String(data.get('alias')), data.has('agree'))
                await follow()
              }}
            >
              <h1>{offer.title}</h1>
              <p>
                ₹{offer.budgetINR} including shipping · {offer.giftMode} · {offer.mode}
              </p>
              <p>
                Join by {new Date(offer.joinBy).toLocaleString()}. Send by{' '}
                {new Date(offer.sendBy).toLocaleString()}. Open gifts{' '}
                {new Date(offer.openAt).toLocaleString()}.
              </p>
              <label>
                Display name
                <input name="alias" maxLength={32} required />
              </label>
              <label>
                <input type="checkbox" required name="agree" /> I accept these terms.
              </label>
              <button>Join room</button>
              <button type="button" onClick={() => home()}>
                Decline invitation
              </button>
            </form>
          ) : (
            <>
              <h1>My exchanges</h1>
              {entry.rooms?.length === 0 && <p>No rooms yet. Join with an invitation or create one below.</p>}
              {entry.rooms?.map((r) => (
                <button key={r.id} onClick={() => select(r.id)}>
                  {r.title} · {r.phase}
                </button>
              ))}
              {entry.nextCursor && <button onClick={() => desk.resume(true)}>More rooms</button>}
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  const raw = String(new FormData(e.currentTarget).get('invite'))
                  e.currentTarget.reset()
                  if (desk.captureInvite(new URL(raw, location.origin), () => replace('/')))
                    await desk.preview()
                }}
              >
                <label>
                  Private invitation
                  <input name="invite" type="url" required autoComplete="off" />
                </label>
                <button>Review invitation</button>
              </form>
              <Create />
            </>
          )}
        </fieldset>
      </>
    )
  }
  await home()
}
boot().catch(() => root.render(<p role="alert">Sledge could not start. Check the site configuration.</p>))
