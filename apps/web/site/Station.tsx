import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { EntryView } from '../entry.ts'

const destinations = { home: 'Home', discover: 'Discover', create: 'Create', letters: 'Letters', profile: 'Profile' }
export type Destination = keyof typeof destinations
type Action = string | (() => void)

export function Wordmark() {
  return (
    <span className="wordmark" translate="no">
      <svg viewBox="0 0 104 52" aria-hidden="true">
        <path fill="currentColor" d="M52 1Q54 22 69 25Q54 28 52 49Q50 28 35 25Q50 22 52 1M2 10H42L38 15H8ZM12 20H33L29 25H18ZM22 30H36L42 35H28ZM102 10H62L66 15H96ZM92 20H71L75 25H86ZM82 30H68L62 35H76Z"/>
      </svg>
      Sledge
    </span>
  )
}

function Route({ action, current, children, disabled }: {
  action: Action
  current?: boolean
  children: ReactNode
  disabled?: boolean
}) {
  const page = current ? 'page' : undefined
  return typeof action === 'string'
    ? <a href={disabled ? undefined : action} aria-disabled={disabled} aria-current={page}>{children}</a>
    : <button type="button" onClick={action} disabled={disabled} aria-current={page}>{children}</button>
}

export function StationShell({ routes, current, account, busy, children }: {
  routes: Partial<Record<Destination, Action>>
  current?: string
  account: ReactNode
  busy: boolean
  children: ReactNode
}) {
  const previous = useRef(current)
  useLayoutEffect(() => {
    if (previous.current !== current) {
      previous.current = current
      document.getElementById('content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [current])
  return (
    <div className={current === 'home' ? 'rail at-station' : 'rail'}>
      <a className="rail-skip" href="#content" onClick={e => {
        // A hash change would reload the local app and interrupt the exchange.
        e.preventDefault()
        document.getElementById('content')?.focus()
      }}>Skip to main content</a>
      <header className="rail-header">
        <Wordmark />
        <nav aria-label="Main">
          {(Object.keys(destinations) as Destination[]).map(key => routes[key] &&
            <Route key={key} action={routes[key]} current={key === current} disabled={busy}>
              {destinations[key]}
            </Route>)}
        </nav>
        <div className="rail-account">{account}</div>
      </header>
      <main id="content" tabIndex={-1}>{children}</main>
    </div>
  )
}

const phases = {
  open: 'Invitations open', confirming: 'Confirming guests', pending: 'Drawing names',
  active: 'Draw ready', repairing: 'Draw under review', hold: 'On hold', closed: 'Closed', expired: 'Expired',
}
export function closedLabel(outcome?: 'complete' | 'incomplete') {
  return outcome === 'complete' ? 'Complete' : outcome === 'incomplete' ? 'Closed early' : phases.closed
}
const date = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export function Departures({ entry, select, resume, create, children }: {
  entry: EntryView
  select: (id: string) => void
  resume: (more?: boolean) => void
  create?: Action
  children?: ReactNode
}) {
  const { rooms, error, busy } = entry
  const list = useRef<HTMLDivElement>(null)
  const nextRow = useRef<number | null>(null)
  function more() {
    // The controller clears private rows during a read. Preserve only geometry and keyboard position.
    nextRow.current = rooms?.length ?? 0
    const node = list.current!
    node.style.minHeight = `${node.offsetHeight}px`
    resume(true)
  }
  useLayoutEffect(() => {
    if (busy || nextRow.current === null) return
    const node = list.current!
    node.style.minHeight = ''
    const target = node.querySelectorAll('li button')[nextRow.current] ?? node.querySelector('button')
    if (document.activeElement === document.body && target instanceof HTMLElement) target.focus()
    nextRow.current = null
  }, [busy, rooms, error])
  return (
    <div className="departures">
      <div className="rail-sign">Alpine Express <span aria-hidden="true">№ 024</span></div>
      <h1>Departures</h1>
      <div className="rail-list" ref={list}>
        {error ? (
          <>
            <p role="alert">
              {error.code === 'INVALID' ? 'Check the original invitation link and try again.'
                : error.action === 'retry' ? 'We couldn’t load your exchanges. Try again.'
                : 'This exchange is unavailable. Refresh your list to check access.'}
            </p>
            <button type="button" onClick={() => resume()}>Retry</button>
          </>
        ) : busy ? (
          <p role="status">{busy === 'resume' ? 'Loading exchanges…' :
            busy === 'preview' ? 'Checking invitation…' : 'Checking access…'}</p>
        ) : rooms?.length ? (
          <ul aria-label="My exchanges">
            {rooms.map(({ id, title, role, phase, openAt, closeReason }) => (
              <li key={id}>
                <button type="button" onClick={() => select(id)}>
                  <span>
                    <strong>{title}</strong>
                    <small>{role === 'participant' ? 'Guest' : 'Host'} · {phase === 'closed' ? closedLabel(closeReason) : phases[phase]}
                      {phase === 'active' && <> · <span>Gift day <time dateTime={openAt}>{date.format(new Date(openAt))}</time></span></>}
                    </small>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              </li>
            ))}
          </ul>
        ) : rooms && !entry.nextCursor ? (
          <>
            <h2>No exchanges yet</h2>
            <p>{create ? 'Start a Secret Santa exchange or use a private invitation.' :
              'Open your private invitation to join an exchange.'}</p>
          </>
        ) : null}
        {entry.nextCursor && <button type="button" onClick={more}>More rooms</button>}
      </div>
      <div className="rail-actions">
        {create && <Route action={create} disabled={!!busy}>Create exchange</Route>}
        {children}
      </div>
    </div>
  )
}
