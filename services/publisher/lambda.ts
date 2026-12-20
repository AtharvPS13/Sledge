import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { KMSClient } from '@aws-sdk/client-kms'
import { address, createSolanaRpc } from '@solana/kit'
import { kmsSigner } from './kms.ts'
import { duePublications, settle } from './settlement.ts'

type Context = { getRemainingTimeInMillis(): number }
const feeLimit = 10000n

export function publisherSettings(env: NodeJS.ProcessEnv) {
  for (const name of ['AWS_ENDPOINT_URL', 'AWS_ENDPOINT_URL_DYNAMODB', 'AWS_ENDPOINT_URL_KMS', 'DDB_ENDPOINT',
    'FIXTURE_NAMESPACE']) {
    if (env[name] !== undefined) throw new Error('Publisher endpoint overrides are forbidden')
  }
  const { STAGE, TABLE_NAME, PUBLISHER_KEY_ARN, PUBLISHER_ADDRESS } = env
  if (STAGE !== 'staging' || !TABLE_NAME || !/^[A-Za-z0-9_.-]{3,255}$/.test(TABLE_NAME) ||
      !PUBLISHER_KEY_ARN || !PUBLISHER_ADDRESS) throw new Error('Invalid publisher settings')
  return { tableName: TABLE_NAME, keyArn: PUBLISHER_KEY_ARN, publisher: address(PUBLISHER_ADDRESS) }
}

async function configure() {
  const config = publisherSettings(process.env)
  const options = { maxAttempts: 2, requestHandler: { connectionTimeout: 1000, requestTimeout: 3500,
    throwOnRequestTimeout: true } }
  const signer = await kmsSigner(new KMSClient(options), config.keyArn)
  if (signer.address !== config.publisher) throw new Error('Publisher key and address disagree')
  return {
    store: { client: new DynamoDBClient(options), TableName: config.tableName },
    worker: { rpc: createSolanaRpc('https://api.devnet.solana.com'), signer, publisher: config.publisher, maxFee: feeLimit },
  }
}

let configured: Awaited<ReturnType<typeof configure>> | undefined

export async function publish(event: unknown, context: Context) {
  if (!event || typeof event !== 'object' || Object.keys(event).length !== 1 ||
      !('kind' in event) || event.kind !== 'publish-devnet') throw new Error('Invalid publisher event')
  try {
    configured ??= await configure()
    const { store, worker } = configured
    const counts = { processed: 0, verified: 0, held: 0 }
    // Lambda stops before the journal's 30-second lease expires. A later wake reconciles unfinished work.
    for await (const key of duePublications(store, Date.now())) {
      if (counts.processed === 4 || context.getRemainingTimeInMillis() < 5000) break
      counts.processed++
      const result = await settle(store, key, worker)
      if (result === 'verified') counts.verified++
      if (result === 'hold') counts.held++
    }
    console.info(JSON.stringify(counts))
    return counts
  } catch {
    throw new Error('Devnet publisher failed')
  }
}
