import { readFileSync } from 'node:fs';
import {
  ConditionalCheckFailedException, CreateTableCommand, DescribeTimeToLiveCommand,
  DynamoDBClient, GetItemCommand, PutItemCommand, ResourceInUseException,
  UpdateItemCommand, UpdateTimeToLiveCommand, type AttributeValue,
} from '@aws-sdk/client-dynamodb';
import { parse } from 'yaml';

const endpoint = 'http://127.0.0.1:8000';
export const roomKey = { PK: { S: 'R#fixture' }, SK: { S: 'STATE' } };

export function localStore(env: NodeJS.ProcessEnv = process.env) {
  const namespace = env.FIXTURE_NAMESPACE ?? 'demo';
  if ((env.STAGE ?? 'local') !== 'local' || (env.DDB_ENDPOINT ?? endpoint) !== endpoint ||
      env.AWS_ENDPOINT_URL !== undefined || env.AWS_ENDPOINT_URL_DYNAMODB !== undefined ||
      env.TABLE_NAME !== undefined || !/^[a-z0-9-]{1,32}$/.test(namespace)) {
    throw new Error('Use a local stage, loopback endpoint and lowercase fixture namespace only');
  }
  const client = new DynamoDBClient({
    endpoint, region: 'ap-south-1', maxAttempts: 1,
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    requestHandler: { connectionTimeout: 1000, requestTimeout: 5000, throwOnRequestTimeout: true },
  });
  return { client, TableName: 'sledge-local-' + namespace };
}

export type Store = ReturnType<typeof localStore>;

export async function init({ client, TableName }: Store) {
  // Copy only the DynamoDB Local inputs from the same template that SAM validates.
  const template = parse(readFileSync(new URL('../template.yaml', import.meta.url), 'utf8'), {
    customTags: [{ tag: '!Ref', resolve: (value: string) => value }],
  });
  const { AttributeDefinitions, BillingMode, KeySchema, GlobalSecondaryIndexes, TimeToLiveSpecification }
    = template.Resources.SledgeTable.Properties;
  try {
    await client.send(new CreateTableCommand({
      TableName, AttributeDefinitions, BillingMode, KeySchema, GlobalSecondaryIndexes,
    }));
  } catch (error) {
    if (!(error instanceof ResourceInUseException)) throw error;
  }
  const { TimeToLiveDescription: ttl } = await client.send(new DescribeTimeToLiveCommand({ TableName }));
  if (ttl?.TimeToLiveStatus === 'DISABLED') {
    await client.send(new UpdateTimeToLiveCommand({ TableName, TimeToLiveSpecification }));
  } else if (ttl?.AttributeName !== TimeToLiveSpecification.AttributeName) {
    throw new Error('Incompatible local TTL. Choose a fresh FIXTURE_NAMESPACE');
  }
}

export async function seed({ client, TableName }: Store, now = Date.now()) {
  const expires = now + 3_600_000;
  try {
    await client.send(new PutItemCommand({
      TableName, ConditionExpression: 'attribute_not_exists(PK)',
      Item: {
        ...roomKey, revision: { N: '0' }, expiresAt: { S: new Date(expires).toISOString() },
        purgeAtEpoch: { N: String(Math.floor(expires / 1000) + 86400) },
      },
    }));
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return false;
    throw error;
  }
}

export async function strongRead({ client, TableName }: Store, Key: Record<string, AttributeValue>) {
  const { Item } = await client.send(new GetItemCommand({ TableName, Key, ConsistentRead: true }));
  return Item;
}

export async function readRevision(store: Store, now = Date.now()) {
  const item = await strongRead(store, roomKey);
  if (!item?.expiresAt?.S || !(Date.parse(item.expiresAt.S) > now)) return null;
  const revision = Number(item.revision?.N);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : null;
}

export async function advance({ client, TableName }: Store, expected: number, now = Date.now()) {
  if (!Number.isSafeInteger(expected) || expected < 0 || expected >= Number.MAX_SAFE_INTEGER) {
    throw new RangeError('Invalid revision');
  }
  try {
    await client.send(new UpdateItemCommand({
      TableName, Key: roomKey,
      UpdateExpression: 'SET revision = revision + :one',
      ConditionExpression: 'revision = :expected AND expiresAt > :now',
      ExpressionAttributeValues: {
        ':expected': { N: String(expected) }, ':one': { N: '1' },
        ':now': { S: new Date(now).toISOString() },
      },
    }));
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return false;
    throw error;
  }
}

// A GSI result is a hint. Completion or rescheduling invalidates the original entry.
export async function stillDue(store: Store, hint: Record<string, AttributeValue>, now = Date.now()) {
  const { PK, SK, duePK, dueSK } = hint;
  if (!PK?.S || !SK?.S || duePK?.S !== 'DUE' || !dueSK?.S) return false;
  const item = await strongRead(store, { PK, SK });
  return item?.duePK?.S === 'DUE' && item.dueSK?.S === dueSK.S &&
    Date.parse(dueSK.S.split('#')[0]) <= now && Date.parse(item.expiresAt?.S ?? '') > now;
}
