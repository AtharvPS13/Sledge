import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import { receipt, type Receipt } from '../contracts/index.ts'
import { buildTree, decodeRecord, encodeRecord } from './index.ts'

const roots = [
  'd212c6c209cffbb72de0c0fab6a922935a77a367bfdf013ff39553a5f184e11d',
  'e3cae0b8f97b67be3f6cef79e2cfb1fe3615993195a55009708e391f17f1c1b0',
]
const bytes = (value: string) => Buffer.from(value, 'base64url')
const id = (n: number) => Buffer.from(n.toString(16).padStart(32, '0'), 'hex').toString('base64url')
const handle = id(99)
const zero = Buffer.alloc(32).toString('base64url')
const edges = [4, 8, 6, 7, 10, 9, 2, 5, 1, 3].map((to, i) => [id(i + 1), id(to)] as const)
const initial = { handle, version: 1, previousRoot: zero, edges }
const repaired = [5, 8, 6, 0, 10, 9, 2, 7, 1, 3]
  .flatMap((to, i) => to ? [[id(i + 1), id(to)] as const] : [])

// Independent path reconstruction for the synthetic §15 examples.
function recover(w: Omit<Receipt, 'signature'>) {
  const hash = (data: Buffer) => crypto.createHash('sha256').update(data).digest()
  const version = Buffer.alloc(4)
  version.writeUInt32BE(w.version)
  let node = hash(Buffer.concat([Buffer.from('\x00SLEDGE1'), bytes(w.handle), version,
    bytes(w.giver), bytes(w.receiver), bytes(w.salt)]))
  for (const [level, sibling] of w.siblings.entries()) {
    const pair = w.index & (1 << level) ? [bytes(sibling), node] : [node, bytes(sibling)]
    node = hash(Buffer.concat([Buffer.of(1), ...pair]))
  }
  return node.toString('base64url')
}

test('§15 roots, public tuples and all 19 directed paths match the frozen draws', t => {
  let previousRoot = zero
  for (const [i, rows] of [edges, repaired].entries()) {
    const version = i + 1
    let next = 0
    const rng = t.mock.method(crypto, 'randomBytes', (size: number) => {
      assert.equal(size, 32)
      const giver = bytes(rows[next++][0])[15]
      return crypto.createHash('sha256').update(Buffer.of(version, giver)).digest()
    })
    const { job, witnesses } = buildTree({ handle, version, previousRoot, edges: rows.toReversed() })
    rng.mock.restore()
    assert.equal(next, rows.length)
    const root = Buffer.from(roots[i], 'hex').toString('base64url')
    assert.deepEqual(job, { handle, version, previousRoot, root })
    const record = ['SLEDGE1', '0'.repeat(30) + '63', '0000000' + version,
      roots[i - 1] ?? '0'.repeat(64), roots[i]].join(':')
    assert.equal(encodeRecord(job), record)
    assert.deepEqual(decodeRecord(record), job)
    assert.equal(witnesses.length, rows.length)
    for (const [index, w] of witnesses.entries()) {
      assert.equal(w.index, index)
      assert.deepEqual([w.giver, w.receiver], rows[index])
      assert.equal(w.siblings.length, 4)
      assert.equal(w.previousRoot, previousRoot)
      assert.equal(w.root, root)
      assert.ok(!('signature' in w))
      receipt.parse({ ...w, signature: '1'.repeat(64) })
      assert.equal(recover(w), root)
      assert.notEqual(recover({ ...w, receiver: id(bytes(w.receiver)[15] + 1) }), root)
      assert.notEqual(recover({ ...w, index: index ^ 1 }), root)
      if (i === 0) assert.notEqual(recover(w), Buffer.from(roots[1], 'hex').toString('base64url'))
    }
    previousRoot = root
  }
})

test('live salts rotate across draws and unchanged edges on repair', () => {
  const first = buildTree(initial)
  const separateDraw = buildTree(initial)
  const second = buildTree({ handle, version: 2, previousRoot: first.job.root, edges: repaired })
  const all = [...first.witnesses, ...separateDraw.witnesses, ...second.witnesses]
  assert.equal(new Set(all.map(w => w.salt)).size, 29)
  for (const w of all) {
    assert.equal(bytes(w.salt).length, 32)
    assert.equal(recover(w), w.root)
  }
})

function cycle(n: number) {
  const ids = Array.from({ length: n }, (_, i) => Buffer.alloc(16, 23 * i).toString('base64url'))
  return ids.map((from, i) => [from, ids[(i + 1) % n]] as const)
}

test('unsigned raw byte order at both room limits, including high-bit identifiers', () => {
  for (const n of [4, 12]) {
    const rows = cycle(n)
    const { witnesses } = buildTree({ ...initial, edges: rows.toReversed() })
    assert.deepEqual(witnesses.map(w => w.giver), rows.map(([giver]) => giver))
    for (const w of witnesses) assert.equal(recover(w), w.root)
  }
})

test('reject malformed trees before committing any private data', () => {
  const bad = [
    { wish: 'private' }, { salt: zero }, { version: 0 }, { version: 2 }, { version: 1.5 },
    { version: 2 ** 32 }, { version: '1' }, { previousRoot: 'x' }, { previousRoot: 'B'.repeat(42) + 'A' },
    { handle: handle + '=' }, { handle: handle.slice(0, -1) + 'B' }, { handle: zero },
    { edges: cycle(3) }, { edges: cycle(13) }, { edges: [...edges, edges[0]] },
    ...[[id(1), id(1)], [id(1), id(8)], [id(1), id(20)], [id(1), handle + '='],
      [id(1), id(4), 'wish'], [zero, id(4)]].map(pair => ({ edges: [pair, ...edges.slice(1)] })),
  ]
  for (const patch of bad) {
    assert.throws(() => buildTree({ ...initial, ...patch } as typeof initial))
  }
})

test('a public handle cannot expose a seat and arrays cannot carry extra fields', () => {
  assert.throws(() => buildTree({ ...initial, handle: id(2) }))
  assert.throws(() => buildTree({ ...initial, edges: Object.assign([...edges], { wish: 'private' }) }))
  const pair = Object.assign([id(1), id(4)] as const, { salt: zero })
  assert.throws(() => buildTree({ ...initial, edges: [pair, ...edges.slice(1)] }))
})

test('only canonical public fields and exact lowercase ASCII records are accepted', () => {
  const job = { handle, version: 0xffffffff, previousRoot: Buffer.alloc(32, 1).toString('base64url'),
    root: Buffer.alloc(32, 255).toString('base64url') }
  const record = encodeRecord(job)
  assert.equal(record.length, 179)
  assert.deepEqual(decodeRecord(record), job)
  for (const value of [record.toUpperCase(), record + '\n', record + ':private', record.slice(1),
    record.replace('SLEDGE1', 'SLEDGE2'), record.replace(':ffffffff:', ':00000000:'),
    record.replace(':ffffffff:', ':00000001:'), record.replace(':ffffffff:', ':100000000:')]) {
    assert.throws(() => decodeRecord(value))
  }
  for (const patch of [{ giver: id(1) }, { witnesses: [] }, { wish: 'private' }, { root: zero + '=' },
    { root: zero.slice(0, -1) + 'B' }, { previousRoot: zero }, { version: 2 ** 32 }]) {
    assert.throws(() => encodeRecord({ ...job, ...patch }))
  }
})
