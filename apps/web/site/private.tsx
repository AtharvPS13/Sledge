import { useEffect, useState, type FormEvent, type ComponentType } from 'react'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import type { createEntryController, EntryView } from '../entry.ts'
import type { createController, View } from '../controller.ts'
import { Timetable } from './Booking.tsx'
import { Report } from './Account.tsx'
import { Carriage } from './Carriage.tsx'
export function privateScreens({
  desk,
  room,
  read,
  isHost,
  Invitations,
  clearInvite,
  onWishEdit,
}: {
  desk: ReturnType<typeof createEntryController>
  room: ReturnType<typeof createController>
  read: () => View
  isHost: () => boolean
  Invitations: ComponentType
  clearInvite: () => void
  onWishEdit?: (changed: boolean) => void
}) {
  function form(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    return new FormData(e.currentTarget)
  }
  function Letters({ entry, select }: { entry: EntryView; select: (id: string) => void }) {
    const letters = entry.rooms?.filter((r) => r.role !== 'non-playing-host' && r.activeVersion !== null)
    return (
      <>
        <h1>Letters</h1>
        <p>Open a room to reveal your recipient privately. Shopping stays paused during a repair.</p>
        {letters?.length === 0 && !entry.nextCursor && <p>No private letters yet.</p>}
        {letters?.map((r) => (
          <Button key={r.id} onClick={() => select(r.id)}>
            {r.title} · {r.phase}
          </Button>
        ))}
        {entry.nextCursor && <Button onClick={() => desk.resume(true)}>More rooms</Button>}
      </>
    )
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

  function Exchange() {
    const r = read().room!
    const host = isHost()
    const l = read().letter
    const revision = r.revision
    const incoming = r.role === 'participant' && r.incoming
    return (
      <>
        {r.self.notice?.type === 'CHECK_AGAIN' && (
          <p role="status">Your assignment changed. Check your new letter before buying.</p>
        )}
        {!l ? (
          <Button onClick={() => room.act({ type: 'open', revision })}>Open my letter</Button>
        ) : (
          <section className="ticket">
            <p className="kicker">Your private recipient</p>
            <h2>{l.recipient.display}</h2>
            {l.recipient.wish.map((w) => (
              <p key={w}>{w}</p>
            ))}
            <p role="status">{l.progress === 'sent' ? 'Gift sent' : 'Gift status · ' + l.progress}</p>
            {r.mode !== 'server-only' && <p role="status">Receipt · {l.verification}</p>}
            {l.can.includes('check') && (
              <Button
                onClick={() =>
                  room.act({ type: 'check', revision, version: l.version, assignmentId: l.assignmentId })
                }
              >
                Check receipt
              </Button>
            )}
            {read().canOrder ? (
              <p role="status">Reserved. You can order this gift now.</p>
            ) : (
              !['bought', 'sent'].includes(l.progress) && (
                <p>Wait for a confirmed reservation before ordering.</p>
              )
            )}
            <div className="row">
              {(['ack', 'reserve', 'bought', 'sent'] as const).map(
                (type, i) =>
                  l.can.includes(type) && (
                    <Button
                      key={type}
                      onClick={() =>
                        room.act({ type, revision, version: l.version, assignmentId: l.assignmentId })
                      }
                    >
                      {['Confirm recipient', 'Reserve gift', 'Mark bought', 'Mark sent'][i]}
                    </Button>
                  ),
              )}
              <Button variant="secondary" onClick={room.hide}>
                Hide letter
              </Button>
            </div>
          </section>
        )}
        {incoming ? (
          <Button onClick={() => room.act({ type: 'received', revision, ...incoming })}>
            Confirm delivery
          </Button>
        ) : (
          host && (
            <Button variant="secondary" onClick={() => room.act({ type: 'checkIncoming', revision })}>
              Check delivery
            </Button>
          )
        )}
      </>
    )
  }

  function Safety() {
    const [leaving, setLeaving] = useState(false)
    const r = read().room!
    const host = isHost()
    const revision = r.revision
    return (
      <div className="room-safety">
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
        {r.phase === 'active' &&
          (r.role === 'non-playing-host' ? (
            <p>Draw complete. Only players can open letters.</p>
          ) : (
            <Exchange />
          ))}
        {r.phase === 'hold' && <h2>Shopping paused. A safe repair isn’t available.</h2>}
        {['repairing', 'pending'].includes(r.phase) && <h2>Updating the draw. Please wait before buying.</h2>}
        {r.phase === 'closed' && <h2>Exchange complete</h2>}
        <Safety key={r.revision}/>
        {r.phase === 'expired' && <h2>Room expired</h2>}
      </>
    )
  }

  return { Room, Letters, Withdrawal }
}
