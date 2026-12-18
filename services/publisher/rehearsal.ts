// Test-only §14 oracle. Never send the roster, assignments or witnesses to the publisher.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { Pins } from '../../packages/contracts/index.ts'
import { buildTree, encodeRecord } from '../../packages/verification/index.ts'
import { verifyReceipt, type FinalizedMemo } from '../../packages/verification/verify.ts'

export function rehearsal() {
  const handle = randomBytes(16).toString('base64url')
  const seats = Array.from({ length: 10 }, () => randomBytes(16).toString('base64url'))
  function snapshot(version: number, previousRoot: string, targets: number[]) {
    const edges = targets.flatMap((to, i) => to ? [[seats[i], seats[to - 1]] as const] : [])
    return { edges, ...buildTree({ handle, version, previousRoot, edges }) }
  }
  const first = snapshot(1, Buffer.alloc(32).toString('base64url'), [4,8,6,7,10,9,2,5,1,3])
  const second = snapshot(2, first.job.root, [5,8,6,0,10,9,2,7,1,3])
  return [first, second] as const
}

export async function verifyRehearsal(pair: ReturnType<typeof rehearsal>, pins: Pins,
  records: readonly [FinalizedMemo, FinalizedMemo]) {
  assert.ok(pair[1].job.previousRoot === pair[0].job.root)
  for (const [index, { edges, witnesses, job }] of pair.entries()) {
    const memo = records[index]
    assert.ok(job.version === index + 1 && job.handle === pins.handle && encodeRecord(job) === memo.record)
    assert.equal(edges.length, 10 - index)
    const roster = edges.map(([giver]) => giver)
    for (const [self, recipient] of edges) {
      const witness = witnesses.find(w => w.giver === self)
      assert.ok(witness)
      const receipt = { ...witness, signature: memo.signature }
      const expected = { ...job, pins, mode: witness.mode, self, recipient, roster, currentVersion: job.version }
      const read = async (id: string) => id === memo.signature ? memo : null
      assert.equal(await verifyReceipt(receipt, expected, read), 'included')
      if (index === 0) {
        const later = { ...expected, currentVersion: 2 }
        assert.equal(await verifyReceipt(receipt, later, read), 'historical')
        assert.equal(await verifyReceipt(receipt, { ...later, version: 2 }, read), 'mismatch')
      }
    }
  }
}
