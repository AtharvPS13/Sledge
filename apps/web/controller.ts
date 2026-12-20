import { verifyReceipt, type Binding, type Verdict } from '../../packages/verification/verify.ts'
import { assignmentResponse, errorResponse, incoming, pendingResponse, playerRoom, receiptResponse, roomResponse,
  type AssignmentVM, type RoomVM } from '../../packages/contracts/index.ts'

type Role = 'host' | 'player'
type Progress = { type: 'ack' | 'reserve' | 'bought' | 'sent', version: number, assignmentId: string }
type Confirmation = { confirm: boolean, untrackedPurchase: boolean }
const reasons = ['receipt-mismatch', 'unwanted-invite', 'harassment-or-abuse', 'privacy-concern', 'other'] as const
type Command = { revision: number } & (
  | { type: 'saveCard', draft: { wish: string[], avoidSeatIds: string[] } }
  | { type: 'ready', consent: true }
  | { type: 'freeze' | 'draw' | 'open' }
  | Progress
  | { type: 'check', version: number, assignmentId: string }
  | { type: 'checkIncoming' }
  | { type: 'received', version: number, incomingRef: string }
  | { type: 'close', confirmIncomplete: boolean }
  | ({ type: 'leave' } & Confirmation)
  | { type: 'report', target: 'room' | 'letter' | 'incoming', reason: typeof reasons[number] }
)
type Problem = ReturnType<typeof errorResponse.parse>['error']['code']
export type View = {
  verification?: 'historical' | 'mismatch'
  checkTimedOut?: boolean
  room?: RoomVM
  clockOffset?: number
  rosterChanged?: boolean
  letter?: Extract<AssignmentVM, { kind: 'open' }>
  busy?: Command['type'] | 'refresh' | 'deleteAccount'
  canOrder?: boolean
  canClose?: true
  delivery?: 'confirmed' | 'none'
  failedAction?: Command['type']
  withdrawn?: 'hold' | 'pending' | 'left'
  exitUnconfirmed?: true
  caseId?: string
  cleanupPending?: true
  error?: Problem
}

// An acknowledgement or progress reply can contain the same private letter as an open.
export function privateLetter(view: View) {
  return !!view.letter || ['open', 'check', 'ack', 'reserve', 'bought', 'sent'].includes(view.busy ?? '')
}
type Options = {
  proof?: (roomId: string, version: number, room: RoomVM, roster?: string[]) => (Pick<Binding, 'pins' | 'roster'> & {
    readMemo: Parameters<typeof verifyReceipt>[2]
  }) | undefined
  origin: string
  accessToken: () => string | undefined
  render: (view: View) => void
  send?: (request: Request) => Promise<Response>
}

export function pollDelay(phase: RoomVM['phase'], elapsed: number) {
  if (phase === 'pending' || phase === 'repairing') {
    return elapsed < 60_000 ? 3000 + Math.random() * 2000 : 30_000
  }
  return 14_000 + Math.random() * 2000
}

function isProgress(action: Command): action is Command & Progress {
  return ['ack', 'reserve', 'bought', 'sent'].includes(action.type)
}

function progressFor(letter: NonNullable<View['letter']>, mode: RoomVM['giftMode']): Progress['type'][] {
  if (letter.needsAck) return ['ack']
  if (letter.progress === 'acknowledged') return ['reserve']
  if (letter.progress === 'reserved') return mode === 'handmade' ? ['bought', 'sent'] : ['bought']
  if (letter.progress === 'bought') return ['sent']
  return []
}

function mayClose(room: RoomVM) {
  return room.role !== 'participant' && room.can.includes('close') && (room.phase === 'active' || room.phase === 'hold')
}

function allowed(room: RoomVM, letter: View['letter'], action: Command, source?: RoomVM['role']) {
  if (action.type === 'close') return action.confirmIncomplete === true
  if (isProgress(action) || action.type === 'check') {
    return room.phase === 'active' && letter?.version === action.version &&
      letter.assignmentId === action.assignmentId && letter.can.includes(action.type)
  }
  if (action.type === 'checkIncoming') {
    return source === 'playing-host' && room.role === 'participant' && room.phase === 'active'
  }
  if (!room.can.some(a => a === action.type)) return false
  if (action.type === 'received') {
    return room.role === 'participant' && room.incoming?.version === action.version &&
      room.incoming.incomingRef === action.incomingRef
  }
  if (action.type === 'leave') return room.phase !== 'closed' && room.phase !== 'expired' &&
    action.confirm === true && typeof action.untrackedPurchase === 'boolean'
  return true
}

function mutation(room: RoomVM, action: Exclude<Command, { type: 'checkIncoming' | 'check' }>, letter?: View['letter']) {
  const rosterEpoch = room.epoch
  switch (action.type) {
    case 'saveCard':
      return { path: '/me/card', method: 'PUT', body: { rosterEpoch,
        wish: action.draft.wish, avoidSeatIds: action.draft.avoidSeatIds } }
    case 'ready':
      if (action.consent !== true) throw new Error()
      return { path: '/me/ready', method: 'POST', body: { rosterEpoch, consent: true } }
    case 'freeze':
    case 'draw':
      return { path: '/' + action.type, method: 'POST', body: { epoch: rosterEpoch } }
    case 'open':
      return { path: '/me/open', method: 'POST', body: { version: room.activeVersion } }
    case 'ack':
    case 'reserve':
    case 'bought':
    case 'sent':
      return { path: '/me/' + action.type, method: 'POST',
        body: { version: action.version, assignmentId: action.assignmentId } }
    case 'received':
      return { path: '/me/received', method: 'POST',
        body: { version: action.version, incomingRef: action.incomingRef } }
    case 'close':
      return { path: '/close', method: 'POST', body: { reason: 'incomplete', confirmIncomplete: true } }
    case 'leave':
      return { path: '/me/leave', method: 'POST', body: { confirm: true, untrackedPurchase: action.untrackedPurchase } }
    case 'report': {
      const contentRef = action.target === 'room' ? room.id : action.target === 'letter' ? letter?.assignmentId
        : action.target === 'incoming' && room.role === 'participant' ? room.incoming?.incomingRef : undefined
      if (!contentRef || !reasons.includes(action.reason)) throw new Failure('INVALID')
      return { path: '/reports', method: 'POST', body: { reason: action.reason, contentRef } }
    }
  }
}

type Read = (path: string) => Promise<unknown>

// A playing host gets the host projection from B9 even when acting as a player.
async function project(data: RoomVM, role: Role, read: Read): Promise<RoomVM> {
  if (role === 'host') {
    if (data.role === 'participant') throw new Error()
    return data
  }
  if (data.role === 'participant') return data
  if (data.role !== 'playing-host') throw new Error()
  const { readiness, unusedInvites, ...common } = data
  const player = { ...common, role: 'participant' }
  const shared = data.can.filter(a => a === 'leave' || a === 'report')
  if (data.phase !== 'open' && data.phase !== 'confirming') {
    return playerRoom.parse({ ...player, can: data.phase === 'active' ? ['open', ...shared] : shared })
  }
  const card = await read('/me/card')
  if (!card || typeof card !== 'object' || !('rosterEpoch' in card)) throw new Error()
  const { rosterEpoch, ...ownDraft } = card
  if (rosterEpoch !== data.epoch) throw new Error()
  const roster = readiness?.filter(r => r.seat !== data.self.seat).map(({ seat, display }) => ({ seat, display }))
  return playerRoom.parse({ ...player, can: ['saveCard', 'ready', ...shared], roster, ownDraft })
}

class Failure {
  constructor(code: Problem) { this.code = code }
  readonly code: Problem
}

function samePins(a: RoomVM['pins'], b: RoomVM['pins']) {
  return a?.handle === b?.handle && a?.publisher === b?.publisher && a?.genesis === b?.genesis &&
    a?.network === b?.network && a?.program === b?.program
}

const bindingChanged = Symbol('receipt binding changed')

async function checkProof(room: RoomVM, letter: NonNullable<View['letter']>, proof: Options['proof'],
  read: Read): Promise<Verdict> {
  if (!proof) return 'unavailable'
  if (!room.self.seat || !room.activeVersion || room.mode !== 'solana-devnet-memo') return 'mismatch'
  const response = receiptResponse.safeParse(await read('/me/receipt'))
  if (!response.success) return 'mismatch'
  const trusted = proof(room.id, letter.version, room, response.data.roster)
  if (!trusted) return 'unavailable'
  if (!samePins(room.pins, trusted.pins)) return 'mismatch'
  const { data, revision } = response.data
  if (data.version < room.activeVersion) return 'historical'
  if (revision !== room.revision) return 'mismatch'
  return verifyReceipt(data, { pins: trusted.pins, roster: trusted.roster, self: room.self.seat,
    recipient: letter.recipient.seat, version: letter.version, currentVersion: room.activeVersion,
    mode: room.mode }, trusted.readMemo)
}

export function createController({ origin, accessToken, render, send = fetch, proof }: Options) {
  if (new URL(origin).origin !== origin || !origin.startsWith('https://')) throw new Error('Invalid API origin')
  let scope: { id: string, role: Role, token: string } | undefined
  let member: { role: RoomVM['role'], seat: string | null, pins: RoomVM['pins'],
    canClose: boolean, confirmedVersion?: number } | undefined
  let state: View = {}
  let afterCheck: Progress['type'][] = []
  let pending: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let minimum = 0, sealingSince: number | undefined
  let clockOffset = 0
  let paused = false, disposed = false

  function display(next: View) {
    if (!next.letter && next.busy !== 'check') afterCheck = []
    if (next.room?.phase === 'open' || next.room?.phase === 'confirming') next.clockOffset = clockOffset
    if (next.room && member?.canClose) next.canClose = true
    if (next.room?.phase === 'active' && next.room.role === 'participant' && !next.room.incoming &&
        member?.confirmedVersion === next.room.activeVersion) next.delivery = 'confirmed'
    state = next
    render(next)
  }

  function cancel() {
    clearTimeout(timer)
    pending?.abort()
    pending = undefined
  }

  function schedule() {
    clearTimeout(timer)
    if (paused || !scope || disposed) return
    const phase = state.room?.phase
    if (phase === 'closed' || phase === 'expired') return
    if (phase === 'pending' || phase === 'repairing') sealingSince ??= Date.now()
    else sealingSince = undefined
    const delay = phase ? pollDelay(phase, Date.now() - (sealingSince ?? 0)) : 30_000
    timer = setTimeout(poll, delay)
  }

  async function run(task: Command | 'poll' | 'refresh') {
    if (!scope || paused || disposed) return
    const { id, role, token } = scope
    const { room: before, letter } = state
    const command = typeof task === 'object' ? task : undefined
    if (command && (!before || state.busy || command.revision !== before.revision ||
        (command.type === 'close' && !state.canClose) ||
        !allowed(before, letter, command, member?.role))) return
    if (task === 'poll' && pending) return
    cancel()
    const request = new AbortController()
    pending = request
    const signal = request.signal
    const base = origin + '/v1/rooms/' + id
    // An accepted report needs only a read retry. Drop its receipt on a new command or session.
    let caseId = command ? undefined : state.caseId
    function guard() {
      signal.throwIfAborted()
      if (accessToken() !== token) throw new Failure('UNAUTHENTICATED')
    }
    async function read(path: string, init?: RequestInit): Promise<unknown> {
      guard()
      const headers = new Headers(init?.headers)
      headers.set('Authorization', 'Bearer ' + token)
      const response = await send(new Request(base + path, { ...init, headers, signal,
        credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' }))
      const value = await response.json()
      guard()
      if (path === '/me/leave' && response.status === 202) {
        if (pendingResponse.parse(value).operationId !== headers.get('Idempotency-Key')) throw new Failure('INVALID')
        return 'pending'
      }
      if (response.status !== (path === '/reports' ? 201 : 200)) {
        throw new Failure(errorResponse.parse(value).error.code)
      }
      if (path === '/me/leave') {
        if (value?.withdrawn !== true || typeof value.hold !== 'boolean') throw new Failure('INVALID')
        return value.hold ? 'hold' : 'left'
      }
      return value
    }
    function checkRoom(data: RoomVM) {
      guard()
      if (data.id !== id || data.revision < minimum ||
          (member && (data.role !== member.role || data.self.seat !== member.seat))) throw new Failure('STALE')
      // The contract requires pins exactly for anchored rooms. Bind them for the whole visit,
      // including the final read after opening and refreshes that have cleared the previous view.
      if (member && !samePins(member.pins, data.pins)) throw bindingChanged
    }
    async function room(value: unknown) {
      const { data, serverTime } = roomResponse.parse(value)
      checkRoom(data)
      clockOffset = Date.parse(serverTime) - Date.now()
      const next = await project(data, role, read)
      guard()
      member ??= { role: data.role, seat: data.self.seat, pins: data.pins, canClose: false }
      member.canClose = mayClose(data)
      minimum = next.revision
      return next
    }
    async function refetch(error?: Problem) {
      guard()
      display({ busy: 'refresh', caseId })
      const next = await room(await read(''))
      guard()
      const rosterChanged = before?.phase === 'confirming' && next.phase === 'confirming' && next.epoch !== before.epoch
      display({ room: next, error, caseId, rosterChanged,
        failedAction: error ? command?.type : undefined,
        delivery: command?.type === 'checkIncoming' && next.phase === 'active' && next.revision === before?.revision ? 'none' : undefined })
    }

    try {
      guard()
      if (task === 'refresh' || !before) return await refetch()
      if (command) display({ room: before, busy: command.type })
      const snapshot = roomResponse.parse(await read('/status'))
      const status = snapshot.data
      checkRoom(status)
      if (status.revision !== before.revision || status.activeVersion !== before.activeVersion ||
          status.phase !== before.phase || status.epoch !== before.epoch || status.giftMode !== before.giftMode ||
          mayClose(status) !== member?.canClose ||
          (command?.type === 'received' && status.role === 'participant' && !allowed(status, undefined, command)) ||
          (command?.type === 'leave' && !allowed(status, undefined, command)) ||
          (status.role === 'participant' && privateLetter(state) && !status.can.includes('open'))) {
        minimum = status.revision
        // Someone else checking in must not erase an in-progress wish. Keep the
        // editor only for the same verified seat, saved card and guest list.
        if (before.role === 'participant' && before.phase === 'confirming' && status.phase === before.phase &&
            before.epoch === status.epoch && before.self.ready === status.self.ready && before.mode === status.mode) {
          const next = await room(snapshot)
          guard()
          if (next.role === 'participant' && JSON.stringify(next.ownDraft) === JSON.stringify(before.ownDraft) &&
              JSON.stringify(next.roster) === JSON.stringify(before.roster)) {
            return display({ room: next, error: command ? 'STALE' : undefined, caseId })
          }
        }
        return await refetch(command ? 'STALE' : undefined)
      }
      if (!command) return
      if (command.type === 'check') {
        if (!letter) return
        let timer: ReturnType<typeof setTimeout> | undefined
        let checkTimedOut = false
        let verdict: Verdict
        try {
          verdict = await Promise.race([
            checkProof(before, letter, proof, read),
            new Promise<'unavailable'>(resolve => {
              timer = setTimeout(() => { checkTimedOut = true; resolve('unavailable') }, 5000)
            }),
          ])
        } finally {
          clearTimeout(timer)
        }
        guard()
        if (verdict === 'mismatch' || verdict === 'historical') {
          return display({ room: before, verification: verdict })
        }
        const next = await room(await read(''))
        guard()
        if (next.revision !== before.revision || next.phase !== 'active' || next.giftMode !== before.giftMode ||
            next.activeVersion !== letter.version || next.role !== 'participant' || !next.can.includes('open')) {
          return display({ room: next, verification: 'historical' })
        }
        const can: typeof letter.can = ['hide', 'check']
        if (verdict === 'included') can.push(...afterCheck)
        return display({ room: next, letter: { ...letter, verification: verdict, can },
          canOrder: can.includes('bought'), checkTimedOut })
      }
      if (command.type === 'checkIncoming') {
        let delivery
        try {
          delivery = incoming.parse(await read('/me/incoming'))
        } catch (error) {
          // The endpoint also returns 404 when nothing has shipped. Recheck membership.
          if (error instanceof Failure && error.code === 'UNAVAILABLE') return await refetch()
          throw error
        }
        guard()
        const can = [...new Set([...before.can, 'received'])]
        return display({ room: playerRoom.parse({ ...before, incoming: delivery, can }) })
      }
      const { method, path, body } = mutation(before, command, letter)
      const init = { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json',
        'If-Match': '"' + before.revision + '"', 'Idempotency-Key': crypto.randomUUID() } }
      let result
      try {
        result = await read(path, init)
      } catch (error) {
        guard()
        const code = error instanceof Failure ? error.code : 'RETRY'
        if (command.type === 'leave' && (code === 'RETRY' || code === 'INVALID')) {
          // Membership may already be gone. Check the user's own room list before any further action.
          scope = undefined
          member = undefined
          return display({ exitUnconfirmed: true })
        }
        // Reconcile an uncertain gift or closure with a read. Never replay or reopen it.
        if (['STALE', 'LOCKED', 'KEY_REUSED', 'PAUSED', 'INFEASIBLE'].includes(code) ||
            ((isProgress(command) || command.type === 'received' || command.type === 'close') &&
              code === 'RETRY')) return await refetch(code)
        if (!(error instanceof Failure) || error.code !== 'RETRY' || command.type === 'open' || command.type === 'draw') throw error
        result = await read(path, init)
      }
      guard()
      if (command.type === 'leave') {
        if (result !== 'pending' && result !== 'hold' && result !== 'left') throw new Failure('INVALID')
        scope = undefined
        member = undefined
        return display({ withdrawn: result })
      }
      if (command.type === 'report') {
        if (!result || typeof result !== 'object' || !('caseId' in result) ||
            typeof result.caseId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(result.caseId)) throw new Failure('INVALID')
        caseId = result.caseId
        return await refetch()
      }
      if (command.type !== 'open' && !isProgress(command)) {
        if ((command.type === 'received' || command.type === 'close') && !roomResponse.safeParse(result).success)
          return await refetch('RETRY')
        const next = await room(result)
        guard()
        if ((command.type === 'close' && next.phase !== 'closed') ||
            ((command.type === 'received' || command.type === 'close') && next.revision <= before.revision))
          return await refetch('STALE')
        if (command.type === 'received' && next.phase === 'active') {
          if (next.activeVersion !== command.version ||
              next.role !== 'participant' || next.incoming) return await refetch('STALE')
          if (member) member.confirmedVersion = command.version
        }
        display({ room: next })
        return
      }
      // Opening and advancing both write a revision. Recheck it before exposing the name.
      const assignment = assignmentResponse.safeParse(result)
      if (!assignment.success) {
        if (isProgress(command)) return await refetch('RETRY')
        throw new Failure('RETRY')
      }
      const { data, revision, activeVersion } = assignment.data
      if (data.kind !== 'open' || activeVersion !== before.activeVersion || revision <= before.revision ||
          data.recipient.seat === before.self.seat ||
          (isProgress(command) && (data.assignmentId !== command.assignmentId ||
            data.recipient.seat !== letter?.recipient.seat)) ||
          data.verification !== (before.mode === 'server-only' ? 'serverOnly' : 'checking')) {
        if (isProgress(command)) return await refetch('STALE')
        throw new Failure('STALE')
      }
      minimum = revision
      const next = await room(await read(''))
      guard()
      if (next.phase !== 'active' || next.revision !== revision || next.activeVersion !== activeVersion ||
          next.giftMode !== before.giftMode || next.role !== 'participant' || !next.can.includes('open'))
        return display({ room: next, error: 'STALE', failedAction: command.type })
      // A fresh assignment response invalidates any earlier verification.
      const permitted = progressFor(data, next.giftMode)
      // Anchored draws withhold reserve until inclusion. Shipment and purchase still need explicit permission.
      if (data.verification === 'checking') afterCheck = permitted.filter(a =>
        a === 'ack' || a === 'reserve' || data.can.includes(a))
      data.can = data.can.filter(a => a === 'hide' || (data.verification === 'checking' ? a === 'check' :
        a !== 'check' && permitted.includes(a)))
      const canOrder = data.progress === 'reserved' && !data.needsAck &&
        data.verification === 'serverOnly' && data.can.includes('bought')
      display({ room: next, letter: data, canOrder })
    } catch (error) {
      if (signal.aborted) return
      if (error === bindingChanged) return display({ verification: 'mismatch' })
      const code = error instanceof Failure ? error.code : 'RETRY'
      if (code === 'UNAUTHENTICATED' || code === 'FORBIDDEN' || code === 'UNAVAILABLE' || code === 'EXPIRED') {
        scope = undefined
      }
      display(caseId && scope ? { error: code, caseId } : { error: code })
    } finally {
      if (pending === request) {
        pending = undefined
        schedule()
      }
    }
  }

  function poll() { return run('poll') }
  function refresh() { return run('refresh') }
  function enter(id: string, role: Role) {
    cancel()
    scope = undefined
    member = undefined
    minimum = 0
    sealingSince = undefined
    display({})
    if (disposed || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return
    const token = accessToken()
    if (!token) return display({ error: 'UNAUTHENTICATED' })
    scope = { id, role, token }
    return refresh()
  }
  function hide() {
    cancel()
    display({ room: state.room })
    schedule()
  }
  function suspend() {
    paused = true
    cancel()
    display({})
  }
  function resume() {
    paused = false
    return refresh()
  }
  function revision(value: number) {
    if (value <= minimum || !Number.isSafeInteger(value)) return
    minimum = value
    return refresh()
  }
  // Begin after fresh login, even when the account has no rooms. The confirmation
  // expires on navigation, focus loss, token change or first submission.
  function prepareDeletion() {
    cancel()
    scope = undefined
    member = undefined
    display({})
    const token = accessToken()
    const request = new AbortController()
    pending = request
    let submitted = false
    return async ({ confirm, untrackedPurchase }: Confirmation) => {
      const { signal } = request
      if (disposed || paused || submitted || signal.aborted || !token || token !== accessToken() ||
          confirm !== true || typeof untrackedPurchase !== 'boolean') return
      submitted = true
      display({ busy: 'deleteAccount' })
      try {
        const response = await send(new Request(origin + '/v1/me', {
          method: 'DELETE', signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json',
            'Idempotency-Key': crypto.randomUUID() },
          body: JSON.stringify({ confirm, untrackedPurchase }),
        }))
        const result = await response.json()
        if (signal.aborted || token !== accessToken()) return
        if (response.status !== 202) throw new Failure(errorResponse.parse(result).error.code)
        if (result?.disabled !== true || result.cleanupPending !== true) throw new Failure('INVALID')
        display({ cleanupPending: true })
      } catch (error) {
        if (!signal.aborted && token === accessToken()) display({ error: error instanceof Failure ? error.code : 'RETRY' })
      } finally {
        if (pending === request) pending = undefined
      }
    }
  }
  function dispose() {
    disposed = true
    scope = undefined
    suspend()
  }
  return { enter, poll, refresh, act: (action: Command) => run(action), hide, suspend, resume, revision,
    prepareDeletion, dispose }
}

export function bindLifecycle(controller: ReturnType<typeof createController>) {
  const events = new AbortController()
  const options = { signal: events.signal }
  function resume() {
    if (!document.hidden) void controller.resume()
  }
  window.addEventListener('blur', controller.suspend, options)
  window.addEventListener('pagehide', controller.suspend, options)
  window.addEventListener('focus', resume, options)
  window.addEventListener('pageshow', resume, options)
  document.addEventListener('visibilitychange', () => document.hidden ? controller.suspend() : resume(), options)
  if (document.hidden) controller.suspend()
  return () => {
    events.abort()
    controller.dispose()
  }
}
