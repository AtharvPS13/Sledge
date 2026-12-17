import { assignmentResponse, errorResponse, playerRoom, roomResponse,
  type AssignmentVM, type RoomVM } from '../../packages/contracts/index.ts'

type Role = 'host' | 'player'
type Command = { revision: number } & (
  | { type: 'saveCard', draft: { wish: string[], avoidSeatIds: string[] } }
  | { type: 'ready', consent: true }
  | { type: 'freeze' | 'draw' | 'open' }
)
type Problem = ReturnType<typeof errorResponse.parse>['error']['code']
export type View = {
  room?: RoomVM
  letter?: Extract<AssignmentVM, { kind: 'open' }>
  busy?: Command['type'] | 'refresh'
  error?: Problem
}
type Options = {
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

function mutation(room: RoomVM, action: Command) {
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
  if (data.phase !== 'open' && data.phase !== 'confirming') {
    return playerRoom.parse({ ...player, can: data.phase === 'active' ? ['open'] : [] })
  }
  const card = await read('/me/card')
  if (!card || typeof card !== 'object' || !('rosterEpoch' in card)) throw new Error()
  const { rosterEpoch, ...ownDraft } = card
  if (rosterEpoch !== data.epoch) throw new Error()
  const roster = readiness?.filter(r => r.seat !== data.self.seat).map(({ seat, display }) => ({ seat, display }))
  return playerRoom.parse({ ...player, can: ['saveCard', 'ready'], roster, ownDraft })
}

class Failure {
  constructor(code: Problem) { this.code = code }
  readonly code: Problem
}

export function createController({ origin, accessToken, render, send = fetch }: Options) {
  if (new URL(origin).origin !== origin || !origin.startsWith('https://')) throw new Error('Invalid API origin')
  let scope: { id: string, role: Role, token: string } | undefined
  let member: { role: RoomVM['role'], seat: string | null } | undefined
  let state: View = {}
  let pending: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let minimum = 0, sealingSince: number | undefined
  let paused = false, disposed = false

  function display(next: View) {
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
    const before = state.room
    const command = typeof task === 'object' ? task : undefined
    if (command && (!before || state.busy || command.revision !== before.revision ||
        !before.can.some(a => a === command.type))) return
    if (task === 'poll' && pending) return
    cancel()
    const request = new AbortController()
    pending = request
    const signal = request.signal
    const base = origin + '/v1/rooms/' + id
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
      if (response.status !== 200) throw new Failure(errorResponse.parse(value).error.code)
      return value
    }
    function checkRoom(data: RoomVM) {
      guard()
      if (data.id !== id || data.revision < minimum ||
          (member && (data.role !== member.role || data.self.seat !== member.seat))) throw new Failure('STALE')
    }
    async function room(value: unknown) {
      const { data } = roomResponse.parse(value)
      checkRoom(data)
      const next = await project(data, role, read)
      guard()
      member ??= { role: data.role, seat: data.self.seat }
      minimum = next.revision
      return next
    }
    async function refetch(error?: Problem) {
      guard()
      display({ busy: 'refresh' })
      const next = await room(await read(''))
      guard()
      display({ room: next, error })
    }

    try {
      guard()
      if (task === 'refresh' || !before) return await refetch()
      if (command) display({ room: before, busy: command.type })
      const status = roomResponse.parse(await read('/status')).data
      checkRoom(status)
      if (status.revision !== before.revision || status.activeVersion !== before.activeVersion ||
          status.phase !== before.phase || status.epoch !== before.epoch || status.mode !== before.mode) {
        minimum = status.revision
        return await refetch(command ? 'STALE' : undefined)
      }
      if (!command) return
      const { method, path, body } = mutation(before, command)
      const init = { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json',
        'If-Match': '"' + before.revision + '"', 'Idempotency-Key': crypto.randomUUID() } }
      let result
      try {
        result = await read(path, init)
      } catch (error) {
        if (error instanceof Failure && error.code === 'STALE') return await refetch('STALE')
        if (!(error instanceof Failure) || error.code !== 'RETRY' || command.type === 'open') throw error
        result = await read(path, init)
      }
      guard()
      if (command.type !== 'open') {
        const next = await room(result)
        guard()
        display({ room: next })
        return
      }
      // Opening writes a stamp. Check the resulting revision before exposing the name.
      const { data, revision, activeVersion } = assignmentResponse.parse(result)
      if (data.kind !== 'open' || activeVersion !== before.activeVersion || revision <= before.revision ||
          data.recipient.seat === before.self.seat ||
          data.verification !== (before.mode === 'server-only' ? 'serverOnly' : 'checking')) {
        throw new Failure('STALE')
      }
      minimum = revision
      const next = await room(await read(''))
      guard()
      if (next.phase !== 'active' || next.revision !== revision || next.activeVersion !== activeVersion ||
          next.mode !== before.mode) return display({ room: next, error: 'STALE' })
      // Only C9 may enable progress after independent verification.
      if (data.verification === 'checking') data.can = data.can.filter(a => a === 'check' || a === 'hide')
      display({ room: next, letter: data })
    } catch (error) {
      if (signal.aborted) return
      const code = error instanceof Failure ? error.code : 'RETRY'
      if (code === 'UNAUTHENTICATED' || code === 'FORBIDDEN' || code === 'UNAVAILABLE' || code === 'EXPIRED') {
        scope = undefined
      }
      display({ error: code })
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
  function dispose() {
    disposed = true
    scope = undefined
    suspend()
  }
  return { enter, poll, refresh, act: (action: Command) => run(action), hide, suspend, resume, revision, dispose }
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
