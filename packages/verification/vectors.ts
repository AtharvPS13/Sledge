// Synthetic §15 data for tests only.
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { TestContext } from 'node:test'
import { buildTree } from './index.ts'

export const roots = [
  'd212c6c209cffbb72de0c0fab6a922935a77a367bfdf013ff39553a5f184e11d',
  'e3cae0b8f97b67be3f6cef79e2cfb1fe3615993195a55009708e391f17f1c1b0',
]
export const bytes = (value: string) => Buffer.from(value, 'base64url')
export const id = (n: number) => Buffer.from(n.toString(16).padStart(32, '0'), 'hex').toString('base64url')
export const handle = id(99)
export const zero = Buffer.alloc(32).toString('base64url')
export const edges = [4, 8, 6, 7, 10, 9, 2, 5, 1, 3].map((to, i) => [id(i + 1), id(to)] as const)
export const initial = { handle, version: 1, previousRoot: zero, edges }
export const repaired = [5, 8, 6, 0, 10, 9, 2, 7, 1, 3]
  .flatMap((to, i) => to ? [[id(i + 1), id(to)] as const] : [])

export function vector(t: TestContext, version: number) {
  const rows = version === 1 ? edges : repaired
  const previousRoot = version === 1 ? zero : Buffer.from(roots[0], 'hex').toString('base64url')
  let next = 0
  const rng = t.mock.method(crypto, 'randomBytes', (size: number) => {
    assert.equal(size, 32)
    const giver = bytes(rows[next++][0])[15]
    return crypto.createHash('sha256').update(Buffer.of(version, giver)).digest()
  })
  const { job, witnesses } = buildTree({ handle, version, previousRoot, edges: rows.toReversed() })
  rng.mock.restore()
  assert.equal(next, rows.length)
  return { job, witnesses }
}
