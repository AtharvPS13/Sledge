import { randomInt, randomUUID } from 'node:crypto'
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
  z.strictObject({ type: z.literal('request'), consent: z.literal(true), ...ref }),
  z.strictObject({ type: z.literal('cancel'), ...ref }),
  z.strictObject({ type: z.enum(['approve', 'decline']), alias: z.string().max(40), ...ref }),
  z.strictObject({ type: z.literal('unlist'), ...ref }),
])
export type Pilot = { hosts: readonly string[]; eligible: readonly string[] }
type Applicant = { subject: string; alias: string; state: 'Pending' | 'Withdrawn' | 'Declined' | 'Approved' }
function applicant(subject: string, others: Applicant[]): Applicant {
  const animals = ['Hare', 'Robin', 'Panda', 'Otter', 'Bear', 'Fox', 'Finch', 'Owl']
  const choices = ['Cinnamon', 'Snowy', 'Mint', 'Frosted', 'Golden', 'Silver', 'Cocoa', 'Velvet']
    .flatMap((a) => animals.map((b) => a + ' ' + b))
    .filter((name) => !others.some((x) => x.alias === name))
  if (!choices.length) throw new RoomError('PAUSED')
  return { subject, alias: choices[randomInt(choices.length)], state: 'Pending' }
}
type Exchange = {
  id: string
  revision: number
  theme: z.infer<typeof theme>
  deadline: number
  owner: string
  listed: boolean
  applicants: Applicant[]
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
      const owner = r.owner === p.subject
      const self = r.applicants.find((a) => a.subject === p.subject)
      return [
        {
          ...card,
          owner,
          eligible: pilot.eligible.includes(p.subject),
          ...(self ? { alias: self.alias, state: self.state } : {}),
          ...(owner
            ? { requests: r.applicants.filter((a) => a.state === 'Pending').map((a) => a.alias) }
            : {}),
        },
      ]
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
      if (!pilot.eligible.includes(user) || !pilot.hosts.includes(user)) throw new RoomError('FORBIDDEN')
      const creator = applicant(user, [])
      r = {
        id: randomUUID(),
        revision: 0,
        theme: cmd.theme,
        owner: user,
        deadline: now + 2 * 86400000,
        listed: true,
        members: [user],
        applicants: [{ ...creator, state: 'Approved' }],
      }
    } else {
      r = (await read(cmd.id))[0]
      if (!r || !listing(r, now)) throw new RoomError('UNAVAILABLE')
      if (r.revision !== cmd.revision) throw new RoomError('STALE')
      const self = r.applicants.find((a) => a.subject === user)
      if (cmd.type === 'request') {
        if (!pilot.eligible.includes(user)) throw new RoomError('FORBIDDEN')
        if (r.members.length >= 12 || (self && self.state !== 'Withdrawn')) throw new RoomError('PAUSED')
        if (self) self.state = 'Pending'
        else r.applicants.push(applicant(user, r.applicants))
      } else if (cmd.type === 'cancel') {
        if (self?.state !== 'Pending') throw new RoomError('PAUSED')
        self.state = 'Withdrawn'
      } else {
        if (r.owner !== user || !pilot.hosts.includes(user)) throw new RoomError('FORBIDDEN')
        if (cmd.type === 'unlist') r.listed = false
        else {
          const target = r.applicants.find((a) => a.alias === cmd.alias && a.state === 'Pending')
          if (!target) throw new RoomError('STALE')
          if (cmd.type === 'decline') target.state = 'Declined'
          else {
            if (
              !pilot.eligible.includes(target.subject) ||
              r.members.length >= 12 ||
              r.members.includes(target.subject)
            )
              throw new RoomError('PAUSED')
            target.state = 'Approved'
            r.members.push(target.subject)
          }
        }
      }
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
