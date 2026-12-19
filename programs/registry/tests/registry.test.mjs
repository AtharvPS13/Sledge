import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { AccountRole as role, appendTransactionMessageInstructions, compileTransaction,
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
const [second] = await revision(2)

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

function invoke(svm, ix) {
  const tx = compileTransaction(svm.setTransactionMessageLifetimeUsingLatestBlockhash(message([ix])))
  return svm.sendTransaction(tx)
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
