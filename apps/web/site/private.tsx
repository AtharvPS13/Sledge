import { useEffect, type ComponentType } from 'react'
import type { createEntryController, EntryView } from '../entry.ts'
import type { createController, View } from '../controller.ts'
import { Report } from './Account.tsx'
import { Carriage } from './Carriage.tsx'
import { LetterRoom, LetterList } from './Letters.tsx'
import { CloseExchange, Closure } from './Parcel.tsx'
import { LeaveRoom, ExitReceipt, Recovery } from './Recovery.tsx'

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
  function Letters({ entry, select }: { entry: EntryView; select: (id: string) => void }) {
    return <LetterList entry={entry} select={select} resume={desk.resume}/>
  }

  function Withdrawal() {
    return <ExitReceipt view={read()} home={home}/>
  }

  function Safety() {
    const view = read()
    return (
      <div className="room-safety">
        <CloseExchange room={room} view={view}/>
        <LeaveRoom room={room} view={view} host={isHost()} clearInvite={clearInvite}/>
        {view.room!.can.some(x => x === 'report') && <Report room={room} view={view}/>}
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
    return <Recovery room={room} view={read()} home={home}><Safety key={r.revision}/></Recovery>
  }

  return { Room, Letters, Withdrawal }
}
