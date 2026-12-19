import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSolanaRpcFromTransport } from '@solana/kit'
import { checkRegistryReceipt } from '../reader.mjs'

// Fixed §15 inputs and §16 bytes cross-checked against the compiled program.
// No writer helpers, generated IDL, reader codecs or network are used for fixtures.
const program = '3EKkiwNLWqoUbzFkPrmKbtUB4EweE6f4STzevYUmezeL'
const head = '8CEmzf7Dn4tKCD6N7oEKkQzFxQdpan2Pgevud7AGK7Mj'
const first = 'Pfzy1MmwYhQGkjJEVwq6k5ADXP5zuZkiGCYHXypdxBi'
const second = '4b9ZPB2thwu9Q16B5GPKnozxXLhuoSwkVu9nAYfd1SSc'
const headBytes = '6ae2c61047a26a5625729a9ec6f6dca7a1dd01aa12562dda3d13ffc69269526a'
const handle = '00000000000000000000000000000063'
const root1 = 'd212c6c209cffbb72de0c0fab6a922935a77a367bfdf013ff39553a5f184e11d'
const root2 = 'e3cae0b8f97b67be3f6cef79e2cfb1fe3615993195a55009708e391f17f1c1b0'
const checkpoint = { handle, head, version: 2, root: root2, minContextSlot: 40n }
const v1 = { version: 1, record: first, root: root1 }
const v2 = { version: 2, record: second, root: root2 }

function fixture() {
  return [
    Buffer.from('214ea8694f0659d301ff' + handle + '4d'.repeat(32) + '02000000' + root2 + '00', 'hex'),
    Buffer.from('fee975fc4ca6928bfe' + headBytes + '01000000' + '00'.repeat(32) + root1, 'hex'),
    Buffer.from('fee975fc4ca6928bff' + headBytes + '02000000' + root1 + root2, 'hex'),
  ]
}

function snapshot(bytes = fixture()) {
  return {
    context: { slot: 41 },
    value: bytes.map(data => ({
      owner: program, executable: false, lamports: 1_000_000, space: data.length,
      data: [data.toString('base64'), 'base64'],
    })),
  }
}

function local(result, expected = [head, first, second]) {
  const rpc = createSolanaRpcFromTransport(async ({ payload }) => {
    assert.equal(payload.method, 'getMultipleAccounts')
    return { jsonrpc: '2.0', id: payload.id, result }
  })
  return {
    getMultipleAccounts(addresses, config) {
      assert.deepEqual(addresses, expected)
      assert.deepEqual(config, { commitment: 'finalized', encoding: 'base64', minContextSlot: 40n })
      return rpc.getMultipleAccounts(addresses, config)
    },
  }
}

test('V14 v1 is current at its own checkpoint and cannot certify a more recent one', async () => {
  const bytes = fixture()
  bytes[0].writeUInt32LE(1, 58)
  Buffer.from(root1, 'hex').copy(bytes[0], 62)
  const pins = { ...checkpoint, version: 1, root: root1 }
  const rpc = local(snapshot(bytes.slice(0, 2)), [head, first])
  const result = await checkRegistryReceipt(rpc, pins, v1)
  assert.deepEqual(result, { current: true, version: 1, final: false, slot: 41n })
  await assert.rejects(checkRegistryReceipt(rpc, pins, v2), /receipt version/)
  await assert.rejects(checkRegistryReceipt(local(snapshot(bytes)), checkpoint, v1), /checkpoint/)
})

test('V14 v1 is valid history but only v2 is current, including after finalization', async () => {
  for (const status of [0, 1]) {
    const bytes = fixture()
    bytes[0][94] = status
    const rpc = local(snapshot(bytes))
    for (const receipt of [v1, v2]) {
      const result = await checkRegistryReceipt(rpc, checkpoint, receipt)
      assert.deepEqual(result, { current: receipt === v2, version: 2, final: status === 1, slot: 41n })
    }
  }
})

test('V14 rejects substituted addresses, malformed pins and forged receipts', async () => {
  for (const pins of [
    { head: first }, { handle: '00' }, { handle: '01'.repeat(16) }, { root: root1 },
    { version: 0 }, { version: 100 }, { version: 1.5 }, { minContextSlot: -1n },
  ]) {
    await assert.rejects(checkRegistryReceipt(local(snapshot()), { ...checkpoint, ...pins }, v2), /registry/i)
  }
  for (const change of [
    { record: first }, { root: root1 }, { root: 'zz'.repeat(32) },
    { version: 0 }, { version: 3 }, { version: '2' },
  ]) {
    await assert.rejects(checkRegistryReceipt(local(snapshot()), checkpoint, { ...v2, ...change }), /registry/i)
  }
})

for (const [name, index, offset] of [
  ['head discriminator', 0, 0], ['schema', 0, 8], ['head bump', 0, 9],
  ['handle', 0, 10], ['publisher', 0, 26], ['version', 0, 58], ['head root', 0, 62],
  ['status', 0, 94], ['record discriminator', 1, 0], ['record bump', 2, 8],
  ['linked head', 1, 9], ['record version', 2, 41], ['initial predecessor', 1, 45],
  ['broken predecessor', 2, 45], ['old root', 1, 77], ['current root', 2, 77],
]) {
  test('V14 rejects an invalid ' + name, async () => {
    const bytes = fixture()
    bytes[index][offset] ^= 2
    await assert.rejects(checkRegistryReceipt(local(snapshot(bytes)), checkpoint, v2), /registry/i)
  })
}

test('V14 rejects truncated, padded, zero and repeated records even with matching links', async () => {
  for (const mutate of [
    bytes => { bytes[0] = bytes[0].subarray(1) },
    bytes => { bytes[1] = Buffer.concat([bytes[1], Buffer.of(0)]) },
    bytes => { bytes[1].fill(0, 77); bytes[2].fill(0, 45, 77) },
    bytes => { bytes[2].copy(bytes[1], 77, 77); bytes[2].copy(bytes[2], 45, 77) },
  ]) {
    const bytes = fixture()
    mutate(bytes)
    await assert.rejects(checkRegistryReceipt(local(snapshot(bytes)), checkpoint, v2), /registry/i)
  }
})

test('V14 refuses missing, swapped, stale or untrusted finalized evidence', async () => {
  for (const mutate of [
    s => { s.context.slot = 39 }, s => { delete s.context.slot },
    s => { s.value[0].owner = first }, s => { s.value[2].owner = first },
    s => { s.value[1].lamports = 0 }, s => { s.value[1].executable = true }, s => { s.value[0].space = 91 },
    s => { s.value[1].data[1] = 'base58' }, s => { s.value[2].data[0] += '!' },
    s => { s.value[0] = null }, s => { s.value[1] = null }, s => { s.value.pop() },
    s => { [s.value[1], s.value[2]] = [s.value[2], s.value[1]] },
  ]) {
    const response = snapshot()
    mutate(response)
    await assert.rejects(checkRegistryReceipt(local(response), checkpoint, v2), /registry/i)
  }
  const offline = { getMultipleAccounts: () => ({ send: async () => { throw Error('offline') } }) }
  await assert.rejects(checkRegistryReceipt(offline, checkpoint, v1), /offline/)
})
