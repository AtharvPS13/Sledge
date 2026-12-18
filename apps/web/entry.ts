import { createRoomTerms, errorResponse, inviteAlias, inviteEmail, inviteOffer, inviteResult,
  inviteToken, ownRooms, roomId, roomResponse, type CreateRoomTerms, type InviteOffer, type RoomVM } from '../../packages/contracts/index.ts'

type Problem = ReturnType<typeof errorResponse.parse>['error']
type Operation = 'create' | 'join' | 'invite' | 'revoke'
export type EntryView = {
  busy?: Operation | 'preview' | 'resume' | 'select'
  error?: Problem
  offer?: InviteOffer
  room?: RoomVM
  rooms?: RoomVM[]
  nextCursor?: string | null
  retryPending?: boolean
  reissue?: true
}
type Auth = { accessToken: () => string | undefined, start: (fresh?: boolean) => Promise<URL> }
type Options = { appOrigin: string, apiOrigin: string, auth: Auth,
  render: (state: EntryView) => void, send?: (request: Request) => Promise<Response> }
type Invite = { id: string, token: string }
type Mutation = { kind: Operation, path: string, method: 'POST' | 'DELETE', key: string, body?: string, revision?: number }

class Failure {
  readonly problem: Problem
  constructor(problem: Problem) { this.problem = problem }
}
const retryError: Problem = { code: 'RETRY', action: 'retry' }
const invalid: Problem = { code: 'INVALID', action: 'edit' }
const unauthenticated: Problem = { code: 'UNAUTHENTICATED', action: 'signIn' }

function trustedOrigin(origin: string) {
  if (new URL(origin).origin !== origin || !origin.startsWith('https://')) throw Error('Invalid configured origin')
}
const roomPath = (id: string) => '/v1/rooms/' + id
const route = (id: string) => '/rooms/' + id

// A link is a capability: store it only in this instance; never in state, storage or provider URLs.
export function createEntryController({ appOrigin, apiOrigin, auth, render, send = fetch }: Options) {
  trustedOrigin(appOrigin); trustedOrigin(apiOrigin)
  let state: EntryView = {}, invite: Invite | undefined, pending: Mutation | undefined
  let session = auth.accessToken(), active: AbortController | undefined, disposed = false

  const show = (next: EntryView) => { state = next; render(structuredClone(next)) }
  function reset() {
    active?.abort(); active = undefined; invite = undefined; pending = undefined
    session = auth.accessToken(); show({})
  }
  function sync() {
    const token = auth.accessToken()
    if (session !== token) {
      // A signed-out capture can be previewed after auth in the same document; never carry
      // a verified offer or pending write between credentials.
      if (session !== undefined) reset()
      session = token
    }
    return token
  }
  function captureInvite(url: URL, replaceUrl: (path: string) => void) {
    if (disposed) return
    const match = /^\/rooms\/([A-Za-z0-9_-]{1,128})$/.exec(url.pathname)
    // Scrub query and fragment even for rejected links, before auth/navigation/requests.
    if (url.origin === appOrigin) replaceUrl(match ? route(match[1]) : '/')
    reset()
    const parsed = /^#token=([A-Za-z0-9_-]{43})$/.exec(url.hash)
    if (url.origin !== appOrigin || url.search || !match || !parsed || !inviteToken.safeParse(parsed[1]).success) {
      show({ error: invalid }); return false
    }
    invite = { id: match[1], token: parsed[1] }
    if (!session) show({ error: unauthenticated })
    return true
  }
  async function signIn(fresh = false) {
    if (disposed) return
    reset()
    // Full-page provider redirect loses the transient invite. Reopen the original link
    // after the clean callback; do not persist it in OIDC state/sessionStorage.
    return auth.start(fresh)
  }

  async function run<T>(busy: NonNullable<EntryView['busy']>, work: (read: (path: string, status: number, init?: RequestInit) => Promise<unknown>) => Promise<T>) {
    if (disposed || active) return
    const token = sync()
    if (!token) { show({ error: unauthenticated }); return }
    const request = new AbortController(); active = request
    function guard() {
      request.signal.throwIfAborted()
      if (auth.accessToken() !== token) throw new Failure(unauthenticated)
    }
    async function read(path: string, status: number, init?: RequestInit) {
      guard()
      const headers = new Headers(init?.headers)
      headers.set('Authorization', 'Bearer ' + token)
      const response = await send(new Request(apiOrigin + path, { ...init, headers, signal: request.signal,
        cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' }))
      const value: unknown = await response.json()
      guard()
      if (response.status !== status) throw new Failure(errorResponse.parse(value).error)
      return value
    }
    show({ ...state, busy, error: undefined, retryPending: false, reissue: undefined })
    try { return await work(read) }
    catch (e) {
      if (request.signal.aborted) return
      const problem = e instanceof Failure ? e.problem : retryError
      if (problem.code === 'UNAUTHENTICATED' || auth.accessToken() !== token) {
        reset(); show({ error: unauthenticated }); return
      }
      const canRetry = problem.code === 'RETRY' || problem.code === 'RATE_LIMITED'
      if (!canRetry) pending = undefined
      const keepOffer = ['INVALID', 'RETRY', 'RATE_LIMITED'].includes(problem.code)
      if (busy === 'preview' || busy === 'join') {
        if (!keepOffer && problem.code !== 'STALE') invite = undefined
        show({ offer: busy === 'join' && keepOffer ? state.offer : undefined, error: problem, retryPending: !!pending })
      } else {
        // No stale private list/room survives an unsuccessful resume or read.
        show({ ...(busy === 'resume' || busy === 'select' || ['FORBIDDEN', 'UNAVAILABLE', 'EXPIRED'].includes(problem.code) ? {} : { room: state.room }),
          error: problem, retryPending: !!pending })
      }
    } finally {
      if (active === request) active = undefined
    }
  }

  async function preview() {
    if (!invite || pending || active || disposed) return
    const captured = invite
    return run('preview', async read => {
      // sync() may clear an invite on account switch.
      if (invite !== captured) throw new Failure(unauthenticated)
      const offer = inviteOffer.parse(await read(roomPath(captured.id) + '/preview', 200, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: captured.token }),
      }))
      if (offer.id !== captured.id) throw new Failure(invalid)
      show({ offer })
    })
  }

  async function mutate(m: Mutation) {
    return run(m.kind, async read => {
      if (pending !== m) throw new Failure(unauthenticated)
      const headers = new Headers({ 'Idempotency-Key': m.key })
      if (m.body !== undefined) headers.set('Content-Type', 'application/json')
      if (m.revision !== undefined) headers.set('If-Match', '"' + m.revision + '"')
      const value = await read(m.path, m.kind === 'create' ? 201 : 200, { method: m.method, headers, body: m.body })
      const result = m.kind === 'invite' ? inviteResult.parse(value) : undefined
      const room = (result?.room ?? roomResponse.parse(value)).data
      if (m.kind === 'create' ? room.role === 'participant' :
          roomPath(room.id) !== m.path.slice(0, m.path.indexOf('/', '/v1/rooms/'.length)) ||
          room.revision <= m.revision! ||
          (m.kind === 'join' ? room.role !== 'participant' : room.role === 'participant')) throw new Failure(retryError)
      pending = undefined
      invite = undefined
      show({ room, ...(result && 'reissue' in result ? { reissue: true } : {}) })
      // Only the explicit invite command receives a one-time share link, never render().
      if (result && 'invite' in result) return appOrigin + route(room.id) + '#token=' + result.invite.token
    })
  }

  function startMutation(kind: Operation, path: string, body?: unknown, revision?: number, method: Mutation['method'] = 'POST') {
    if (disposed || active || pending) return
    if (!sync()) { show({ error: unauthenticated }); return }
    pending = { kind, path, method, key: crypto.randomUUID(), body: body === undefined ? undefined : JSON.stringify(body), revision }
    return mutate(pending)
  }

  function create(terms: CreateRoomTerms) {
    if (disposed || active || pending) return
    sync()
    const parsed = createRoomTerms.safeParse(terms)
    if (!parsed.success || Date.parse(parsed.data.joinBy) <= Date.now() ||
        Date.parse(parsed.data.openAt) > Date.now() + 30 * 86_400_000) { show({ error: invalid }); return }
    return startMutation('create', '/v1/rooms', parsed.data)
  }
  function accept(alias: string, consent: boolean) {
    if (disposed || active || pending) return
    sync()
    const name = inviteAlias.safeParse(alias), offer = state.offer
    if (!invite || !offer || invite.id !== offer.id || !name.success || consent !== true) {
      show({ offer, error: invalid }); return
    }
    return startMutation('join', roomPath(invite.id) + '/join',
      { token: invite.token, alias: name.data, termsDigest: offer.termsDigest, consent: true }, offer.revision)
  }
  function createInvite(email: string) {
    if (disposed || active || pending) return
    sync()
    const room = state.room, address = inviteEmail.safeParse(email)
    if (!room?.can.some(a => a === 'createInvite') || !address.success) { show({ room, error: invalid }); return }
    return startMutation('invite', roomPath(room.id) + '/invites', { email: address.data }, room.revision)
  }
  function revokeInvite(id: string) {
    if (disposed || active || pending) return
    sync()
    const room = state.room
    if (!room || room.role === 'participant' || !room.can.includes('revokeInvite') ||
        !roomId.safeParse(id).success || !room.unusedInvites?.some(i => i.id === id)) { show({ room, error: invalid }); return }
    return startMutation('revoke', roomPath(room.id) + '/invites/' + id, undefined, room.revision, 'DELETE')
  }
  function retry() {
    if (disposed || active) return
    sync()
    if (pending) return mutate(pending)
    if (invite) return preview()
  }
  function resume(more = false) {
    if (disposed || active || pending) return
    sync()
    const cursor = more ? state.nextCursor : undefined, previous = more ? state.rooms ?? [] : []
    if (more && !cursor) return
    invite = undefined
    show({})
    return run('resume', async read => {
      const result = ownRooms.parse(await read('/v1/me/rooms' + (cursor ? '?cursor=' + cursor : ''), 200))
      if (result.nextCursor && result.nextCursor === cursor) throw new Failure(retryError)
      const rooms = [...previous, ...result.data.filter(r => !previous.some(p => p.id === r.id))]
      show({ rooms, nextCursor: result.nextCursor })
    })
  }
  function select(id: string) {
    if (disposed || active || pending || !roomId.safeParse(id).success) return
    sync(); invite = undefined; show({})
    return run('select', async read => {
      const room = roomResponse.parse(await read(roomPath(id), 200)).data
      if (room.id !== id) throw new Failure(retryError)
      show({ room })
    })
  }
  function dispose() { disposed = true; reset() }
  return { captureInvite, signIn, preview, create, accept, createInvite, revokeInvite, retry, resume, select, reset, dispose }
}
