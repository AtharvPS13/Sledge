import { followPointer } from './Scenery.tsx'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { privateLetter, type View, type createController } from '../controller.ts'
import type { EntryView } from '../entry.ts'
import { cost, departure, modes, Timetable } from './Booking.tsx'
import { Incoming, Outgoing } from './Parcel.tsx'
import { closedLabel } from './Station.tsx'

type Room = ReturnType<typeof createController>

function Envelope() {
  return (
    <svg viewBox="0 0 56 40" aria-hidden="true">
      <path fill="#f8e0a8" stroke="#946339" d="M1 2h54v36H1z"/>
      <path fill="#fff9e9" stroke="#946339" d="m1 2 27 23L55 2Z"/>
      <path stroke="#946339" d="m1 38 21-18m33 18L34 20"/>
      <circle cx="28" cy="23" r="7" fill="#a13024"/>
      <path fill="#ffdb86" d="m28 17 1.4 4.6L33 23l-3.6 1.4L28 29l-1.4-4.6L23 23l3.6-1.4Z"/>
    </svg>
  )
}

export function LetterList({ entry, select, resume }: {
  entry: EntryView; select: (id: string) => void; resume: (more?: boolean) => void
}) {
  const letters = entry.rooms?.filter(r => r.role !== 'non-playing-host' && r.activeVersion !== null)
  const list = useRef<HTMLDivElement>(null)
  const previous = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (entry.busy || previous.current === null) return
    const next = list.current?.querySelectorAll('li button')[previous.current]
    previous.current = null
    const target = next ?? list.current?.querySelector('button') ?? list.current
    if (document.activeElement === document.body && target instanceof HTMLElement) target.focus()
  }, [entry])
  return (
    <div className="booking letter-list">
      <div className="booking-plate">
        <div className="rail-sign">Alpine Express <span>№ 024</span></div>
        <div className="sorting-office" {...followPointer} aria-hidden="true">
          <div className="airmail"><Envelope/></div>
        </div>
        <p>{letters?.length ? 'The night post is in. Find a quiet spot to open it.' :
          'A letter for your eyes only. Open it away from curious friends.'}</p>
      </div>
      <div className="booking-page" ref={list} tabIndex={-1}>
        <h1>Letters</h1>
        {entry.error ? <button data-action="primary" onClick={() => resume()}>Refresh letters</button> :
          !entry.busy && !letters?.length && entry.nextCursor ? <p>No draws on this page. Check your other rooms.</p> :
          !entry.busy && letters?.length === 0 ? <>
            <h2>No private letters yet.</h2>
            <p>Your envelope will appear here when your host draws names.</p>
          </> : !entry.busy && <p>Choose a room to check the latest draw. Your letter stays sealed until you open it.</p>}
        {!!letters?.length && <ul aria-label="Private letters">
          {letters.map(({id, title, phase, activeVersion, closeReason}) =>
            <li key={id}>
              <button onClick={() => select(id)}>
                <span><strong>{title}</strong><small>{phase === 'active' ? `Draw ${activeVersion}` :
                  phase === 'closed' ? closedLabel(closeReason) : phase === 'expired' ? 'Expired' : 'Shopping paused'}</small></span>
                <Envelope/>
              </button>
            </li>)}
        </ul>}
        {entry.nextCursor && <button data-action="secondary" onClick={() => {
          previous.current = letters?.length ?? 0
          resume(true)
        }}>More rooms</button>}
      </div>
    </div>
  )
}

function Ticket({ view, room }: { view: View; room: Room }) {
  const { letter, busy, verification } = view
  const current = view.room!
  const revision = current.revision
  const heading = useRef<HTMLHeadingElement>(null)
  const control = useRef<HTMLButtonElement>(null)
  const ticket = useRef<HTMLDivElement>(null)
  const updating = useRef(false)
  const revealed = privateLetter(view)
  useLayoutEffect(() => {
    if (!revealed) return
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return
      flushSync(room.hide)
      control.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [room, revealed])
  useLayoutEffect(() => {
    if (letter && ticket.current?.classList.contains('first-read')) heading.current?.focus({ preventScroll: true })
    if (updating.current && !busy) {
      updating.current = false
      if (document.activeElement === document.body && document.hasFocus()) {
        const next = ticket.current?.parentElement?.querySelector<HTMLButtonElement>('.parcel-dispatch button') ?? control.current
        next?.focus()
      }
    }
  }, [letter, busy])
  const mayOpen = current.role === 'participant' && current.can.includes('open')
  if (verification === 'mismatch') return <p role="alert">Receipt mismatch. Stop shopping.</p>
  if (!mayOpen) return <p role="status">Your letter is unavailable. Refresh to check your seat.</p>
  const checking = busy === 'check'
  const act = (type: 'ack' | 'reserve' | 'bought' | 'sent' | 'check') => {
    updating.current = true
    ticket.current?.classList.remove('first-read')
    if (letter) void room.act({ type, revision, version: letter.version, assignmentId: letter.assignmentId })
  }
  return (
    <>
      {verification === 'historical' && <p role="alert">This receipt belongs to an earlier draw. Stop shopping and check your current letter.</p>}
      {view.failedAction === 'reserve' && <p role="alert">We couldn’t confirm your reservation. Reopen the letter to check before spending.</p>}
      {(view.failedAction === 'sent' || view.failedAction === 'bought' || view.failedAction === 'ack') &&
        <p role="alert">We couldn’t confirm your update. Reopen your letter to check the latest gift status.</p>}
      <div className="gift-ticket" data-open={!!letter} ref={ticket}>
        <div className="ticket-paper">
          {letter && <div className="ticket-message" tabIndex={0} role="region" aria-label="Private letter">
            <h2 tabIndex={-1} ref={heading}>Your private recipient</h2>
            <bdi data-recipient="" translate="no">{letter.recipient.display}</bdi>
            {letter.recipient.wish.length ? letter.recipient.wish.map((wish, i) =>
              <p key={i} dir="auto">{wish}</p>) : <p>They’ve left the choice to you.</p>}
          </div>}
          <div className="ticket-cover" aria-hidden={!!letter}>
            <svg viewBox="0 0 110 46" aria-hidden="true">
              <path fill="currentColor" d="M55 1Q57 20 71 23Q57 25 55 45Q53 25 39 23Q53 20 55 1M1 15h37l5 4H7zm13 9h18l7 4H19zm95-9H72l-5 4h36zM96 24H78l-7 4h20z"/>
            </svg>
            <strong>Your draw is ready.</strong>
            <span>Open your letter somewhere private.</span>
          </div>
        </div>
        <div className="ticket-stub" aria-hidden="true"><i/>24</div>
      </div>
      <div className="ticket-controls">
        <button data-action={revealed ? undefined : 'primary'} ref={control} data-conceal={revealed ? '' : undefined} className="wax" disabled={!!busy && !revealed}
          onClick={() => {
            if (revealed) {
              flushSync(room.hide)
              control.current?.focus({ preventScroll: true })
            } else {
              ticket.current?.classList.add('first-read')
              void room.act({ type: 'open', revision })
            }
          }}>{revealed ? 'Hide letter' : 'Open my letter'}</button>
        {busy && revealed && <span role="status">{checking ? 'Checking your receipt…' :
          busy === 'open' ? 'Checking your seat and draw…' : 'Updating your gift…'}</span>}
        {letter?.can.includes('check') && <button data-action="secondary" onClick={() => act('check')}>Check receipt</button>}
      </div>
      {letter && <>
        {letter.verification !== 'serverOnly' && <p className="receipt-note" role="status">
          {letter.verification === 'included' ? 'Inclusion confirmed for this assignment. This check covers your letter only.' :
            letter.verification === 'checking' ? 'Check the receipt before confirming your recipient.' :
            view.checkTimedOut ? 'The receipt check timed out. Keep shopping paused and try again.' :
            'Receipt unavailable. Keep shopping paused and try again.'}
        </p>}
        <Outgoing view={view} act={act}/>
      </>}
    </>
  )
}

export function LetterRoom({ room, view, host, children }: {
  room: Room; view: View; host: boolean; children: ReactNode
}) {
  const r = view.room!
  const organiser = r.role === 'non-playing-host'
  return (
    <div className="booking letter-room">
      <div className="letter-page">
        <div className="rail-sign"><span>Alpine Express</span><span>Draw {r.activeVersion}</span></div>
        <h1>{r.title}</h1>
        <p>{cost.format(r.budgetINR)} including shipping · {modes[r.giftMode]}</p>
        <p>Send by <time dateTime={r.sendBy}>{departure.format(new Date(r.sendBy))} IST</time></p>
        {view.failedAction === 'close' && <p role="alert">This exchange is still open. Review the latest details before closing it.</p>}
        {view.failedAction === 'received' && <p role="alert">We couldn’t verify the delivery update. Check your incoming gift before confirming again.</p>}
        {r.self.notice && r.self.notice.version === r.activeVersion &&
          (r.self.notice.type === 'CHECK_AGAIN' || r.self.notice.type === 'UNCHANGED') &&
          <div className="repair-notice" role="status">
            <strong>{r.self.notice.type === 'CHECK_AGAIN' ? 'Your recipient changed' : 'Your recipient stayed the same'}</strong>
            <p>{r.self.notice.type === 'CHECK_AGAIN' ? 'Set aside the old letter.' : 'Any existing reservation stays protected.'}
              {' '}Review and confirm this draw before shopping or sending a gift.</p>
          </div>}
        {organiser ? <p className="no-letter">Draw complete. Only players can open letters.</p> :
          <Ticket view={view} room={room}/>}
        <p className="letter-mode">{r.mode === 'server-only' ?
          'Server-only draw · no blockchain receipt' : 'Devnet draw · check your letter before ordering'}</p>
        <fieldset className="letter-tools" disabled={!!view.busy}>
          <details>
            <summary>Schedule and draw details</summary>
            <Timetable terms={r}/>
            <p>{r.summary.active} players · {organiser ? 'Organiser' : host ? 'Host and player' : 'Player'}</p>
          </details>
          <button data-action="secondary" onClick={room.refresh}>Refresh</button>
        </fieldset>
      </div>
      <Incoming room={room} view={view} host={host}/>
      <fieldset className="letter-safety" disabled={!!view.busy}>{children}</fieldset>
    </div>
  )
}
