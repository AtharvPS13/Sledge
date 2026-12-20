import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { z } from 'zod';
import { devnetGenesis, devnetMemoProgram } from '../../../packages/contracts/index.ts';
import { endpoints } from '../auth/config.ts';
import { createLambdaAdapter } from './lambda-adapter.ts';
import { createMaintenance, createTransport } from './transport.ts';

const environment = z.object({
  STAGE: z.literal('staging'), TABLE_NAME: z.string().regex(/^[A-Za-z0-9_.-]{3,255}$/),
  ALLOWED_ORIGIN: z.string().url(), USER_POOL_ID: z.string(), CLIENT_ID: z.string(),
  HOSTED_ORIGIN: z.string().url(), INVITE_MAC_PARAMETER: z.string().regex(/^\/sledge\/[a-z0-9-]+\/invite-mac$/),
  EXCHANGE_ADMISSION: z.enum(['server-only', 'solana-devnet-memo', 'paused']).default('server-only'),
  DEVNET_PUBLISHER: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).or(z.literal('')).optional(),
  STEWARDS: z.string().optional(),
  POSTCARD_HOSTS: z.string().optional(), POSTCARD_MEMBERS: z.string().optional(),
  POSTCARD_REVIEWERS: z.string().optional(),
});
export function productionSettings(env: NodeJS.ProcessEnv) {
  if (env.AWS_ENDPOINT_URL !== undefined || env.AWS_ENDPOINT_URL_DYNAMODB !== undefined || env.AWS_ENDPOINT_URL_SSM !== undefined ||
      env.DDB_ENDPOINT !== undefined || env.FIXTURE_NAMESPACE !== undefined ||
      env.LOCAL_AUTH_MODE !== undefined || env.LOCAL_CLOCK !== undefined || env.TEST_IDENTITY !== undefined || env.SEED_ENDPOINT !== undefined) throw Error('Local endpoint forbidden');
  const c = environment.parse(env);
  if (c.EXCHANGE_ADMISSION === 'solana-devnet-memo' && !c.DEVNET_PUBLISHER) throw Error('Missing Devnet publisher');
  const roomCreation = { admission: c.EXCHANGE_ADMISSION, ...(c.DEVNET_PUBLISHER ? {
    anchoring: { network: 'devnet', genesis: devnetGenesis, program: devnetMemoProgram, publisher: c.DEVNET_PUBLISHER } as const,
  } : {}) };
  const cognito = { userPoolId: c.USER_POOL_ID, clientId: c.CLIENT_ID, hostedOrigin: c.HOSTED_ORIGIN };
  endpoints(cognito);
  const origin = new URL(c.ALLOWED_ORIGIN);
  if (origin.protocol !== 'https:' || origin.origin !== c.ALLOWED_ORIGIN) throw Error('Invalid HTTPS origin');
  const stewards = c.STEWARDS ? c.STEWARDS.split(',') : [];
  if (stewards.some(s => !/^[A-Za-z0-9_-]{1,128}$/.test(s))) throw Error('Invalid steward configuration');
  const hosts = c.POSTCARD_HOSTS?.split(',').filter(Boolean) ?? [];
  const members = c.POSTCARD_MEMBERS?.split(',').filter(Boolean) ?? [];
  const reviewers = c.POSTCARD_REVIEWERS?.split(',').filter(Boolean) ?? [];
  const eligible = [...new Set([...hosts, ...members])];
  const enabled = hosts.length + members.length + reviewers.length > 0;
  if (enabled && (!hosts.length || eligible.length < 4 || new Set(reviewers).size < 2 ||
      reviewers.some(subject => eligible.includes(subject)) ||
      [...eligible, ...reviewers].some(subject => !/^[A-Za-z0-9_-]{1,128}$/.test(subject))))
    throw Error('Invalid postcard membership');
  return { ...c, cognito, stewards, roomCreation, pilot: enabled ? { hosts, eligible, reviewers } : undefined };
}

let adapter: ReturnType<typeof createLambdaAdapter> | undefined;
function configured() {
  if (adapter) return adapter;
  const c = productionSettings(process.env);
  const options = { maxAttempts: 2, requestHandler: { connectionTimeout: 1000, requestTimeout: 5000, throwOnRequestTimeout: true } };
  const client = new DynamoDBClient(options), ssm = new SSMClient(options);
  let cached: ReturnType<typeof createTransport> | undefined;
  async function start() {
    if (cached) return cached;
    const parameter = (await ssm.send(new GetParameterCommand({ Name: c.INVITE_MAC_PARAMETER, WithDecryption: true }))).Parameter;
    const value = parameter?.Value;
    if (parameter?.Type !== 'SecureString' || !value || !/^[A-Za-z0-9_-]{43}$/.test(value)) throw Error('Invalid invite secret');
    const mac = Buffer.from(value, 'base64url');
    if (mac.length !== 32 || mac.toString('base64url') !== value) throw Error('Invalid invite secret');
    cached = createTransport(client, c.TABLE_NAME, { cognito: c.cognito, allowedOrigin: c.ALLOWED_ORIGIN,
      emailMacKey: mac, stewards: c.stewards, pilot: c.pilot, roomCreation: c.roomCreation, provisionProfiles: true,
      log: entry => console.info(JSON.stringify(entry)) });
    return cached;
  }
  adapter = createLambdaAdapter(c.ALLOWED_ORIGIN, start, createMaintenance(client, c.TABLE_NAME));
  return adapter;
}

export async function http(event: unknown) {
  try { return await configured().http(event); }
  catch { return { statusCode: 503, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
    body: '{"error":{"code":"RETRY","action":"retry"},"requestId":"startup"}', isBase64Encoded: false }; }
}
export async function maintenance(event: unknown) {
  // Separate non-HTTP handler; Lambda logs must never include an underlying SDK exception.
  try { return await configured().maintenance(event); } catch { throw Error('Maintenance failed'); }
}
