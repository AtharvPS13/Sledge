import { encodeRecord, type PublicJob } from '../../packages/verification/index.ts'

export const versionKey = (version: number) => 'V#' + String(version).padStart(8, '0')
export const publicationKey = (job: PublicJob) => ({ PK: { S: 'J#' + job.handle }, SK: { S: versionKey(job.version) } })
const iso = (ms: number) => new Date(ms).toISOString()

// B8 includes this Put in the same transaction as the pending draw.
export function publicationPut(TableName: string, job: PublicJob, publisher: string, now: number, expires: number) {
  if (!(now < expires)) throw new Error('Invalid publication lifetime')
  const key = publicationKey(job)
  return {
    TableName, ConditionExpression: 'attribute_not_exists(PK)',
    Item: {
      ...key, record: { S: encodeRecord(job) }, publisher: { S: publisher }, mode: { S: 'solana-devnet-memo' },
      createdAt: { S: iso(now) }, expiresAt: { S: iso(expires) }, status: { S: 'pending' },
      duePK: { S: 'DUE' }, dueSK: { S: iso(now) + '#' + key.PK.S + '#' + key.SK.S }, fence: { N: '0' }, signatures: { L: [] },
    },
  }
}
