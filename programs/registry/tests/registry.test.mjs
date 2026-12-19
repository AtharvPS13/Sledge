import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { checkRegistryReceipt } from '../reader.mjs'
import { createSolanaRpcFromTransport, AccountRole as role, appendTransactionMessageInstructions, compileTransaction,
  getBase64EncodedWireTransaction, setTransactionMessageLifetimeUsingBlockhash,
  createTransactionMessage, getAddressEncoder, getProgramDerivedAddress, setTransactionMessageFeePayer,
} from '@solana/kit'
import { LiteSVM, FailedTransactionMetadata } from 'litesvm'

const binary = readFileSync(new URL('../target/sbpf-solana-solana/release/sledge_registry.so', import.meta.url))
const programAddress = '3EKkiwNLWqoUbzFkPrmKbtUB4EweE6f4STzevYUmezeL'
const publisher = '6Ckm2BrnXxsSjyG5b17kQQRjoECVrts92RKXVGT8XeqS'
const payer = '4vJ9JU1bJJE96FWSJKvHsmmFADCg4gpZQff4P3bkLKi'
const system = '11111111111111111111111111111111'
const zero = Buffer.alloc(32)
// Synthetic handle and roots from specs/proposal.md §15. No private data or keypairs.
const handle = Buffer.from('00000000000000000000000000000063', 'hex')
const root1 = Buffer.from('d212c6c209cffbb72de0c0fab6a922935a77a367bfdf013ff39553a5f184e11d', 'hex')
const bytes = address => getAddressEncoder().encode(address)
const u32 = n => { const out = Buffer.alloc(4); out.writeUInt32LE(n); return out }
const disc = name => createHash('sha256').update(name).digest().subarray(0, 8)
const derive = (...seeds) => getProgramDerivedAddress({ programAddress, seeds })
const [head, headBump] = await derive('sledge', bytes(publisher), handle)
const revision = (v, address = head) => derive('revision', bytes(address), u32(v))
const [first, firstBump] = await revision(1)
const [second, secondBump] = await revision(2)

function sandbox() {
  // Unsigned local fixtures. Preserve Solana signer flags, but never request wallet signatures.
  // Disable the VM's tx cache so replays reach the program itself.
  const svm = new LiteSVM().withSigverify(false).withTransactionHistory(0n)
  svm.addProgram(programAddress, binary)
  svm.setAccount({ address: payer, lamports: 1_000_000_000n, programAddress: system,
    executable: false, data: new Uint8Array() })
  return svm
}

function instruction(name, args, accounts) {
  return { programAddress, accounts, data: Buffer.concat([disc('global:' + name), ...args]) }
}

function message(instructions) {
  const base = setTransactionMessageFeePayer(payer, createTransactionMessage({ version: 0 }))
  return appendTransactionMessageInstructions(instructions, base)
}

function transaction(svm, ix) {
  return compileTransaction(svm.setTransactionMessageLifetimeUsingLatestBlockhash(message([ix])))
}

function invoke(svm, ix) {
  return svm.sendTransaction(transaction(svm, ix))
}

function initIx({ authority = publisher, signed = true, h = head, record = first, root = root1 } = {}) {
  return instruction('initialize', [handle, root], [
    { address: payer, role: role.WRITABLE_SIGNER },
    { address: authority, role: signed ? role.READONLY_SIGNER : role.READONLY },
    { address: h, role: role.WRITABLE }, { address: record, role: role.WRITABLE },
    { address: system, role: role.READONLY },
  ])
}

function initialize(svm, options) {
  return invoke(svm, initIx(options))
}

function success(result) {
  if (result instanceof FailedTransactionMetadata) assert.fail(result.meta().logs().join('\n'))
}

function failure(result, name) {
  assert.ok(result instanceof FailedTransactionMetadata)
  assert.ok(result.meta().logs().includes('Program log: Instruction: ' + name))
}

function account(svm, address, expected) {
  const value = svm.getAccount(address)
  assert.ok(value.exists)
  assert.equal(value.programAddress, programAddress)
  assert.deepEqual(Buffer.from(value.data), expected)
}

function expectHead(svm, version, root, status = 0) {
  account(svm, head, Buffer.concat([disc('account:Head'), Buffer.of(1, headBump), handle,
    bytes(publisher), u32(version), root, Buffer.of(status)]))
}

function expectFirst(svm) {
  account(svm, first, Buffer.concat([disc('account:Record'), Buffer.of(firstBump), bytes(head),
    u32(1), zero, root1]))
}

test('V12 creates exactly the canonical 95-byte head and 109-byte v1 record', () => {
  const svm = sandbox()
  success(initialize(svm))
  expectHead(svm, 1, root1)
  expectFirst(svm)
  assert.equal(svm.getProgramAccounts(programAddress).length, 2)
})

test('V12 refuses reinitialization and leaves the original receipt intact', () => {
  const svm = sandbox()
  success(initialize(svm))
  failure(initialize(svm, { root: Buffer.alloc(32, 5) }), 'Initialize')
  expectHead(svm, 1, root1)
  expectFirst(svm)
})

const [otherHead] = await derive('sledge', bytes(payer), handle)
const [otherRecord] = await revision(1, otherHead)
const invalid = [
  ['wrong signer with its own canonical accounts', { authority: payer, h: otherHead, record: otherRecord }],
  ['unsigned authority', { signed: false }],
  ['substituted head', { h: otherHead }],
  ['substituted record', { record: second }],
  ['zero root', { root: zero }],
]
for (const [label, change] of invalid) {
  test('V12 rejects ' + label + ' without partial writes', () => {
    const svm = sandbox()
    failure(initialize(svm, change), 'Initialize')
    assert.deepEqual(svm.getProgramAccounts(programAddress), [])
  })
}

// The validator is started with the compiled binary in a temporary genesis ledger.
// It only receives unsigned simulations on loopback. No transaction is broadcast.
async function rpc(method, params = []) {
  const response = await fetch('http://127.0.0.1:18899', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    redirect: 'error', signal: AbortSignal.timeout(10000),
  })
  const { result, error } = await response.json()
  assert.equal(error, undefined, JSON.stringify(error))
  return result.value
}

async function simulate(instructions, addresses) {
  const lifetime = await rpc('getLatestBlockhash', [{ commitment: 'processed' }])
  const tx = compileTransaction(setTransactionMessageLifetimeUsingBlockhash(lifetime, message(instructions)))
  return rpc('simulateTransaction', [getBase64EncodedWireTransaction(tx), {
    commitment: 'processed', encoding: 'base64', sigVerify: false, accounts: { encoding: 'base64', addresses },
  }])
}

test('V12 on the local validator accepts only canonical initialization', async () => {
  const result = await simulate([initIx()], [head, first])
  assert.equal(result.err, null, JSON.stringify(result.logs))
  const svm = sandbox()
  success(initialize(svm))
  for (const [index, address] of [head, first].entries()) {
    assert.equal(result.accounts[index].owner, programAddress)
    assert.deepEqual(Buffer.from(result.accounts[index].data[0], 'base64'), Buffer.from(svm.getAccount(address).data))
  }
  for (const [label, change] of invalid) {
    const response = await simulate([initIx(change)], [head, first])
    assert.equal(response.err?.InstructionError?.[0], 0, label + JSON.stringify(response.logs))
    assert.ok(response.accounts?.every(account => account === null), label)
    assert.ok(response.logs.some(line => line.includes('Instruction: Initialize')), label)
  }
  const replay = await simulate([initIx(), initIx()], [head, first])
  assert.ok(replay.accounts?.every(account => account === null))
  assert.equal(replay.err?.InstructionError?.[0], 1, JSON.stringify(replay.logs))
})

const root2 = Buffer.from('e3cae0b8f97b67be3f6cef79e2cfb1fe3615993195a55009708e391f17f1c1b0', 'hex')
const alternative = Buffer.alloc(32, 7)
const [third, thirdBump] = await revision(3)

function writer({ authority = publisher, signed = true, h = head } = {}) {
  return [
    { address: authority, role: signed ? role.READONLY_SIGNER : role.READONLY },
    { address: h, role: role.WRITABLE },
  ]
}

function advance(options = {}) {
  const { version = 1, previous = root1, root = root2, record = second } = options
  return instruction('advance', [u32(version), previous, root], [
    { address: payer, role: role.WRITABLE_SIGNER }, ...writer(options),
    { address: record, role: role.WRITABLE }, { address: system, role: role.READONLY },
  ])
}

function finalize(options = {}) {
  const { version = 2, root = root2 } = options
  return instruction('finalize', [u32(version), root], writer(options))
}

function initialized() {
  const svm = sandbox()
  success(initialize(svm))
  return svm
}

function expectSecond(svm, root = root2) {
  account(svm, second, Buffer.concat([disc('account:Record'), Buffer.of(secondBump), bytes(head),
    u32(2), root1, root]))
}

test('V13 two competing writers both preflight at v1, only the first commits in either order', () => {
  for (const [winner, loser] of [[root2, alternative], [alternative, root2]]) {
    const svm = initialized()
    const contenders = [winner, loser].map(root => transaction(svm, advance({ root })))
    for (const tx of contenders) success(svm.simulateTransaction(tx))
    success(svm.sendTransaction(contenders[0]))
    failure(svm.sendTransaction(contenders[1]), 'Advance')
    failure(svm.sendTransaction(contenders[0]), 'Advance')
    expectHead(svm, 2, winner)
    expectFirst(svm)
    expectSecond(svm, winner)
    assert.equal(svm.getProgramAccounts(programAddress).length, 3)
  }
})

test('V13 advances again using the current predecessor and a fresh record', () => {
  const svm = initialized()
  success(invoke(svm, advance()))
  success(invoke(svm, advance({ version: 2, previous: root2, root: alternative, record: third })))
  expectHead(svm, 3, alternative)
  expectFirst(svm)
  expectSecond(svm)
  account(svm, third, Buffer.concat([disc('account:Record'), Buffer.of(thirdBump), bytes(head),
    u32(3), root2, alternative]))
})

const invalidWriter = [
  ['wrong signer', { authority: payer }],
  ['unsigned publisher', { signed: false }],
  ['substituted head', { h: otherHead }],
]
for (const [label, change] of [
  ...invalidWriter,
  ['skipped version with the matching future address', { version: 2, record: third }],
  ['wrong predecessor', { previous: alternative }],
  ['unchanged root', { root: root1 }],
  ['zero root', { root: zero }],
  ['wrong revision address', { record: third }],
]) {
  test('V13 rejects ' + label + ' without moving the head or leaving a record', () => {
    const svm = initialized()
    failure(invoke(svm, advance(change)), 'Advance')
    expectHead(svm, 1, root1)
    expectFirst(svm)
    assert.equal(svm.getProgramAccounts(programAddress).length, 2)
  })
}

test('V13 rejects corrupt schema, bump, seed handle or stored authority on both writes', () => {
  for (const offset of [8, 9, 10, 26]) {
    const svm = initialized()
    const value = svm.getAccount(head)
    const data = Buffer.from(value.data)
    data[offset] ^= 1
    svm.setAccount({ ...value, data })
    failure(invoke(svm, advance()), 'Advance')
    failure(invoke(svm, finalize({ version: 1, root: root1 })), 'Finalize')
    account(svm, head, data)
    expectFirst(svm)
    assert.equal(svm.getAccount(second).exists, false)
  }
})

test('V13 refuses u32 overflow before it can allocate a wrapped record', async () => {
  const svm = initialized()
  const value = svm.getAccount(head)
  const version = 0xffffffff
  const data = Buffer.from(value.data)
  data.writeUInt32LE(version, 8 + 1 + 1 + 16 + 32)
  svm.setAccount({ ...value, data })
  const [record] = await revision(0)
  const result = invoke(svm, advance({ version, record }))
  failure(result, 'Advance')
  assert.match(result.meta().logs().join('\n'), /VersionOverflow/)
  expectHead(svm, version, root1)
  assert.equal(svm.getAccount(record).exists, false)
})

test('V13 finalization requires a signed, exact current head and permanently freezes history', () => {
  const svm = initialized()
  success(invoke(svm, advance()))
  for (const [, change] of [...invalidWriter, ['stale', { version: 1 }], ['mismatch', { root: root1 }]]) {
    failure(invoke(svm, finalize(change)), 'Finalize')
    expectHead(svm, 2, root2)
  }
  success(invoke(svm, finalize()))
  failure(invoke(svm, finalize()), 'Finalize')
  failure(invoke(svm, advance({ version: 2, previous: root2, root: alternative, record: third })), 'Advance')
  failure(invoke(svm, advance()), 'Advance')
  failure(initialize(svm), 'Initialize')
  assert.ok(invoke(svm, instruction('reset', [], writer())) instanceof FailedTransactionMetadata)
  expectHead(svm, 2, root2, 1)
  expectFirst(svm)
  expectSecond(svm)
  assert.equal(svm.getProgramAccounts(programAddress).length, 3)
})

test('V13 local validator simulates the full sequence and rejects a subsequent write', async () => {
  const sequence = [initIx(), advance(), finalize()]
  const addresses = [head, first, second]
  const result = await simulate(sequence, addresses)
  assert.equal(result.err, null, JSON.stringify(result.logs))
  const svm = initialized()
  success(invoke(svm, advance()))
  success(invoke(svm, finalize()))
  for (const [index, address] of addresses.entries()) {
    assert.deepEqual(Buffer.from(result.accounts[index].data[0], 'base64'), Buffer.from(svm.getAccount(address).data))
  }
  const late = advance({ version: 2, previous: root2, root: alternative, record: third })
  const rejected = await simulate([...sequence, late], addresses)
  assert.equal(rejected.err?.InstructionError?.[0], 3, JSON.stringify(rejected.logs))
  assert.ok(rejected.accounts.every(account => account === null))
})

// V15 uses actual unsigned simulation output as a fixture for the independent
// reader. The slots are synthetic. No simulation establishes cluster finality.
function rehearsalRpc(accounts, addresses, slot) {
  return createSolanaRpcFromTransport(async ({ payload }) => {
    assert.equal(payload.method, 'getMultipleAccounts')
    assert.deepEqual(payload.params[0], addresses)
    return { id: payload.id, jsonrpc: '2.0', result: { context: { slot }, value: accounts } }
  })
}

test('V15 independently verifies both simulated checkpoints and fences stale or conflicting receipts', async () => {
  const pins = { head, handle: handle.toString('hex') }
  const v1 = { version: 1, root: root1.toString('hex'), record: first }
  const v2 = { version: 2, root: root2.toString('hex'), record: second }
  const firstPins = { ...pins, version: 1, root: v1.root, minContextSlot: 1n }
  const nextPins = { ...pins, version: 2, root: v2.root, minContextSlot: 2n }
  const initial = await simulate([initIx()], [head, first])
  assert.equal(initial.err, null)
  const one = rehearsalRpc(initial.accounts, [head, first], 1)
  assert.equal((await checkRegistryReceipt(one, firstPins, v1)).current, true)

  // Each unsigned simulation starts from the same empty ledger.
  const addresses = [head, first, second]
  const steps = [initIx(), advance()]
  const next = await simulate(steps, addresses)
  assert.equal(next.err, null)
  assert.deepEqual(next.accounts[1], initial.accounts[1])
  const two = rehearsalRpc(next.accounts, addresses, 2)
  assert.equal((await checkRegistryReceipt(two, nextPins, v1)).current, false)
  assert.equal((await checkRegistryReceipt(two, nextPins, v2)).current, true)

  const conflict = await simulate([initIx(), advance({ root: alternative })], addresses)
  assert.equal(conflict.err, null)
  await assert.rejects(checkRegistryReceipt(rehearsalRpc(conflict.accounts, addresses, 2), nextPins, v2),
    /registry checkpoint/)
  const duplicate = await simulate([...steps, advance()], addresses)
  assert.equal(duplicate.err?.InstructionError?.[0], 2)
  assert.ok(duplicate.accounts.every(a => a === null))

  // Retry the read, never replay a write or accept the old snapshot on outage.
  const offline = { getMultipleAccounts: () => ({ send: async () => { throw Error('offline') } }) }
  await assert.rejects(checkRegistryReceipt(offline, nextPins, v2), /offline/)
  await assert.rejects(checkRegistryReceipt(rehearsalRpc(next.accounts, addresses, 1), nextPins, v2),
    /registry snapshot slot/)
  assert.equal((await checkRegistryReceipt(two, nextPins, v2)).current, true)
})
