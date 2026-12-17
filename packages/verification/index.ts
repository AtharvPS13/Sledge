import crypto from 'node:crypto'
import type { Receipt } from '../contracts/index.ts'

type Header = Pick<Receipt, 'handle' | 'version' | 'previousRoot'>
export type PublicJob = Header & { root: string }
export type Witness = Omit<Receipt, 'signature'>
type Draw = Header & { edges: readonly (readonly [string, string])[] }

function check(ok: boolean) {
  if (!ok) throw new TypeError('Invalid SLEDGE1 input')
}

function decode(value: string, size: number) {
  check(typeof value === 'string' && value.length === Math.ceil(size * 4 / 3))
  const bytes = Buffer.from(value, 'base64url')
  check(bytes.length === size && bytes.toString('base64url') === value)
  return bytes
}

function header(input: Header, field: 'root' | 'edges') {
  const keys = Object.keys(input)
  check(keys.length === 4 && ['handle', 'version', 'previousRoot', field].every(k => keys.includes(k)))
  const { handle, version, previousRoot } = input
  check(Number.isInteger(version) && version > 0 && version <= 0xffffffff)
  const predecessor = decode(previousRoot, 32)
  check((version === 1) === predecessor.equals(Buffer.alloc(32)))
  const number = Buffer.alloc(4)
  number.writeUInt32BE(version)
  return [decode(handle, 16), number, predecessor]
}

export function encodeRecord(job: PublicJob) {
  const fields = [...header(job, 'root'), decode(job.root, 32)]
  return 'SLEDGE1:' + fields.map(field => field.toString('hex')).join(':')
}

export function decodeRecord(record: string): PublicJob {
  check(typeof record === 'string' && record.length === 179 &&
    /^SLEDGE1:[0-9a-f]{32}:[0-9a-f]{8}:[0-9a-f]{64}:[0-9a-f]{64}$/.test(record))
  const [, handle, version, previousRoot, root] = record.split(':')
  const fromHex = (value: string) => Buffer.from(value, 'hex').toString('base64url')
  const job = { handle: fromHex(handle), version: Number.parseInt(version, 16),
    previousRoot: fromHex(previousRoot), root: fromHex(root) }
  header(job, 'root')
  return job
}

function hash(domain: number, ...parts: Buffer[]) {
  return crypto.createHash('sha256').update(Buffer.concat([Buffer.of(domain), ...parts])).digest()
}

export function buildTree(input: Draw) {
  const [room, number] = header(input, 'edges')
  const { handle, version, previousRoot, edges } = input
  check(Array.isArray(edges) && edges.length >= 4 && edges.length <= 12 &&
    Object.keys(edges).length === edges.length)
  const rows = Array.from(edges, pair => {
    check(Array.isArray(pair) && pair.length === 2 && Object.keys(pair).length === 2)
    const [giver, receiver] = pair
    check(giver !== receiver)
    return { giver, receiver, from: decode(giver, 16), to: decode(receiver, 16) }
  }).sort((a, b) => Buffer.compare(a.from, b.from))
  const givers = new Set(rows.map(row => row.giver))
  check(!givers.has(handle) && givers.size === rows.length)
  check(new Set(rows.map(row => row.receiver)).size === rows.length)
  check(rows.every(row => givers.has(row.receiver)))

  const prefix = Buffer.concat([Buffer.from('SLEDGE1'), room, number])
  const salts = rows.map(() => crypto.randomBytes(32))
  const leaves = rows.map(({ from, to }, i) => hash(0, prefix, from, to, salts[i]))
  for (let i = leaves.length; i < 16; i++) leaves.push(hash(2, prefix, Buffer.of(i)))

  const levels = [leaves]
  for (let depth = 0; depth < 4; depth++) {
    const level = levels[depth]
    const parents = []
    for (let i = 0; i < level.length; i += 2) parents.push(hash(1, level[i], level[i + 1]))
    levels.push(parents)
  }

  const root = levels[4][0].toString('base64url')
  const job = { handle, version, previousRoot, root }
  const witnesses: Witness[] = rows.map(({ giver, receiver }, index) => ({
    ...job, format: 'SLEDGE1', mode: 'solana-devnet-memo', giver, receiver, index,
    salt: salts[index].toString('base64url'),
    siblings: levels.slice(0, 4).map((level, d) => level[(index >> d) ^ 1].toString('base64url')),
  }))
  return { job, witnesses }
}
