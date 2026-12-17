import {
  ConditionalCheckFailedException, PutItemCommand, QueryCommand, UpdateItemCommand,
  type AttributeValue, type DynamoDBClient,
} from '@aws-sdk/client-dynamodb'
import {
  signature, type Address, type Base64EncodedWireTransaction, type Rpc, type SolanaRpcApi,
  type TransactionPartialSigner,
} from '@solana/kit'
import { decodeRecord, encodeRecord, type PublicJob } from '../../packages/verification/index.ts'
import { isRecord } from '../../packages/verification/record.ts'
import { genesis } from './message.ts'
import { IntegrityError, publishOnce, submit } from './publisher.ts'
import { inspectMemo, verifyWire } from './reader.ts'

type Store = { client: DynamoDBClient, TableName: string }
type Row = Record<string, AttributeValue>
type Worker = {
  rpc: Rpc<SolanaRpcApi>
  publisher: Address
  signer: TransactionPartialSigner
  maxFee: bigint
  now?: () => number
}
type Outcome = 'pending' | 'verified' | 'hold' | 'expired'
const maxAttempts = 3
const maxSends = 3
const iso = (ms: number) => new Date(ms).toISOString()
const versionKey = (version: number) => 'V#' + String(version).padStart(8, '0')
const due = (ms: number, key: Row) => iso(ms) + '#' + key.PK.S + '#' + key.SK.S

// B8 includes this Put in the same transaction as the pending draw.
export function publicationPut(TableName: string, job: PublicJob, publisher: Address, now: number, expires: number) {
  if (!(now < expires)) throw new Error('Invalid publication lifetime')
  const key = { PK: { S: 'J#' + job.handle }, SK: { S: versionKey(job.version) } }
  return {
    TableName, ConditionExpression: 'attribute_not_exists(PK)',
    Item: {
      ...key, record: { S: encodeRecord(job) }, publisher: { S: publisher }, mode: { S: 'solana-devnet-memo' },
      createdAt: { S: iso(now) }, expiresAt: { S: iso(expires) }, status: { S: 'pending' },
      duePK: { S: 'DUE' }, dueSK: { S: due(now, key) }, fence: { N: '0' }, signatures: { L: [] },
    },
  }
}

export async function* duePublications({ client, TableName }: Store, now: number) {
  let cursor: Row | undefined
  do {
    const page = await client.send(new QueryCommand({
      TableName, IndexName: 'DueIndex', ExclusiveStartKey: cursor,
      KeyConditionExpression: 'duePK = :due AND dueSK <= :end',
      ExpressionAttributeValues: { ':due': { S: 'DUE' }, ':end': { S: iso(now) + '#~' } },
    }))
    for (const { PK, SK } of page.Items ?? []) {
      if (PK.S?.startsWith('J#')) yield { PK, SK }
    }
    cursor = page.LastEvaluatedKey
  } while (cursor)
}

export async function settle({ client, TableName }: Store, key: Row, worker: Worker) {
  const { publisher, rpc, signer, maxFee, now = Date.now } = worker
  const start = now()
  const until = start + 30000
  if (!key.PK?.S?.startsWith('J#') || !key.SK?.S?.startsWith('V#')) return 'idle'
  let row: Row
  try {
    // The index is a hint. Only this conditional base-table write grants a lease.
    const claimed = await client.send(new UpdateItemCommand({
      TableName, Key: { PK: key.PK, SK: key.SK }, ReturnValues: 'ALL_NEW',
      ConditionExpression: '#status = :pending AND duePK = :due AND dueSK <= :now',
      UpdateExpression: 'SET dueSK = :next, leaseUntil = :until ADD fence :one',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':pending': { S: 'pending' }, ':due': { S: 'DUE' }, ':now': { S: iso(start) + '#~' },
        ':next': { S: due(until, key) }, ':until': { N: String(until) }, ':one': { N: '1' },
      },
    }))
    row = claimed.Attributes!
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return 'idle'
    throw error
  }

  const expires = Date.parse(row.expiresAt.S!)
  const ids = row.signatures.L!
  const fence = row.fence
  const record = row.record.S!
  const stale = new Error('Expired lease')
  let writing = false

  async function save() {
    const time = now()
    if (time >= until) throw stale
    writing = true
    await client.send(new PutItemCommand({
      TableName, Item: row,
      ConditionExpression: 'fence = :token AND leaseUntil > :now AND #status = :pending ' +
        'AND #record = :record AND publisher = :publisher AND expiresAt = :expires',
      ExpressionAttributeNames: { '#status': 'status', '#record': 'record' },
      ExpressionAttributeValues: {
        ':token': fence, ':now': { N: String(time) }, ':pending': { S: 'pending' },
        ':record': row.record, ':publisher': row.publisher, ':expires': row.expiresAt,
      },
    }))
    writing = false
  }

  async function journal() {
    if (now() >= expires) throw new Error('Expired publication')
    await save()
    if (now() >= until || now() >= expires) throw stale
  }

  async function reconcile(): Promise<Outcome> {
    if (!isRecord(record)) return 'hold'
    const job = decodeRecord(record)
    if (row.publisher.S !== publisher || signer.address !== publisher ||
        row.PK.S !== 'J#' + job.handle || row.SK.S !== versionKey(job.version) ||
        row.mode.S !== 'solana-devnet-memo' || !Number.isFinite(expires) ||
        await rpc.getGenesisHash().send() !== genesis) return 'hold'

    let allAbsent = true
    let verified: string | undefined
    const height = ids.length ? await rpc.getBlockHeight({ commitment: 'finalized' }).send() : 0n
    for (const entry of ids) {
      const result = await inspectMemo(rpc, publisher, entry.S!)
      if (result === 'absent') continue
      allAbsent = false
      if (!result) continue
      if (result === 'mismatch' || result.record !== record) return 'hold'
      verified ??= entry.S
    }
    if (verified) {
      row.signature = { S: verified }
      return now() < expires ? 'verified' : 'expired'
    }
    if (now() >= expires) return 'expired'
    if (!allAbsent || typeof height !== 'bigint') return 'pending'

    if (ids.length && height <= BigInt(row.lastValidBlockHeight.N!)) {
      const id = signature(ids.at(-1)!.S!)
      const wire = row.wire.S! as Base64EncodedWireTransaction
      if (await verifyWire(publisher, id, wire) !== record) return 'hold'
      const count = Number(row.sends.N)
      if (count >= maxSends) return 'pending'
      row.sends = { N: String(count + 1) }
      await journal()
      await submit(rpc, wire, id)
    } else {
      if (ids.length >= maxAttempts) return 'hold'
      await publishOnce(rpc, job, {
        publisher, signer, maxFee,
        async saveAttempt(attempt) {
          ids.push({ S: attempt.signature })
          row.wire = { S: attempt.wire }
          row.lastValidBlockHeight = { N: String(attempt.lastValidBlockHeight) }
          row.sends = { N: '1' }
          await journal()
        },
      })
    }
    return 'pending'
  }

  try {
    let outcome: Outcome
    try {
      outcome = await reconcile()
    } catch (error) {
      if (writing || error === stale) throw error
      // An RPC or signer failure never establishes absence or authorizes a new signature.
      outcome = error instanceof IntegrityError ? 'hold' : 'pending'
    }
    if (outcome !== 'hold' && now() >= expires) outcome = 'expired'
    delete row.leaseUntil
    row.status = { S: outcome }
    if (outcome === 'hold' || (outcome === 'expired' && ids.length && !row.signature) ||
        (outcome === 'pending' && now() - Date.parse(row.createdAt.S!) >= 600000)) {
      row.needsReview = { BOOL: true }
    } else {
      delete row.needsReview
    }
    if (outcome === 'pending') {
      const delay = [5, 15, 45, 120][Number(fence.N) - 1] ?? 300
      row.dueSK = { S: due(now() + Math.floor(delay * 1000 * (1 + Math.random() / 5)), row) }
    } else {
      delete row.duePK
      delete row.dueSK
      delete row.wire
    }
    await save()
    return outcome
  } catch (error) {
    if (error === stale || error instanceof ConditionalCheckFailedException) return 'stale'
    throw error
  }
}
