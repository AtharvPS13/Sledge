import { generateKeyPairSync, sign } from 'node:crypto'
import { GetPublicKeyCommand, SignCommand, type KMSClient } from '@aws-sdk/client-kms'
import { kmsSigner } from './kms.ts'
import { rehearsal, verifyRehearsal } from './rehearsal.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  address, appendTransactionMessageInstruction, blockhash, createSolanaRpcFromTransport,
  createTransactionMessage, generateKeyPairSigner, getBase64EncodedWireTransaction,
  getSignatureFromTransaction, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
  type Address, type KeyPairSigner, type RpcTransport,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'
import { buildTree, encodeRecord } from '../../packages/verification/index.ts'
import { verifyReceipt } from '../../packages/verification/verify.ts'
import { checkPublication, publishOnce, simulateMemo, type Attempt } from './publisher.ts'
import { readMemo } from './reader.ts'

const genesis = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const program = address('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
const lifetime = { blockhash: blockhash('1'.repeat(32)), lastValidBlockHeight: 100n }
const roster = [1, 2, 3, 4].map(n => Buffer.alloc(16, n).toString('base64url'))
const { job, witnesses } = buildTree({
  handle: Buffer.alloc(16, 7).toString('base64url'), previousRoot: Buffer.alloc(32).toString('base64url'),
  version: 1, edges: roster.map((giver, i) => [giver, roster[(i + 1) % 4]]),
})
const record = encodeRecord(job)
const signer = await generateKeyPairSigner()
const publisher = signer.address

// Exercise Kit's RPC serialization without opening a network connection.
function fixture(overrides: Record<string, unknown> = {}) {
  const calls: string[] = []
  const params = new Map<string, unknown[]>()
  const attempts: Attempt[] = []
  const results: Record<string, unknown> = {
    getGenesisHash: genesis, getLatestBlockhash: { value: lifetime },
    getFeeForMessage: { value: 5000n }, simulateTransaction: { value: { err: null } },
    getBlockHeight: 90n,
    getSignatureStatuses: { value: [{ confirmationStatus: 'finalized', err: null }] },
    ...overrides,
  }
  const rpc = createSolanaRpcFromTransport((async ({ payload }) => {
    const request = payload as { method: string, params: unknown[], id: string }
    const name = request.method
    calls.push(name)
    params.set(name, request.params)
    if (name === 'sendTransaction') results[name] ??= attempts[0]?.signature
    if (name === 'getTransaction' && !(name in results)) results[name] = landed(attempts[0].wire)
    if (!(name in results)) throw new Error('unexpected RPC')
    return { jsonrpc: '2.0', id: request.id, result: results[name] }
  }) as RpcTransport)
  const options = { publisher, signer, maxFee: 5000n, async saveAttempt(attempt: Attempt) {
    calls.push('journal')
    attempts.push(attempt)
  } }
  return { rpc, calls, params, options, attempts }
}

function landed(wire: string) {
  return { version: 0, meta: { err: null }, transaction: [wire, 'base64'] }
}

test('unsigned simulation, journal before send, exact finalized observation and V5 inclusion', async () => {
  const { rpc, options, calls, params, attempts } = fixture()
  const signature = await publishOnce(rpc, job, options)
  assert.equal(attempts.length, 1)
  const attempt = attempts[0]
  assert.equal(attempt.signature, signature)
  assert.equal(attempt.lastValidBlockHeight, 100n)
  assert.equal(attempt.record, record)
  assert.ok(calls.indexOf('simulateTransaction') < calls.indexOf('journal'))
  assert.equal(calls.at(-2), 'journal')
  assert.equal(calls.at(-1), 'sendTransaction')
  const [simulated, config] = params.get('simulateTransaction')!
  assert.equal((config as { sigVerify: boolean }).sigVerify, false)
  const unsigned = Buffer.from(String(simulated), 'base64')
  assert.ok(unsigned.subarray(1, 65).equals(Buffer.alloc(64)))
  assert.deepEqual(unsigned.subarray(65), Buffer.from(attempt.wire, 'base64').subarray(65))
  assert.equal(params.get('sendTransaction')![0], attempt.wire)
  assert.equal(await checkPublication(rpc, publisher, job, signature), 'verified')
  assert.equal(await checkPublication(rpc, publisher, { ...job, root: job.previousRoot }, signature), 'mismatch')
  const actual = await verifyReceipt({ ...witnesses[0], signature }, {
    pins: { handle: job.handle, network: 'devnet', program, genesis, publisher },
    mode: 'solana-devnet-memo', self: roster[0], recipient: roster[1], roster, version: 1, currentVersion: 1,
  }, id => readMemo(rpc, publisher, id))
  assert.equal(actual, 'included')
  assert.equal((params.get('getSignatureStatuses')![1] as { searchTransactionHistory: boolean }).searchTransactionHistory, true)
  // Kit omits finalized on the wire because it is the server default.
  assert.deepEqual(params.get('getTransaction'), [signature,
    { encoding: 'base64', maxSupportedTransactionVersion: 0 }])
})

test('AWS-held signer publishes through the same verified Memo path', async () => {
  const keyArn = 'arn:aws:kms:us-east-1:123456789012:key/87654321-abcd-4321-abcd-123456789abc'
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const metadata = { KeyId: keyArn, KeySpec: 'ECC_NIST_EDWARDS25519', KeyUsage: 'SIGN_VERIFY',
    SigningAlgorithms: ['ED25519_SHA_512'], PublicKey: publicKey.export({ format: 'der', type: 'spki' }) }
  let signCalls = 0
  let wrongSignature = false
  let wrongAlgorithm = false
  const client = {
    async send(command: GetPublicKeyCommand | SignCommand) {
      assert.equal(command.input.KeyId, keyArn)
      if (command instanceof GetPublicKeyCommand) return metadata
      assert.ok(command instanceof SignCommand)
      assert.equal(command.input.SigningAlgorithm, 'ED25519_SHA_512')
      assert.equal(command.input.MessageType, 'RAW')
      signCalls++
      return { KeyId: keyArn, SigningAlgorithm: wrongAlgorithm ? 'ED25519_PH_SHA_512' : 'ED25519_SHA_512',
        Signature: sign(null, wrongSignature ? Buffer.from('different message') : command.input.Message!, privateKey) }
    },
  } as Pick<KMSClient, 'send'>
  const awsSigner = await kmsSigner(client, keyArn)
  const signed = fixture()
  const config = { publisher: awsSigner.address, signer: awsSigner }
  const id = await publishOnce(signed.rpc, job, { ...signed.options, ...config })
  assert.equal(await checkPublication(signed.rpc, awsSigner.address, job, id), 'verified')
  await assert.rejects(awsSigner.signTransactions([], { abortSignal: AbortSignal.abort() }))
  assert.equal(signCalls, 1)
  for (const fault of ['signature', 'algorithm']) {
    wrongSignature = fault === 'signature'
    wrongAlgorithm = fault === 'algorithm'
    const invalid = fixture()
    await assert.rejects(publishOnce(invalid.rpc, job, { ...invalid.options, ...config }))
    assert.equal(invalid.attempts.length, 0)
    assert.ok(!invalid.calls.includes('sendTransaction'))
  }
  await assert.rejects(kmsSigner(client, 'alias/devnet'))
  metadata.KeyId = keyArn.replace('87654321', '12345678')
  await assert.rejects(kmsSigner(client, keyArn))
})

test('dry run needs no signer and refuses a private payload, another network or unsafe cost', async () => {
  const { rpc, calls } = fixture()
  await assert.rejects(simulateMemo(rpc, { ...job, witnesses } as typeof job, publisher, 5000n))
  assert.equal(calls.length, 0)
  const preview = await simulateMemo(rpc, job, publisher, 5000n)
  assert.equal(preview.fee, 5000n)
  assert.equal(preview.record, record)
  assert.ok(!calls.includes('sendTransaction'))
  for (const fault of [
    { getGenesisHash: '1'.repeat(32) }, { getFeeForMessage: { value: null } },
    { getFeeForMessage: {} }, { getLatestBlockhash: { value: { blockhash: lifetime.blockhash } } },
    { getFeeForMessage: { value: 5001n } }, { simulateTransaction: { value: { err: 'failed' } } },
    { getBlockHeight: 101n },
  ]) {
    const f = fixture(fault)
    await assert.rejects(publishOnce(f.rpc, job, f.options))
    assert.equal(f.attempts.length, 0)
    assert.ok(!f.calls.includes('sendTransaction'))
  }
})

test('wrong signer, storage failure and divergent submission ID cannot report success', async () => {
  const f = fixture()
  await assert.rejects(publishOnce(f.rpc, job, { ...f.options, signer: await generateKeyPairSigner() }))
  await assert.rejects(publishOnce(f.rpc, job, { ...f.options, async saveAttempt() { throw new Error('offline') } }))
  assert.ok(!f.calls.includes('sendTransaction'))
  const other = fixture({ sendTransaction: '1'.repeat(64) })
  await assert.rejects(publishOnce(other.rpc, job, other.options))
  assert.equal(other.attempts.length, 1)
})

async function signed(payer: KeyPairSigner, memo = record, target: Address = program, required = true, extra = false) {
  const ix = getAddMemoInstruction({ memo, signers: required ? [payer] : [] }, { programAddress: target })
  const message = pipe(createTransactionMessage({ version: 0 }),
    m => setTransactionMessageFeePayerSigner(payer, m),
    m => setTransactionMessageLifetimeUsingBlockhash(lifetime, m),
    m => appendTransactionMessageInstruction(ix, m))
  const tx = await signTransactionMessageWithSigners(extra ? appendTransactionMessageInstruction(ix, message) : message)
  return { wire: getBase64EncodedWireTransaction(tx), id: getSignatureFromTransaction(tx) }
}

test('reject even valid signatures on the wrong signer, program, accounts, bytes or extra instruction', async () => {
  for (const { wire, id } of [
    await signed(await generateKeyPairSigner()),
    await signed(signer, record, address('Memo4c2pN8afCj432Lb7RMVKi9PbQnnW7ewFFaV3oAH')),
    await signed(signer, record, program, false), await signed(signer, record + ' '),
    await signed(signer, record, program, true, true),
  ]) {
    assert.equal(await readMemo(fixture({ getTransaction: landed(wire) }).rpc, publisher, id), 'mismatch')
  }
})

test('bad signature, missing or failed metadata, and wrong genesis fail closed', async () => {
  const { wire, id } = await signed(signer)
  const forged = Buffer.from(wire, 'base64')
  forged[forged.length - 1] = forged.at(-1) === 97 ? 98 : 97
  for (const fault of [
    { getTransaction: landed(forged.toString('base64')) }, { getTransaction: { ...landed(wire), meta: null } },
    { getTransaction: { ...landed(wire), meta: { err: 'failed' } } }, { getGenesisHash: '1'.repeat(32) },
    { getSignatureStatuses: { value: [{ confirmationStatus: 'finalized', err: 'failed' }] } },
  ]) assert.equal(await readMemo(fixture(fault).rpc, publisher, id), 'mismatch')
  assert.equal(await readMemo(fixture({ getTransaction: landed(wire) }).rpc, publisher, '1'.repeat(64)), 'mismatch')
})

test('missing history, pending status and null transaction stay unverified', async () => {
  const { id, wire } = await signed(signer)
  for (const fault of [
    { getSignatureStatuses: { value: [null] } }, { getTransaction: null },
    { getTransaction: { ...landed(wire), version: 1 } },
    { getSignatureStatuses: { value: [{ confirmationStatus: 'confirmed', err: null }] } },
  ]) assert.equal(await checkPublication(fixture(fault).rpc, publisher, job, id), 'pending')
})

test('V8: two finalized synthetic records, all 19 proofs and rejection of the old receipt as current', async () => {
  const [first, second] = rehearsal()
  assert.equal(second.job.previousRoot, first.job.root)
  assert.equal(second.job.handle, first.job.handle)
  assert.notEqual(second.job.root, first.job.root)
  const pins = { publisher, genesis, program, network: 'devnet' as const, handle: first.job.handle }
  const observations = []
  for (const version of [first, second]) {
    const { rpc, options } = fixture()
    const id = await publishOnce(rpc, version.job, options)
    const observation = await readMemo(rpc, publisher, id)
    assert.ok(observation && observation !== 'mismatch')
    observations.push(observation)
  }
  const [one, two] = observations
  await verifyRehearsal([first, second], pins, [one, two])
  await assert.rejects(verifyRehearsal([first, second], pins, [one, one]))
  await assert.rejects(verifyRehearsal([first, second], pins, [one, { ...two, finalized: false }]))
  await assert.rejects(verifyRehearsal([first, second], pins, [one, { ...two, publisher: program }]))
  second.job.previousRoot = job.previousRoot
  await assert.rejects(verifyRehearsal([first, second], pins, [one, two]))
})
