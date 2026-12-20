import './actions.mjs'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { EntryView } from '../entry.ts'
import { SleighSpinner, StationScene } from './Scenery.tsx'

const destinations = { home: 'Home', discover: 'Discover', create: 'Create', letters: 'Letters', profile: 'Profile' }
export type Destination = keyof typeof destinations
type Action = string | (() => void)

export function Wordmark() {
  return (
    <span className="wordmark" translate="no">
      <svg viewBox="0 0 88 62" aria-hidden="true" fill="currentColor">
        <path className="north-star" d="M44 0Q46 16 59 18Q46 20 44 34Q42 20 29 18Q42 16 44 0"/>
        <path d="M5 20Q23 26 38 35Q53 43 72 20Q68 39 56 44H28L16 28H9ZM2 30h10l4 5H7zm7 9h10l4 5h-9z"/>
        <path fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" d="M15 53h45c30 0 28-26 17-20q-4 3-1 6M32 44v8m21-8v8"/>
      </svg>
      Sledge
    </span>
  )
}

function Route({ action, current, children, disabled, primary }: {
  primary?: boolean
  action: Action
  current?: boolean
  children: ReactNode
  disabled?: boolean
}) {
  const page = current ? 'page' : undefined
  const role = primary ? 'primary' : undefined
  return typeof action === 'string'
    ? <a href={disabled ? undefined : action} aria-disabled={disabled} aria-current={page} data-action={role}>{children}</a>
    : <button type="button" onClick={action} disabled={disabled} aria-current={page} data-action={role}>{children}</button>
}

export function StationShell({ routes, current, account, busy, children }: {
  routes: Partial<Record<Destination, Action>>
  current?: string
  account: ReactNode
  busy: boolean
  children: ReactNode
}) {
  const previous = useRef(current)
  const [snow, setSnow] = useState(true)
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
      {current === 'home' && <StationScene effects={snow} toggle={() => setSnow(on => !on)}/>}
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
            <button data-action="primary" type="button" onClick={() => resume()}>Retry</button>
          </>
        ) : busy ? (
          <p role="status" className="rail-loading"><SleighSpinner/>{busy === 'resume' ? 'Loading exchanges…' :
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
            <p>{create ? 'Start a Secret Santa or join with your host’s link.' :
              'Open your private invitation to join an exchange.'}</p>
          </>
        ) : null}
        {entry.nextCursor && <button data-action="secondary" type="button" onClick={more}>More rooms</button>}
      </div>
      <div className="rail-actions">
        {create && <Route primary action={create} disabled={!!busy}>Create exchange</Route>}
        {children}
      </div>
    </div>
  )
}
