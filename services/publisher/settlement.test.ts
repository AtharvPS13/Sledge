import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, test } from 'node:test'
import { PutItemCommand, UpdateItemCommand } from '@aws-sdk/client-dynamodb'
import {
  createSolanaRpcFromTransport, generateKeyPairSigner, getBase64Encoder,
  getSignatureFromTransaction, getTransactionDecoder, type RpcTransport,
} from '@solana/kit'
import { init, localStore, strongRead } from '../../infra/local/store.ts'
import { encodeRecord } from '../../packages/verification/index.ts'
import { genesis } from './message.ts'
import { duePublications, publicationPut, settle } from './settlement.ts'

const store = localStore({ ...process.env, FIXTURE_NAMESPACE: 'v7-' + randomBytes(8).toString('hex') })
const signer = await generateKeyPairSigner()
const publisher = signer.address
before(() => init(store))
after(() => store.client.destroy())

async function setup() {
  let time = Date.now()
  const now = () => time
  const advance = (ms = 60000) => { time += ms }
  const job = { handle: randomBytes(16).toString('base64url'), version: 1,
    root: randomBytes(32).toString('base64url'), previousRoot: Buffer.alloc(32).toString('base64url') }
  const put = publicationPut(store.TableName, job, publisher, time, time + 3600000)
  const key = { PK: put.Item.PK, SK: put.Item.SK }
  const read = async () => (await strongRead(store, key))!
  await store.client.send(new PutItemCommand(put))

  const sent: string[] = []
  const calls: string[] = []
  const history: string[] = []
  const chain = { height: 90n, confirmed: false, missing: false, throttle: false,
    timeout: false, failed: false, wrongId: false, network: String(genesis),
    beforeSimulate: async () => {}, beforeSend: async () => {} }
  const rpc = createSolanaRpcFromTransport((async ({ payload }) => {
    const { id, method, params } = payload as { id: string, method: string, params: unknown[] }
    calls.push(method)
    let result
    switch (method) {
      case 'getGenesisHash': result = chain.network; break
      case 'getBlockHeight': result = chain.height; break
      case 'getLatestBlockhash':
        result = { value: { blockhash: (await generateKeyPairSigner()).address,
          lastValidBlockHeight: chain.height + 10n } }
        break
      case 'getFeeForMessage': result = { value: 5000n }; break
      case 'simulateTransaction':
        await chain.beforeSimulate()
        result = { value: { err: null } }
        break
      case 'sendTransaction': {
        await chain.beforeSend()
        const wire = String(params[0])
        sent.push(wire)
        if (chain.timeout) throw new Error('accepted, response lost')
        result = chain.wrongId ? '1'.repeat(64) : signatureOf(wire)
        break
      }
      case 'getSignatureStatuses':
        if (chain.throttle) throw new Error('429')
        if (!(params[1] as { searchTransactionHistory: boolean }).searchTransactionHistory) throw new Error('history required')
        history.push((params[0] as string[])[0])
        result = { value: [chain.confirmed ? { confirmationStatus: 'finalized', err: null } : null] }
        break
      case 'getTransaction': {
        const wire = sent.find(value => signatureOf(value) === params[0])
        result = !chain.confirmed || chain.missing || !wire ? null :
          { version: 0, meta: { err: chain.failed ? 'failed' : null }, transaction: [wire, 'base64'] }
        break
      }
      default: throw new Error('unexpected RPC')
    }
    return { id, jsonrpc: '2.0', result }
  }) as RpcTransport)
  const run = (clock = now) => settle(store, key, { rpc, signer, publisher, maxFee: 5000n, now: clock })
  return { job, chain, sent, calls, history, run, read, key, advance, now }
}

function signatureOf(wire: string) {
  return getSignatureFromTransaction(getTransactionDecoder().decode(getBase64Encoder().encode(wire)))
}

test('one conditional job, lost wake recovered by sweep, one lease winner and durable success', async () => {
  const f = await setup()
  const duplicate = publicationPut(store.TableName, { ...f.job, root: f.job.previousRoot },
    publisher, f.now(), f.now() + 3600000)
  await assert.rejects(store.client.send(new PutItemCommand(duplicate)), { name: 'ConditionalCheckFailedException' })
  const hints = []
  for await (const hint of duePublications(store, f.now())) hints.push(hint.PK.S)
  assert.ok(hints.includes(f.key.PK.S))
  assert.deepEqual((await Promise.all([f.run(), f.run()])).sort(), ['idle', 'pending'])
  assert.equal(f.sent.length, 1)
  assert.equal(await f.run(), 'idle')
  f.chain.confirmed = true
  f.advance()
  assert.equal(await f.run(), 'verified')
  const row = await f.read()
  assert.equal(row.signature.S, signatureOf(f.sent[0]))
  assert.equal(row.record.S, encodeRecord(f.job))
  assert.ok(!row.duePK && !row.dueSK && !row.wire)
  assert.equal(await f.run(), 'idle')
  assert.equal(f.sent.length, 1)
})

test('timeout after broadcast, 429 and null finalized record reconcile from the journal', async () => {
  const f = await setup()
  f.chain.timeout = true
  await f.run()
  const saved = await f.read()
  assert.equal(saved.wire.S, f.sent[0])
  assert.equal(saved.signatures.L![0].S, signatureOf(f.sent[0]))
  f.advance()
  f.chain.throttle = true
  assert.equal(await f.run(), 'pending')
  assert.equal(await f.run(), 'idle')
  f.advance()
  f.chain.throttle = false
  f.chain.confirmed = true
  f.chain.missing = true
  f.chain.height = 101n
  assert.equal(await f.run(), 'pending')
  f.advance()
  f.chain.missing = false
  assert.equal(await f.run(), 'verified')
  assert.equal(f.sent.length, 1)
  assert.equal(f.calls.filter(name => name === 'simulateTransaction').length, 1)
})

test('reuse identical bytes through expiry, then check history before signing the same tuple', async () => {
  const f = await setup()
  await f.run()
  f.advance()
  f.chain.height = 100n
  await f.run()
  assert.equal(f.sent[1], f.sent[0])
  f.advance()
  f.calls.length = 0
  f.chain.height++
  await f.run()
  assert.equal(f.sent.length, 3)
  assert.notEqual(f.sent[2], f.sent[0])
  assert.ok(f.calls.indexOf('getTransaction') >= 0 &&
    f.calls.indexOf('getTransaction') < f.calls.indexOf('getLatestBlockhash'))
  assert.ok(f.sent.every(wire => Buffer.from(wire, 'base64').includes(encodeRecord(f.job))))
  f.history.length = 0
  f.chain.confirmed = true
  f.advance()
  assert.equal(await f.run(), 'verified')
  assert.deepEqual(f.history, [signatureOf(f.sent[0]), signatureOf(f.sent[2])])
})

test('crash after journaling and takeover fence the old worker even on late completion', async () => {
  const f = await setup()
  const entered = Promise.withResolvers<void>()
  const resume = Promise.withResolvers<void>()
  f.chain.beforeSend = async () => { entered.resolve(); await resume.promise }
  const old = f.run()
  await entered.promise
  const saved = await f.read()
  assert.ok(saved.wire.S)
  assert.equal(await f.run(), 'idle')
  f.advance()
  f.chain.beforeSend = async () => {}
  assert.equal(await f.run(), 'pending')
  assert.equal(f.sent[0], saved.wire.S)
  f.advance()
  f.chain.confirmed = true
  assert.equal(await f.run(), 'verified')
  resume.resolve()
  assert.equal(await old, 'stale')
  assert.equal((await f.read()).status.S, 'verified')
})

test('mismatch, corrupted wire or changed network stop further sends', async () => {
  for (const fault of ['failed', 'wire', 'genesis']) {
    const f = await setup()
    await f.run()
    f.advance()
    if (fault === 'failed') { f.chain.confirmed = true; f.chain.failed = true }
    if (fault === 'genesis') f.chain.network = '1'.repeat(32)
    if (fault === 'wire') await store.client.send(new UpdateItemCommand({
      TableName: store.TableName, Key: f.key, UpdateExpression: 'SET wire = :bad',
      ExpressionAttributeValues: { ':bad': { S: 'invalid' } },
    }))
    assert.equal(await f.run(), 'hold')
    assert.equal(f.sent.length, 1)
    assert.equal(await f.run(), 'idle')
  }
})

test('a worker overtaken before the journal write cannot broadcast', async () => {
  const f = await setup()
  const entered = Promise.withResolvers<void>()
  const resume = Promise.withResolvers<void>()
  f.chain.beforeSimulate = async () => { entered.resolve(); await resume.promise }
  // A delayed worker's clock still says its lease is valid. DynamoDB must fence it.
  const originalTime = f.now()
  const stale = f.run(() => originalTime)
  await entered.promise
  f.advance()
  f.chain.beforeSimulate = async () => {}
  assert.equal(await f.run(), 'pending')
  resume.resolve()
  assert.equal(await stale, 'stale')
  assert.equal(f.sent.length, 1)
  assert.equal((await f.read()).signatures.L!.length, 1)
})

test('a divergent submission ID is an integrity hold, never an automatic retry', async () => {
  const f = await setup()
  f.chain.wrongId = true
  assert.equal(await f.run(), 'hold')
  f.advance()
  assert.equal(await f.run(), 'idle')
  assert.equal(f.sent.length, 1)
})

test('unavailable evidence slows down, flags overdue work and never broadcasts without limit', async () => {
  const f = await setup()
  for (let i = 0; i < 7; i++) {
    assert.equal(await f.run(), 'pending')
    const due = Date.parse((await f.read()).dueSK.S!.split('#')[0])
    const minimum = ([5, 15, 45, 120][i] ?? 300) * 1000
    assert.ok(due >= f.now() + minimum && due <= f.now() + minimum * 1.2)
    f.advance(due - f.now())
  }
  assert.equal(f.sent.length, 3)
  assert.equal((await f.read()).needsReview?.BOOL, true)
})

test('expired jobs cannot send, and repeated blockhash expiries are bounded', async () => {
  const expired = await setup()
  expired.advance(3600000)
  assert.equal(await expired.run(), 'expired')
  assert.equal(expired.sent.length, 0)
  const f = await setup()
  for (let i = 0; i < 4; i++) {
    await f.run()
    f.advance(300000)
    f.chain.height += 11n
  }
  assert.equal(f.sent.length, 3)
  assert.equal((await f.read()).status.S, 'hold')
})

test('finality observed after room expiry preserves evidence without activation or another send', async () => {
  const f = await setup()
  await f.run()
  f.chain.confirmed = true
  f.advance(3600000)
  assert.equal(await f.run(), 'expired')
  const row = await f.read()
  assert.equal(row.signature.S, signatureOf(f.sent[0]))
  assert.equal(f.sent.length, 1)
  assert.ok(!row.wire && !row.duePK)
})

test('an outage at expiry ends sending and flags the unresolved signature for review', async () => {
  const f = await setup()
  await f.run()
  f.advance(3600000)
  f.chain.throttle = true
  assert.equal(await f.run(), 'expired')
  assert.equal((await f.read()).needsReview.BOOL, true)
  assert.equal(await f.run(), 'idle')
  assert.equal(f.sent.length, 1)
})
