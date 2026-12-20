import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { createController, View } from '../controller.ts'
import { RailDialog, Timetable } from './Booking.tsx'

type Room = ReturnType<typeof createController>
type Props = { room: Room; view: View }
type Progress = 'ack' | 'reserve' | 'bought' | 'sent'

function WrappedGift() {
  return <svg className="wrapped-gift" aria-hidden="true" viewBox="0 0 112 106">
    <ellipse cx="56" cy="94" rx="50" ry="7" fill="#debd88"/>
    <g transform="rotate(-6 52 59)">
      <path d="M17 42h78v49H17Z" fill="#992f21"/>
      <path d="M17 42h53v49H17Z" fill="#cf4426"/>
      <path d="M17 49h78v9l-78-4Z" fill="#7a241f"/>
      <path d="M12 32h88v17H12Z" fill="#de592f"/>
      <path d="M70 32h30v17H70Z" fill="#b63923"/>
      <path d="M37 32h13v59H37Z" fill="#ffe294"/>
      <path d="M41 32h3v59h-3Z" fill="#ea9b46"/>
      <path d="M41 32Q-4 2 21 9q13 3 23 23Q53 3 69 7q18 5-22 25Z" fill="none" stroke="#db902f" strokeWidth="6"/>
      <path d="M40 31Q15 24 16 10m31 20Q63 20 69 8" fill="none" stroke="#ffd67b" strokeWidth="4"/>
      <path d="M44 31q17-8 31-4l-8-6 7-6q-20 2-30 16Z" fill="#216050"/>
      <circle cx="44" cy="30" r="6" fill="#f4b757"/>
      <path d="m53 38 13 4 11 22-18 8-10-24Z" fill="#fff6d9"/>
      <circle cx="57" cy="45" r="2" fill="#8a4428"/>
      <path d="m61 48 4 6 6-1-5 5 1 6-4-5-7 1 6-4Z" fill="#19594f"/>
      <path d="M22 84h9m23 0h10m14 0h11" stroke="#e9864b" strokeWidth="2.5"/>
    </g>
  </svg>
}

export function Outgoing({ view, act }: { view: View; act: (type: Progress) => void }) {
  const { letter, canOrder } = view
  if (!letter || (letter.verification !== 'serverOnly' && letter.verification !== 'included')) return null
  const can = letter.can
  const handmade = view.room?.giftMode === 'handmade'
  const status = letter.needsAck ? 'Check that this is your current recipient.' :
    letter.progress === 'received' ? 'Your recipient confirmed delivery.' :
    letter.progress === 'sent' ? 'Gift sent' :
    letter.progress === 'bought' ? 'Gift bought' :
    handmade && can.includes('sent') ? 'Reserved. You can make and send your gift now.' :
    canOrder ? 'Reserved. You can order this gift now.' : 'Wait for a confirmed reservation before ordering.'
  return <div className="parcel-dispatch">
    <WrappedGift/>
    <h2>Your gift to send</h2>
    <p role="status">{status}</p>
    {can.includes('reserve') && <p>Reserving protects this match if the draw changes. It doesn’t place an order.</p>}
    {letter.progress === 'bought' && <p>Mark it sent once you’ve handed it over or sent it on its way.</p>}
    {letter.progress === 'sent' && <p>Your recipient can now confirm arrival.</p>}
    <div className="row">
      {can.includes('ack') && <button data-action="primary" className="wax" onClick={() => act('ack')}>Confirm recipient</button>}
      {can.includes('reserve') && <button data-action="primary" className="wax" onClick={() => act('reserve')}>Reserve gift</button>}
      {can.includes('sent') && <button data-action="primary" className="wax" onClick={() => act('sent')}>Mark sent</button>}
      {can.includes('bought') && <button data-action={handmade ? 'secondary' : 'primary'} className={handmade ? undefined : 'wax'} onClick={() => act('bought')}>Mark bought</button>}
    </div>
  </div>
}

export function Incoming({ view, room, host }: Props & { host: boolean }) {
  const r = view.room!
  const incoming = r.role === 'participant' && r.incoming
  const [confirming, ask] = useState(false)
  const delivery = useRef<HTMLDivElement>(null)
  const canReceive = incoming && r.can.some(action => action === 'received')
  useLayoutEffect(() => {
    if (document.activeElement === document.body && document.hasFocus() && (view.delivery || canReceive))
      delivery.current?.querySelector<HTMLElement>('button, [role=status]')?.focus()
  }, [canReceive, view.delivery])
  return <>
    <div className="letter-parcel">
      <div className="sorting-office" aria-hidden="true"/>
      {r.role === 'participant' && <div ref={delivery}>
        <h2>Your incoming gift</h2>
        {view.delivery === 'confirmed' ? <>
          <p role="status" tabIndex={-1}>Delivery confirmed</p>
          <p>The room stays open until everyone confirms or the host closes it.</p>
        </> : canReceive ? <>
          <p>Your Santa marked your gift as sent. Confirm only when it reaches you.</p>
          <button data-action="primary" disabled={!!view.busy} onClick={() => {
            if (view.letter) flushSync(room.hide)
            ask(true)
          }}>Confirm delivery</button>
        </> : host ? <>
          {view.delivery === 'none' && <p role="status" tabIndex={-1}>No delivery to confirm yet.</p>}
          <button data-action="secondary" disabled={!!view.busy} onClick={() => room.act({ type: 'checkIncoming', revision: r.revision })}>
            Check delivery
          </button>
        </> : <p>When there’s a delivery to confirm, it’ll appear here.</p>}
      </div>}
    </div>
    {confirming && canReceive && incoming && <RailDialog sensitive title="Has your gift arrived?" cancel={() => ask(false)}>
      <p>Confirm the gift you received. Your own gift to send is a separate step.</p>
      <div className="row">
        <button data-action="secondary" onClick={() => ask(false)}>Not yet</button>
        <button data-action="primary" className="wax" onClick={() => {
          ask(false)
          void room.act({ type: 'received', revision: r.revision, ...incoming })
        }}>Yes, it’s here</button>
      </div>
    </RailDialog>}
  </>
}

export function CloseExchange({ room, view }: Props) {
  const [open, show] = useState(false)
  if (!view.canClose) return null
  const revision = view.room!.revision
  return <>
    <button data-action="negative" onClick={() => {
      if (view.letter) flushSync(room.hide)
      show(true)
    }}>Close exchange</button>
    {open && <RailDialog sensitive title="Close this exchange early?" cancel={() => show(false)}>
      <p>This ends the exchange for everyone. Letters will close and no one can record another delivery.</p>
      <p>Existing reservations stay protected. Closing won’t cancel an order.</p>
      <form onSubmit={e => {
        e.preventDefault()
        if (!new FormData(e.currentTarget).has('incomplete')) return
        show(false)
        void room.act({ type: 'close', revision, confirmIncomplete: true })
      }}>
        <label className="delete-consent">
          <input type="checkbox" name="incomplete" required/> I understand this closes the room with deliveries unconfirmed.
        </label>
        <div className="row">
          <button data-action="secondary" type="button" onClick={() => show(false)}>Keep open</button>
          <button data-action="negative" className="wax">Close as incomplete</button>
        </div>
      </form>
    </RailDialog>}
  </>
}

export function Closure({ view, home, children }: { view: View; home: () => void; children: ReactNode }) {
  const r = view.room!
  const complete = r.closeReason === 'complete'
  const early = r.closeReason === 'incomplete'
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (!view.caseId && document.hasFocus()) heading.current?.focus()
  }, [])
  return <div className="booking end-of-line">
    {complete ? <div className="christmas-morning" aria-hidden="true"/> :
      <div className="booking-plate"><div className="sorting-office" aria-hidden="true"/></div>}
    <div className="booking-page">
      <p className="rail-sign">{r.title}</p>
      <h1 tabIndex={-1} ref={heading}>{complete ? 'Exchange complete' : early ? 'Exchange closed early' : 'Exchange closed'}</h1>
      <p>{complete ? 'Everyone has confirmed their gift arrived. Merry Christmas from the Alpine Express!' :
        early && !r.activeVersion ? 'The room closed before the draw. No gifts were assigned.' :
        early ? 'The exchange ended before every delivery was confirmed. Stop shopping. Existing reservations stay protected.' :
          'This exchange has ended. No more gifts can be recorded.'}</p>
      <details><summary>Exchange details</summary><Timetable terms={r}/></details>
      <button data-action="primary" className="wax" onClick={home}>Back to departures</button>
      {children}
    </div>
  </div>
}
