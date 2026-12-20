import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { wishIdea, type RoomVM } from '../../../packages/contracts/index.ts'
import type { createController, View } from '../controller.ts'
import { Confirm, cost, departure, modes, Timetable } from './Booking.tsx'

type Controls = { room: ReturnType<typeof createController>; read: () => View; host: boolean }

function WishDesk({ room, read, host, change, guard }: Controls & {
  change: (dirty: boolean) => void; guard: (action: () => void) => void
}) {
  const r = read().room!
  const [editing, edit] = useState(host || !r.self.ready)
  const [saved, review] = useState(false)
  const [invalid, mark] = useState<number>()
  const heading = useRef<HTMLHeadingElement>(null)
  const ready = r.self.ready && !editing
  const reviewing = saved && !r.self.ready
  useLayoutEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus()
  }, [ready, reviewing])
  if (r.role !== 'participant') return null
  const back = () => room.enter(r.id, 'host')
  const { roster, ownDraft } = r
  if (!roster || !ownDraft || roster.length !== r.summary.active - 1) return (
    <p role="alert">We couldn’t check the full guest list. Refresh before confirming.</p>
  )
  if (ready) return <>
    <h2 ref={heading} tabIndex={-1}>You’re ready</h2>
    <p>The host can draw once everyone confirms. A change to the guest list means everyone reviews it again.</p>
    {r.can.includes('saveCard') && <button data-action="secondary" onClick={() => edit(true)}>Edit wishes</button>}
  </>
  if (reviewing) return <>
    <h2 ref={heading} tabIndex={-1}>Wishes saved</h2>
    <p>Check your ideas and the guest list before you confirm.</p>
    <div className="saved-wishes">
      {ownDraft.wish.length ? ownDraft.wish.map((w, i) => <p key={i} dir="auto">{w}</p>) : <p>No gift ideas added</p>}
      <p>{ownDraft.avoidSeatIds.length
        ? `Private exclusions: ${ownDraft.avoidSeatIds.length}` : 'No exclusions'}</p>
    </div>
    <p>Confirming means you’ll take part with this guest list, gift limit and schedule.</p>
    {r.can.includes('ready') && <button data-action="primary" className="wax" onClick={async () => {
      await room.act({ type: 'ready', revision: r.revision, consent: true })
      const next = read()
      if (!next.error && next.room?.id === r.id && next.room.epoch === r.epoch && next.room.self.ready) {
        if (host) await back()
        else edit(false)
      }
    }}>Confirm I’m ready</button>}
    <button data-action="secondary" onClick={() => review(false)}>Edit wishes</button>
  </>
  return (
    <form className="wishes" autoComplete="off" onChange={() => change(true)} onSubmit={async e => {
      e.preventDefault()
      const form = e.currentTarget
      const data = new FormData(form)
      const ideas = data.getAll('wish').map(x => String(x).trim())
      const index = ideas.findIndex(w => w && !wishIdea.safeParse(w).success)
      if (index >= 0) {
        mark(index)
        form.querySelectorAll<HTMLInputElement>('input[name=wish]')[index].focus()
        return
      }
      await room.act({ type: 'saveCard', revision: r.revision,
        draft: { wish: ideas.filter(Boolean), avoidSeatIds: data.getAll('avoid').map(String) } })
      const next = read()
      if (!next.error && next.room?.id === r.id && next.room.epoch === r.epoch &&
          next.room.revision > r.revision && !next.room.self.ready) {
        change(false)
        review(true)
      }
    }}>
      <h2 tabIndex={-1} ref={heading}>Your wish list</h2>
      <p>Only your Secret Santa will see these ideas after the draw. Add up to three, or leave them blank.</p>
      {r.self.ready && <p>Saving changes clears your confirmation. You’ll need to confirm again.</p>}
      {(['Gift wish', 'Second idea', 'Third idea'] as const).map((label, i) =>
        <div key={i}>
          <label>{label}
            <input name="wish" dir="auto" maxLength={100} defaultValue={ownDraft.wish[i]}
              placeholder={i === 0 ? 'A little sketchbook…' : undefined}
              onChange={() => mark(undefined)} aria-invalid={invalid === i}
              aria-describedby={invalid === i ? 'wish-error' : 'wish-help'}/>
          </label>
          {invalid === i && <p id="wish-error" role="alert">Leave out links, contact details and angle brackets.</p>}
        </div>)}
      <p id="wish-help">100 characters per idea. Keep contact details and links out.</p>
      <details>
        <summary>Private exclusions</summary>
        <p>You won’t give to or receive from anyone you select. Other players and the host can’t see your choices.
          Leave everyone unchecked for no exclusions.</p>
        {roster.map(p => <label className="tick" key={p.seat}>
          <input type="checkbox" name="avoid" value={p.seat} defaultChecked={ownDraft.avoidSeatIds.includes(p.seat)}/>
          <bdi>{p.display}</bdi>
        </label>)}
      </details>
      {r.can.includes('saveCard') && <button data-action="primary" className="wax">Save wishes</button>}
      {host ? <button data-action="secondary" type="button" onClick={() => guard(back)}>Back to host view</button>
        : r.self.ready && <button data-action="secondary" type="button" onClick={() => guard(() => edit(false))}>Cancel</button>}
    </form>
  )
}

function HostDesk({ r, room, clearInvite, Invitations, now }: {
  r: Exclude<RoomVM, { role: 'participant' }>
  room: Controls['room']; clearInvite: () => void; Invitations: ComponentType; now: number
}) {
  const [confirming, ask] = useState(false)
  const { active, ready } = r.summary
  const open = r.phase === 'open'
  const canLock = active >= 4 && active === r.readiness?.length && Date.parse(r.sendBy) - now >= 7_200_000
  const canDraw = active >= 4 && active === ready && active === r.readiness?.length && r.readiness.every(p => p.ready)
  const playing = r.role === 'playing-host'
  return open ? <>
    {now < Date.parse(r.joinBy) && r.can.includes('createInvite') ? <Invitations/> :
      <h2>Invitations have closed</h2>}
    <p>{active < 4 ? 'At least 4 players are needed to draw.' :
      !canLock ? 'Leave at least two hours for confirmations before the send deadline.' :
      'Everyone aboard? Lock the list to close invitations and start collecting wishes.'}</p>
    {r.can.includes('freeze') && <button data-action="primary" className="wax" disabled={!canLock} onClick={() => ask(true)}>Lock guest list</button>}
    {confirming && canLock && <Confirm title="Lock the guest list?" cancel={() => ask(false)}
      cancelLabel="Keep inviting" acceptLabel="Close admissions" accept={() => {
        ask(false)
        clearInvite()
        void room.act({ type: 'freeze', revision: r.revision })
      }}>
      <p>Close admissions for {active} players. Unused links will expire. Everyone must confirm this list before you draw.</p>
      <p>Check back in two hours. Anyone still waiting keeps their seat.</p>
    </Confirm>}
  </> : <>
    <h2>{playing ? r.self.ready ? 'You’re ready' : 'Add your wishes' : 'Organiser only'}</h2>
    {playing ? <>
      <p>Your private wish list is in your player view. As host, you can check who’s ready.</p>
      <button data-action={r.self.ready ? 'secondary' : 'primary'} onClick={() => room.enter(r.id, 'player')} className={r.self.ready ? '' : 'wax'}>
        {r.self.ready ? 'Edit wishes' : 'Write my wishes'}
      </button>
    </> : <p>You’re managing this draw without a seat. Only the players can open letters.</p>}
    <div className="draw-ready">
      <p>{active < 4 ? 'Too few players remain. You need at least 4 for a draw.' :
        canDraw ? 'Everyone has confirmed. You can draw names now.' : 'You can draw once everyone confirms this guest list.'}</p>
      {r.can.includes('draw') && <button data-action="primary" className="wax" disabled={!canDraw} onClick={() => ask(true)}>Draw names</button>}
    </div>
    {confirming && canDraw && <Confirm title="Draw names?" cancel={() => ask(false)}
      cancelLabel="Go back" acceptLabel="Confirm draw" accept={() => {
        ask(false)
        void room.act({ type: 'draw', revision: r.revision })
      }}>
      <p>All {active} players are ready. Once the draw succeeds, wishes and exclusions are final.
        Each player opens their own letter in private.</p>
    </Confirm>}
  </>
}

export function Carriage({ room, read, host, Invitations, clearInvite, children, onWishEdit }: Controls & {
  Invitations: ComponentType; clearInvite: () => void; children: ReactNode; onWishEdit?: (dirty: boolean) => void
}) {
  const view = read()
  const r = view.room!
  const { active, ready } = r.summary
  const confirming = r.phase === 'confirming'
  const guest = r.role === 'participant'
  const rows = guest ? r.roster : r.readiness
  const [dirty, change] = useState(false)
  const [leaving, leave] = useState<() => void>()
  useLayoutEffect(() => {
    if (!dirty) return
    onWishEdit?.(true)
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => {
      onWishEdit?.(false)
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty, onWishEdit])
  function guard(action: () => void) {
    if (dirty) leave(() => action)
    else action()
  }
  const [time, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 15_000)
    return () => clearInterval(timer)
  }, [])
  const now = time + (view.clockOffset ?? 0)
  const deadline = confirming ? r.confirmBy : r.joinBy
  const minutes = deadline && Math.ceil((Date.parse(deadline) - now) / 60_000)
  const passed = typeof minutes === 'number' && minutes <= 0
  return (
    <div className="booking coach">
      <div className="coach-heading">
        <div>
          <p className="rail-sign">{guest ? host ? 'Player view' : 'Player' : r.role === 'playing-host' ? 'Host view' : 'Organiser'}</p>
          <h1 dir="auto">{r.title}</h1>
          <p>{cost.format(r.budgetINR)} including shipping · {modes[r.giftMode]}</p>
        </div>
        <div className="coach-view" aria-hidden="true"/>
      </div>
      <div className="ledger">
        <h2>Guest list</h2>
        <div className="guest-count">
          <strong>{confirming ? `${ready} of ${active} ready` : `${active} ${active === 1 ? 'player' : 'players'}`}</strong>
          <button data-action="secondary" onClick={() => guard(() => { clearInvite(); void room.refresh() })}>Refresh</button>
        </div>
        {confirming && active > 0 && <progress aria-label="Players ready" value={ready} max={active}/>}
        {rows && (rows.length > 0 || guest) ? <ul aria-label="Guest list">
          {guest && <li>You <span>{r.self.ready ? 'Ready' : 'Your seat'}</span></li>}
          {rows.map(p => <li key={p.seat}><bdi>{p.display}</bdi>
            {'ready' in p && <span className={p.ready ? 'stamped' : ''}>{p.ready ? 'Ready' : confirming ? 'Waiting' : 'Joined'}</span>}
          </li>)}
        </ul> : <p>Invite friends to fill the carriage.</p>}
        {deadline && <p className="check-in">
          {confirming ? 'First check-in' : 'Join by'} · <time dateTime={deadline}>{departure.format(new Date(deadline))} IST</time>
          {confirming && <strong>{passed ? 'Check-in has passed. Everyone keeps their seat and can still confirm.'
            : `${minutes} min left`}</strong>}
        </p>}
        <details>
          <summary>Schedule and draw details</summary>
          <Timetable terms={r}/>
          <p>{r.mode === 'server-only' ? 'Server-only draw · no blockchain receipt' : 'Devnet draw · check your receipt before buying'}</p>
        </details>
      </div>
      <div className="booking-page coach-work">
        {view.rosterChanged ? <p role="alert">The guest list changed. Everyone must review it and confirm again.</p>
          : view.error === 'INFEASIBLE' ? <div role="alert">
            <strong>A draw isn’t possible yet.</strong>
            <p>Ask everyone to review their own preferences privately. Nobody needs to explain a choice.</p>
          </div> : view.error && <p role="alert">The room changed. Review the latest guest list and saved wishes before trying again.</p>}
        {!guest ? <HostDesk key={r.revision} r={r} room={room} now={now} clearInvite={clearInvite} Invitations={Invitations}/>
          : confirming ? <WishDesk room={room} read={read} host={host} change={change} guard={guard}/> :
          <>
            <h2>Waiting for the host</h2>
            <p>You’re on the list. Once the host locks it, you can write your wishes and confirm your seat.</p>
          </>}
      </div>
      {children}
      {leaving && <Confirm acceptAction="negative" title="Leave this draft?" cancelLabel="Keep editing" acceptLabel="Discard draft"
        cancel={() => leave(undefined)} accept={() => {
          change(false)
          leave(undefined)
          leaving()
        }}>
        <p>Leaving will discard your unsaved wishes and exclusions.</p>
      </Confirm>}
    </div>
  )
}
