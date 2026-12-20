import { z } from 'zod'

// Browser parsing must work without generating or probing executable code.
if (typeof document !== 'undefined') z.config({ jitless: true })

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)
const version = z.int().min(1).max(0xffffffff)
const timestamp = z.iso.datetime()
const phase = z.enum(['open', 'confirming', 'pending', 'active', 'repairing', 'hold', 'closed', 'expired'])
const alias = z.strictObject({ seat: id, display: z.string().min(1).max(32) })
const wish = z.array(z.string().min(1).max(100)).max(3)
const notice = z.strictObject({
  id, type: z.enum(['READY', 'CHECK_AGAIN', 'UNCHANGED', 'HOLD', 'SENT', 'CLOSED', 'REPORT_RECEIVED']),
  version: version.nullable(), createdAt: timestamp, requiresAck: z.boolean(),
}).nullable()
const self = z.strictObject({ seat: id, ready: z.boolean(), notice })
const metadata = { revision: z.int().nonnegative(), activeVersion: version.nullable() }
const envelope = { ...metadata, serverTime: timestamp }
// Fixed-width unpadded base64url, including zero unused bits in the last character.
const bytes16 = z.string().regex(/^[A-Za-z0-9_-]{21}[AQgw]$/)
const digest = z.string().regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/)
const publicKey = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
const memoMode = z.literal('solana-devnet-memo')
const mode = z.union([z.literal('server-only'), memoMode])
export const devnetGenesis = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export const devnetMemoProgram = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
export const pins = z.strictObject({
  handle: bytes16, network: z.literal('devnet'), genesis: publicKey, publisher: publicKey,
  program: z.literal(devnetMemoProgram),
})
export type Pins = z.infer<typeof pins>

const roomFields = z.strictObject({
  ...metadata, id, title: z.string().min(1).max(60), phase, epoch: z.int().nonnegative(),
  closeReason: z.enum(['complete', 'incomplete']).optional(),
  budgetINR: z.int().min(0).max(100000), joinBy: timestamp, confirmBy: timestamp.optional(), sendBy: timestamp, openAt: timestamp,
  giftMode: z.enum(['bought', 'handmade', 'digital', 'either']),
  mode, pins: pins.optional(),
  summary: z.strictObject({ active: z.int().min(0).max(12), ready: z.int().min(0).max(12) })
    .refine(s => s.ready <= s.active),
})

function validRoom(r: z.infer<typeof roomFields>) {
  return (r.mode === memoMode.value) === (r.pins !== undefined) &&
    (r.phase !== 'active' || r.activeVersion !== null) &&
    (!r.closeReason || (r.phase === 'closed' && (r.closeReason !== 'complete' || r.activeVersion !== null))) &&
    (!r.confirmBy || (r.phase === 'confirming' && Date.parse(r.confirmBy) <= Date.parse(r.sendBy))) &&
    Date.parse(r.joinBy) < Date.parse(r.sendBy) && Date.parse(r.sendBy) <= Date.parse(r.openAt)
}

const hostActions = ['createInvite', 'revokeInvite', 'freeze', 'draw', 'close'] as const
const playerActions = ['saveCard', 'ready', 'open', 'received'] as const
const sharedActions = ['leave', 'report', 'retry'] as const

export const hostRoom = roomFields.extend({
  role: z.enum(['playing-host', 'non-playing-host']),
  self: self.extend({ seat: id.nullable() }),
  readiness: z.array(alias.extend({ ready: z.boolean() })).max(12).optional(),
  unusedInvites: z.array(z.strictObject({ id, expiresAt: timestamp })).max(12).optional(),
  can: z.array(z.enum([...hostActions, ...sharedActions])),
}).refine(validRoom).refine(r => (r.role === 'playing-host') === (r.self.seat !== null))

export const incoming = z.strictObject({ version, incomingRef: id })
export const playerRoom = roomFields.extend({
  role: z.literal('participant'), self,
  roster: z.array(alias).max(11).optional(),
  ownDraft: z.strictObject({ wish, avoidSeatIds: z.array(id).max(11) }).optional(),
  incoming: incoming.optional(),
  can: z.array(z.enum([...playerActions, ...sharedActions])),
}).refine(validRoom).refine(r => {
  if (r.can.includes('open') && r.phase !== 'active') return false
  if (r.incoming && (r.phase !== 'active' || r.incoming.version !== r.activeVersion)) return false
  if (r.can.includes('received') && !r.incoming) return false
  if ((r.roster || r.ownDraft) && r.phase !== 'open' && r.phase !== 'confirming') return false
  const peers = new Set(r.roster?.map(row => row.seat))
  return !peers.has(r.self.seat) && peers.size === (r.roster?.length ?? 0) &&
    (!r.ownDraft || r.ownDraft.avoidSeatIds.every(seat => peers.has(seat)))
})

export const roomResponse = z.strictObject({
  ...envelope, data: z.discriminatedUnion('role', [hostRoom, playerRoom]),
}).refine(r => r.revision === r.data.revision && r.activeVersion === r.data.activeVersion)

export type RoomVM = z.infer<typeof roomResponse>['data']

// Entry endpoints return these exact projections, never a private invitation row.
export const roomId = id
export const inviteToken = digest
const giftMode = roomFields.shape.giftMode
const termsDates = { joinBy: timestamp, sendBy: timestamp, openAt: timestamp }
const validDates = (v: { joinBy: string, sendBy: string, openAt: string }) =>
  Date.parse(v.joinBy) + 7_200_000 <= Date.parse(v.sendBy) && Date.parse(v.sendBy) <= Date.parse(v.openAt)

// Validate new submissions only. Older room text remains readable as ordinary text.
const plainText = (max: number) => z.string().trim().min(1).max(max, { abort: true })
  .refine(s => !/[<>\p{Cc}\p{Cs}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(s) &&
    /[^\s\p{Default_Ignorable_Code_Point}]/u.test(s))
const privateText = (max: number) => plainText(max)
  .refine(s => !/(?:https?:\/\/|www\.|\S+@\S+)|(?:\d[\s().+-]*){7,}/i.test(s))

// Keep the pass's grapheme limit independent of the room alias's wire length.
export function isNameText(value: string) {
  const name = value.normalize('NFKC')
  return /[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(name) &&
    /^[\p{L}\p{M}\p{N}\p{Zs}\p{Pd}\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200c\u200d_.'’·・]+$/u.test(name)
}
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
export const passengerStyle = z.strictObject({
  name: z.string().max(1024).trim().normalize('NFC').refine(isNameText)
    .refine(value => [...graphemes.segment(value)].length <= 32),
  portrait: z.enum(['Pine conductor', 'Holly reader', 'Snowy owl', 'Fox in a scarf', 'Winter elf']),
  scarf: z.enum(['Cranberry', 'Spruce', 'Marigold', 'Blueberry', 'Plum', 'Rose']),
  sky: z.enum(['Dawn', 'Twilight', 'Frost']),
  hat: z.enum(['Classic', 'Bobble', 'Crown']),
  glasses: z.enum(['Natural', 'Round', 'Goggles']),
  knit: z.enum(['Ribbed', 'Stripes', 'Solid']),
})
export const passengerRecord = passengerStyle.extend({
  changes: z.int().min(0).max(2), revision: version,
})
export const passengerAccount = z.strictObject({
  pass: passengerRecord.nullable(),
  club: z.enum(['host', 'member', 'reviewer']).nullable(),
})
export const roomTitle = plainText(60)
export const createRoomTerms = z.strictObject({
  title: roomTitle, budgetINR: roomFields.shape.budgetINR,
  ...termsDates, plays: z.boolean(), giftMode, settlement: mode,
}).refine(validDates)
export const inviteAlias = privateText(32).refine(isNameText)
export const wishIdea = privateText(100)
export const inviteOffer = z.strictObject({
  id, title: roomFields.shape.title, budgetINR: roomFields.shape.budgetINR,
  ...termsDates, giftMode, mode, termsDigest: digest, revision: metadata.revision, pins: pins.optional(),
}).refine(validDates).refine(v => (v.mode === memoMode.value) === (v.pins !== undefined))
export const ownRooms = z.strictObject({
  data: z.array(z.discriminatedUnion('role', [hostRoom, playerRoom])).max(25), nextCursor: id.nullable(),
}).refine(v => new Set(v.data.map(r => r.id)).size === v.data.length)
export const inviteResult = z.union([
  z.strictObject({ room: roomResponse, invite: z.strictObject({ id, token: inviteToken, expiresAt: timestamp }) }),
  z.strictObject({ room: roomResponse, reissue: z.literal(true) }),
])
export const inviteEmail = plainText(254).toLowerCase().max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).refine(s => !/\p{Default_Ignorable_Code_Point}/u.test(s))
export type CreateRoomTerms = z.input<typeof createRoomTerms>
export type InviteOffer = z.output<typeof inviteOffer>

const letterActions = ['hide', 'check', 'ack', 'reserve', 'bought', 'sent'] as const
export const intent = z.enum([
  ...hostActions, ...playerActions, ...sharedActions, ...letterActions,
  'create', 'preview', 'accept', 'decline', 'recover', 'deleteAccount', 'signIn', 'signOut',
])
export type Intent = z.infer<typeof intent>

const openLetter = z.strictObject({
  kind: z.literal('open'), version, assignmentId: id, recipient: alias.extend({ wish }),
  progress: z.enum(['opened', 'acknowledged', 'reserved', 'bought', 'sent', 'received']),
  needsAck: z.boolean(), verification: z.enum(['serverOnly', 'checking', 'included', 'unavailable']),
  can: z.array(z.enum(letterActions)),
}).refine(r => !r.can.includes('reserve') || (!r.needsAck && r.progress === 'acknowledged' &&
  (r.verification === 'serverOnly' || r.verification === 'included')))

export const assignment = z.discriminatedUnion('kind', [
  openLetter,
  z.strictObject({ kind: z.literal('sealed'), action: z.literal('open') }),
  z.strictObject({ kind: z.enum(['paused', 'stale', 'gone']), action: z.literal('retry') }),
])
export type AssignmentVM = z.infer<typeof assignment>
export const assignmentResponse = z.strictObject({ ...envelope, data: assignment })
  .refine(r => r.data.kind !== 'open' || r.data.version === r.activeVersion)

export const pendingResponse = z.strictObject({
  operationId: id, phase: z.enum(['pending', 'repairing']), pollAfterMs: z.int().positive(),
})

export const errorResponse = z.strictObject({
  error: z.strictObject({
    code: z.enum(['INVALID', 'UNAUTHENTICATED', 'FORBIDDEN', 'UNAVAILABLE', 'STALE', 'LOCKED',
      'KEY_REUSED', 'PAUSED', 'EXPIRED', 'INFEASIBLE', 'RATE_LIMITED', 'RETRY']),
    action: z.enum(['retry', 'signIn', 'refresh', 'edit', 'recover']),
    retryAfterMs: z.int().nonnegative().optional(),
  }),
  requestId: id,
})

const edge = { assignmentId: id, version }
const currentEdge = z.strictObject({ ...edge, giver: id, phase, mode })
const access = z.strictObject({ ...edge, viewer: id, opened: z.boolean(), active: z.boolean() })

// Both arguments must come from server state for the same room, never request fields.
export function canReadReceipt(current: z.infer<typeof currentEdge>, facts: z.infer<typeof access>) {
  return currentEdge.safeParse(current).success && access.safeParse(facts).success &&
    current.phase === 'active' && current.mode === memoMode.value &&
    facts.active && facts.opened && facts.viewer === current.giver &&
    facts.version === current.version && facts.assignmentId === current.assignmentId
}

export const receipt = z.strictObject({
  format: z.literal('SLEDGE1'), mode: memoMode, handle: bytes16, version,
  giver: bytes16, receiver: bytes16, salt: digest, index: z.int().min(0).max(11),
  siblings: z.array(digest).length(4), root: digest, previousRoot: digest,
  signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/),
}).refine(r => r.giver !== r.receiver && (r.version === 1) === (r.previousRoot === 'A'.repeat(43)))
export type Receipt = z.infer<typeof receipt>
export const receiptResponse = z.strictObject({ ...envelope, data: receipt,
  roster: z.array(bytes16).min(4).max(12).refine(ids => new Set(ids).size === ids.length).optional(),
})
  .refine(r => r.data.version === r.activeVersion)
