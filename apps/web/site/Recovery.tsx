import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { View, createController } from '../controller.ts'
import { PurchaseQuestion } from './Account.tsx'
import { RailDialog, Timetable, cost, modes } from './Booking.tsx'

type Room = ReturnType<typeof createController>

export function LeaveRoom({ room, view, host, clearInvite }: {
  room: Room; view: View; host: boolean; clearInvite: () => void
}) {
  const [open, show] = useState(false)
  const r = view.room!
  if (r.phase === 'closed' || r.phase === 'expired' || !r.can.some(action => action === 'leave')) return null
  const beforeDraw = r.phase === 'open' || r.phase === 'confirming'
  return <>
    <button data-action="negative" type="button" onClick={() => {
      clearInvite()
      if (view.letter || r.phase === 'open') flushSync(room.hide)
      show(true)
    }}>Leave room</button>
    {open && <RailDialog title="Leave this room?" sensitive cancel={() => show(false)}>
      <p><strong dir="auto">{r.title}</strong></p>
      <p>{beforeDraw ? host ? 'Leaving as host closes this room for everyone and cancels all invitations.' :
        'You’ll lose your seat and any unsaved wishes. Everyone remaining must review the new guest list.' :
        r.role === 'non-playing-host' ? 'You’ll lose access and the exchange will have no host.' :
        'You’ll lose access to your letter and deliveries. Shopping may pause for everyone while the draw is checked.'}</p>
      {!beforeDraw && host && r.role !== 'non-playing-host' && <p>The remaining players will have no host.</p>}
      {!beforeDraw && <p>Existing reservations stay protected. Leaving won’t cancel an order.</p>}
      <p>Your account and other exchanges will stay available.</p>
      <form autoComplete="off" onSubmit={event => {
        event.preventDefault()
        const answer = new FormData(event.currentTarget).get('ordered')
        if (answer !== 'yes' && answer !== 'no') return
        show(false)
        void room.act({ type: 'leave', revision: r.revision, confirm: true, untrackedPurchase: answer === 'yes' })
      }}>
        <PurchaseQuestion/>
        <div className="row">
          <button data-action="secondary" type="button" onClick={() => show(false)}>Stay</button>
          <button data-action="negative" className="wax">Confirm withdrawal</button>
        </div>
      </form>
    </RailDialog>}
  </>
}

function Signal({ title, heading, children }: { title?: string; heading: string; children: ReactNode }) {
  const focus = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (document.hasFocus() && document.activeElement === document.body) focus.current?.focus()
  }, [heading])
  return <div className="booking signal-box">
    <div className="booking-plate"><div className="rail-signal" aria-hidden="true"/></div>
    <div className="booking-page">
      {title && <p className="rail-sign" dir="auto">{title}</p>}
      <h1 tabIndex={-1} ref={focus}>{heading}</h1>
      {children}
    </div>
  </div>
}

export function ExitReceipt({ view, home }: { view: View; home: () => void }) {
  return <Signal heading={view.exitUnconfirmed ? 'We couldn’t confirm your withdrawal' : 'You left the room'}>
    {view.exitUnconfirmed
      ? <p role="alert">Stop shopping. Check your exchanges on Home before trying to leave again.</p>
      : <p role="status">{view.withdrawn === 'pending' ? 'The remaining draw is under review. Stop shopping.' :
        view.withdrawn === 'hold' ? 'Shopping is paused for the group.' : 'Your room access has ended.'}</p>}
    <p>You’re still signed in. Any orders you placed outside Sledge are yours to manage.</p>
    <button data-action="primary" className="wax" onClick={home}>Back to departures</button>
  </Signal>
}

export function Recovery({ room, view, children, home }: {
  room: Room; view: View; children: ReactNode; home: () => void
}) {
  const r = view.room!
  const held = r.phase === 'hold'
  const expired = r.phase === 'expired'
  const waiting = r.phase === 'pending' && !r.activeVersion
  return <Signal title={r.title} heading={held ? 'Shopping paused' : expired ? 'Room expired' :
    waiting ? 'Waiting for the draw' : 'Checking the draw'}>
    {held ? <>
      <p role="status">A safe replacement draw isn’t available. Letters and delivery updates are paused.</p>
      <p><strong>Keep existing reservations. Don’t buy, send or order another gift.</strong></p>
      <p>{view.canClose ? 'You can close the exchange early if it can’t continue.' :
        'Check any orders privately with the seller.'}</p>
    </> : expired ? <p>This room is no longer available. Stop shopping and check any existing orders privately.</p> :
      <>
        <p role="status">Please wait before buying or sending a gift.</p>
        <p>{waiting ? 'Letters stay sealed until the draw is confirmed.' :
          'Set aside any previous letter. Existing reservations stay protected.'} This page checks for updates automatically.</p>
      </>}
    {!expired && <>
      <details>
        <summary>Schedule and draw details</summary>
        <p>{cost.format(r.budgetINR)} including shipping · {modes[r.giftMode]}</p>
        <Timetable terms={r}/>
        <p>{r.mode === 'server-only' ? 'Server-only draw · no blockchain receipt' :
          'Devnet draw · check your receipt before buying'}</p>
      </details>
      <button data-action="primary" className="wax" onClick={room.refresh}>Refresh</button>
    </>}
    <button data-action="secondary" onClick={home}>Back to departures</button>
    {children}
  </Signal>
}
