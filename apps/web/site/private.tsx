import { useEffect, useState, type FormEvent, type ComponentType } from 'react'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import type { createEntryController, EntryView } from '../entry.ts'
import type { createController, View } from '../controller.ts'
import { Timetable } from './Booking.tsx'
import { Report } from './Account.tsx'
import { Carriage } from './Carriage.tsx'
import { LetterRoom, LetterList } from './Letters.tsx'
import { CloseExchange, Closure } from './Parcel.tsx'

export function roomHandlesError({ error, room, failedAction }: View) {
  if (!error || !room) return false
  if (room.phase === 'closed') return failedAction === 'close' || failedAction === 'received'
  if (room.phase === 'active') return ['reserve','bought','sent','ack','received','close'].includes(failedAction ?? '')
  return room.phase === 'open' || room.phase === 'confirming'
}

export function privateScreens({
  desk,
  room,
  read,
  isHost,
  Invitations,
  clearInvite,
  home,
  onWishEdit,
}: {
  desk: ReturnType<typeof createEntryController>
  room: ReturnType<typeof createController>
  read: () => View
  isHost: () => boolean
  Invitations: ComponentType
  clearInvite: () => void
  home: () => void
  onWishEdit?: (changed: boolean) => void
}) {
  function form(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    return new FormData(e.currentTarget)
  }
  function Letters({ entry, select }: { entry: EntryView; select: (id: string) => void }) {
    return <LetterList entry={entry} select={select} resume={desk.resume}/>
  }

  function Withdrawal() {
    return (
      <p role="status">
        {read().withdrawn === 'pending'
          ? 'The remaining draw is being repaired. Stop shopping.'
          : read().withdrawn === 'hold'
            ? 'Shopping is paused for the group.'
            : 'Your room access has ended.'}
      </p>
    )
  }

  function Safety() {
    const [leaving, setLeaving] = useState(false)
    const r = read().room!
    const host = isHost()
    const revision = r.revision
    return (
      <div className="room-safety">
        <CloseExchange room={room} view={read()}/>
        {!['closed', 'expired'].includes(r.phase) && r.can.some((x) => x === 'leave') && (
          <>
            {!leaving ? (
              <Button variant="ghost" onClick={() => setLeaving(true)}>
                Leave room
              </Button>
            ) : (
              <form
                onSubmit={(e) => {
                  const data = form(e)
                  void room.act({
                    type: 'leave',
                    revision,
                    confirm: true,
                    untrackedPurchase: data.has('ordered'),
                  })
                }}
              >
                <p>
                  {host && (r.phase === 'open' || r.phase === 'confirming')
                    ? 'Leaving as host closes this room for everyone and cancels invitations.'
                    : 'Leaving ends your access and may pause everyone’s purchases.'}
                </p>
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
        )}
        {r.can.some(x => x === 'report') && <Report key={revision} room={room} view={read()}/>}
      </div>
    )
  }

  function Room() {
    const r = read().room!
    // A draw can activate during a poll or a read-only retry, as well as on a successful POST.
    const switchRole = r.phase === 'active' && r.role === 'playing-host'
    useEffect(() => {
      if (switchRole) void room.enter(r.id, 'player')
    }, [r.id, switchRole])
    if (switchRole) return <p role="status">Checking your seat…</p>
    if (r.phase === 'open' || r.phase === 'confirming')
      return <Carriage key={`${r.id}:${r.epoch}:${r.role}`} room={room} read={read} host={isHost()}
        Invitations={Invitations} clearInvite={clearInvite} onWishEdit={onWishEdit}><Safety key={r.revision}/></Carriage>
    if (r.phase === 'active')
      return <LetterRoom room={room} view={read()} host={isHost()}><Safety key={r.revision}/></LetterRoom>
    if (r.phase === 'closed')
      return <Closure view={read()} home={home}><Safety key={r.revision}/></Closure>
    const { active } = r.summary
    return (
      <>
        <p className="kicker">{r.activeVersion ? 'Draw ' + r.activeVersion : 'Private exchange'}</p>
        <h1>{r.title}</h1>
        <p>
          ₹{r.budgetINR} including shipping · {r.giftMode} ·{' '}
          {r.role === 'non-playing-host' ? 'Organiser' : isHost() ? 'Host and player' : 'Player'}
        </p>
        <details>
          <summary>Schedule and draw details</summary>
          <Timetable terms={r}/>
        </details>
        <p>
          {r.mode === 'server-only'
            ? 'Server-only draw · no blockchain receipt'
            : 'Devnet draw · check your letter before ordering'}
        </p>
        {read().verification && <p role="status">Receipt status · {read().verification}</p>}
        {r.self.notice?.type === 'UNCHANGED' && (
          <p role="status">Your recipient stayed the same after the repair.</p>
        )}
        <div className="row">
          <strong>{active} {active === 1 ? 'player' : 'players'}</strong>
          <Button variant="secondary" onClick={() => { clearInvite(); void room.refresh() }}>Refresh</Button>
        </div>
        {r.phase === 'hold' && <h2>Shopping paused. A safe repair isn’t available.</h2>}
        {['repairing', 'pending'].includes(r.phase) && <h2>Updating the draw. Please wait before buying.</h2>}
        <Safety key={r.revision}/>
        {r.phase === 'expired' && <h2>Room expired</h2>}
      </>
    )
  }

  return { Room, Letters, Withdrawal }
}
