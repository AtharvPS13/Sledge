import { randomUUID } from 'node:crypto'
import {
  DynamoDBClient,
  QueryCommand,
  TransactWriteItemsCommand,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb'
import { z } from 'zod'
import type { Principal } from '../auth/principal.ts'
import { key, num, profileKey, RoomError, str } from './rooms.ts'

const theme = z.enum(['Books', 'Indie', 'Handmade'])
const ref = { id: z.uuid(), revision: z.int().positive() }
const commands = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('list'), theme }),
  z.strictObject({ type: z.literal('unlist'), ...ref }),
])
export type Pilot = { hosts: readonly string[] }
type Exchange = {
  id: string
  revision: number
  theme: z.infer<typeof theme>
  deadline: number
  owner: string
  listed: boolean
  members: string[]
}

export function listing(r: Exchange, now: number) {
  if (!r.listed || r.deadline <= now) return
  const { id, revision, theme, deadline } = r
  return {
    id,
    revision,
    theme,
    deadline,
    count: r.members.length,
    status: r.members.length >= 12 ? 'Full' : 'Open',
  }
}

export function postcards(client: DynamoDBClient, TableName: string, pilot: Pilot) {
  const partition = 'POSTCARDS'
  async function read(id?: string) {
    const result: Exchange[] = []
    let cursor: import('@aws-sdk/client-dynamodb').QueryCommandInput['ExclusiveStartKey']
    do {
      const page = await client.send(
        new QueryCommand({
          TableName,
          ConsistentRead: true,
          KeyConditionExpression: 'PK = :pk' + (id ? ' AND SK = :id' : ''),
          ExpressionAttributeValues: { ':pk': str(partition), ...(id ? { ':id': str(id) } : {}) },
          ExclusiveStartKey: cursor,
        }),
      )
      for (const item of page.Items ?? []) result.push(JSON.parse(item.body.S!))
      cursor = page.LastEvaluatedKey
    } while (cursor)
    return result
  }
  async function directory(p?: Principal) {
    const rows = await read()
    return rows.flatMap((r) => {
      const card = listing(r, Date.now())
      if (!card) return []
      if (!p) return [card]
      return [{ ...card, owner: r.owner === p.subject }]
    })
  }
  async function execute(p: Principal, body: unknown) {
    const parsed = commands.safeParse(body)
    if (!parsed.success) throw new RoomError('INVALID')
    const cmd = parsed.data,
      now = Date.now(),
      user = p.subject
    let r: Exchange
    if (cmd.type === 'list') {
      if (!pilot.hosts.includes(user)) throw new RoomError('FORBIDDEN')
      r = {
        id: randomUUID(),
        revision: 0,
        theme: cmd.theme,
        owner: user,
        deadline: now + 2 * 86400000,
        listed: true,
        members: [user],
      }
    } else {
      r = (await read(cmd.id))[0]
      if (!r || !listing(r, now)) throw new RoomError('UNAVAILABLE')
      if (r.revision !== cmd.revision) throw new RoomError('STALE')
      if (r.owner !== user) throw new RoomError('FORBIDDEN')
      r.listed = false
    }
    const previous = r.revision++
    try {
      await client.send(
        new TransactWriteItemsCommand({
          TransactItems: [
            {
              ConditionCheck: {
                TableName,
                Key: profileKey(p),
                ConditionExpression: 'disabled = :off AND sessionCutoff < :iat',
                ExpressionAttributeValues: { ':off': { BOOL: false }, ':iat': num(p.issuedAt) },
              },
            },
            {
              Put: {
                TableName,
                Item: {
                  ...key(partition, r.id),
                  body: str(JSON.stringify(r)),
                  revision: num(r.revision),
                  purgeAtEpoch: num(Math.ceil(r.deadline / 1000) + 7 * 86400),
                },
                ...(previous
                  ? {
                      ConditionExpression: 'revision = :before',
                      ExpressionAttributeValues: { ':before': num(previous) },
                    }
                  : { ConditionExpression: 'attribute_not_exists(PK)' }),
              },
            },
          ],
        }),
      )
    } catch (e) {
      if (e instanceof TransactionCanceledException) throw new RoomError('STALE')
      throw e
    }
    return directory(p)
  }
  return { directory, execute }
}
