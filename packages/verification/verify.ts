import { pins, receipt, type Pins, type Receipt } from '../contracts/index.ts'

export type Binding = {
  pins: Pins
  mode: Receipt['mode']
  self: string
  recipient: string
  roster: readonly string[]
  version: number
  currentVersion: number
  root?: string
  previousRoot?: string
}

// Supplied by the independently configured transaction reader, never by the receipt.
export type FinalizedMemo = Omit<Pins, 'handle'> & {
  signature: string
  record: string
  finalized: boolean
  success: boolean
}
type ReadMemo = (signature: string) => Promise<FinalizedMemo | 'mismatch' | null>
export type Verdict = 'included' | 'historical' | 'mismatch' | 'unavailable'

function bytes(value: string) {
  const raw = atob(value.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(raw, char => char.charCodeAt(0))
}

function hex(data: Uint8Array) {
  return Array.from(data, byte => byte.toString(16).padStart(2, '0')).join('')
}

async function hash(domain: number, ...fields: Uint8Array[]) {
  const input = Uint8Array.of(domain, ...fields.flatMap(field => [...field]))
  return new Uint8Array(await crypto.subtle.digest('SHA-256', input))
}

async function reconstruct(w: Receipt) {
  const version = new Uint8Array(4)
  new DataView(version.buffer).setUint32(0, w.version, false)
  let node = await hash(0, new TextEncoder().encode('SLEDGE1'), bytes(w.handle), version,
    bytes(w.giver), bytes(w.receiver), bytes(w.salt))
  for (const [level, encoded] of w.siblings.entries()) {
    const sibling = bytes(encoded)
    node = w.index & (1 << level) ? await hash(1, sibling, node) : await hash(1, node, sibling)
  }
  return hex(node)
}

function bound(w: Receipt, expected: Binding) {
  const { roster, version, currentVersion, root, previousRoot } = expected
  if (expected.mode !== w.mode || expected.self !== w.giver || expected.recipient !== w.receiver ||
      version !== w.version || !receipt.shape.version.safeParse(currentVersion).success ||
      version > currentVersion || (root !== undefined && root !== w.root) ||
      (previousRoot !== undefined && previousRoot !== w.previousRoot)) return false

  if (!Array.isArray(roster) || roster.length < 4 || roster.length > 12 ||
      new Set(roster).size !== roster.length || roster.includes(w.handle) || !roster.includes(w.receiver) ||
      !Array.from(roster).every(id => receipt.shape.giver.safeParse(id).success)) return false
  // Fixed-width lowercase hex has the same order as unsigned bytes.
  return roster.map(id => hex(bytes(id))).sort()[w.index] === hex(bytes(w.giver))
}

export async function verifyReceipt(value: unknown, expected: Binding, readMemo: ReadMemo): Promise<Verdict> {
  const parsed = receipt.safeParse(value)
  const trusted = pins.safeParse(expected?.pins)
  if (!parsed.success || !trusted.success) return 'mismatch'
  const w = parsed.data
  const pin = trusted.data
  if (pin.handle !== w.handle || !bound(w, expected)) return 'mismatch'
  const historical = w.version < expected.currentVersion

  let memo
  try {
    if (await reconstruct(w) !== hex(bytes(w.root))) return 'mismatch'
    memo = await readMemo(w.signature)
  } catch {
    return 'unavailable'
  }
  if (memo === 'mismatch') return 'mismatch'
  if (!memo || memo.finalized === false) return 'unavailable'
  const record = ['SLEDGE1', hex(bytes(w.handle)), w.version.toString(16).padStart(8, '0'),
    hex(bytes(w.previousRoot)), hex(bytes(w.root))].join(':')
  if (memo.finalized !== true || memo.success !== true || memo.signature !== w.signature ||
      memo.network !== pin.network || memo.genesis !== pin.genesis || memo.program !== pin.program ||
      memo.publisher !== pin.publisher || memo.record !== record) return 'mismatch'
  return historical ? 'historical' : 'included'
}
