import { draw, repair } from '../../../packages/matching/draw.ts'
import { randomInt, randomUUID } from 'node:crypto'
import {
  DynamoDBClient,
  QueryCommand,
  GetItemCommand,
  TransactWriteItemsCommand,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb'
import { z } from 'zod'
import type { Principal } from '../auth/principal.ts'
import { key, num, profileKey, RoomError, str } from './rooms.ts'

const theme = z.enum(['Books', 'Indie', 'Handmade'])
const ref = { id: z.uuid(), revision: z.int().positive() }
const art = z.enum(['Stars', 'Pines', 'Moon'])
const greeting = z.enum(['Warm wishes', 'Happy holidays', 'Sending cheer'])
const play = z.discriminatedUnion('type', [
  z.strictObject({ type: z.enum(['lock', 'draw', 'leave', 'reveal', 'inbox']), ...ref }),
  z.strictObject({ type: z.literal('ready'), preference: art, avoid: z.array(z.string()).max(11), ...ref }),
  z.strictObject({ type: z.literal('send'), art, greeting, version: z.int().positive(), ...ref }),
  z.strictObject({ type: z.literal('receive'), version: z.int().positive(), ...ref }),
])
const commands = z.discriminatedUnion('type', [
  ...play.options,
  z.strictObject({ type: z.literal('block'), alias: z.string(), ...ref }),
  z.strictObject({
    type: z.literal('report'),
    alias: z.string(),
    category: z.enum(['Harassment', 'Privacy', 'Other']),
    ...ref,
  }),
  z.strictObject({
    type: z.literal('review'),
    caseId: z.uuid(),
    action: z.enum(['Quarantine', 'Suspend', 'Restore']),
    reason: z.enum(['Safety', 'Evidence reviewed', 'Appeal upheld']),
    ...ref,
  }),
  z.strictObject({ type: z.literal('appeal'), caseId: z.uuid(), ...ref }),
  z.strictObject({ type: z.literal('list'), theme }),
  z.strictObject({ type: z.literal('request'), consent: z.literal(true), ...ref }),
  z.strictObject({ type: z.literal('cancel'), ...ref }),
  z.strictObject({ type: z.enum(['approve', 'decline']), alias: z.string().max(40), ...ref }),
  z.strictObject({ type: z.literal('unlist'), ...ref }),
])
export type Pilot = { hosts: readonly string[]; eligible: readonly string[]; reviewers: string[] }
export function covered(pilot: Pilot) {
  return (
    new Set(pilot.reviewers.filter((u) => u && !pilot.eligible.includes(u) && !pilot.hosts.includes(u)))
      .size >= 2
  )
}
type Decision = { actor: string; action: 'Quarantine' | 'Suspend' | 'Restore'; reason: string; time: number }
type Incident = {
  id: string
  target: string
  reporter: string
  category: string
  history: Decision[]
  appealed: boolean
}
type Block = [string, string]
const blocked = (pairs: Block[], a: string, b: string) =>
  pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
function held(r: Exchange, pairs: Block[]) {
  return (
    r.cases.some((c) => ['Quarantine', 'Suspend'].includes(c.history.at(-1)?.action ?? '')) ||
    r.phase === 'Hold' ||
    r.edges?.some(([a, b]) => blocked(pairs, a, b))
  )
}
type Applicant = {
  preference?: string
  avoid?: string[]
  subject: string
  alias: string
  state: 'Pending' | 'Withdrawn' | 'Declined' | 'Approved'
}
function applicant(subject: string, others: Applicant[]): Applicant {
  const animals = ['Hare', 'Robin', 'Panda', 'Otter', 'Bear', 'Fox', 'Finch', 'Owl']
  const choices = ['Cinnamon', 'Snowy', 'Mint', 'Frosted', 'Golden', 'Silver', 'Cocoa', 'Velvet']
    .flatMap((a) => animals.map((b) => a + ' ' + b))
    .filter((name) => !others.some((x) => x.alias === name))
  if (!choices.length) throw new RoomError('PAUSED')
  return { subject, alias: choices[randomInt(choices.length)], state: 'Pending' }
}
type Delivery = { from: string; to: string; art: string; greeting: string; received: boolean }
type Exchange = {
  phase?: 'Confirming' | 'Sending' | 'Complete' | 'Hold'
  version?: number
  edges?: [string, string][]
  deliveries?: Delivery[]
  id: string
  revision: number
  theme: z.infer<typeof theme>
  deadline: number
  owner: string
  listed: boolean
  cases: Incident[]
  applicants: Applicant[]
  members: string[]
}

export function listing(r: Exchange, now: number) {
  if (!r.listed || r.deadline + (r.phase ? 7 * 86400000 : 0) <= now) return
  const { id, revision, theme, deadline } = r
  return {
    id,
    revision,
    theme,
    deadline,
    count: r.members.length,
    status: r.phase ?? (r.members.length >= 12 ? 'Full' : 'Open'),
  }
}

function exchange(r: Exchange, user: string, cmd: z.infer<typeof play>, pairs: Block[]) {
  const self = r.applicants.find((a) => a.subject === user && a.state === 'Approved')
  if (!self) throw new RoomError('FORBIDDEN')
  const seats = r.applicants.filter((a) => a.state === 'Approved')
  const exclusions: [string, string][] = [
    ...pairs.filter(([a, b]) => r.members.includes(a) && r.members.includes(b)),
    ...seats.flatMap((a) => (a.avoid ?? []).map((b) => [a.subject, b] as [string, string])),
  ]
  if (cmd.type === 'leave') {
    if (r.phase === 'Complete' || !r.phase) throw new RoomError('PAUSED')
    self.state = 'Withdrawn'
    r.members = r.members.filter((u) => u !== user)
    if (r.edges && r.phase === 'Sending') {
      const result = repair({
        previous: r.edges,
        exclusions,
        departed: [user],
        locks: (r.deliveries ?? []).map((d) => [d.from, d.to]),
      })
      if (result.kind === 'draw') {
        r.edges = result.edges.map(([a, b]) => [a, b])
        r.version = (r.version ?? 1) + 1
      } else r.phase = 'Hold'
    } else r.phase = 'Hold'
    return
  }
  if (cmd.type === 'lock') {
    if (user !== r.owner || r.phase || r.members.length < 4) throw new RoomError('PAUSED')
    r.phase = 'Confirming'
    for (const a of r.applicants) if (a.state === 'Pending') a.state = 'Declined'
    return
  }
  if (cmd.type === 'ready') {
    if (r.phase !== 'Confirming') throw new RoomError('PAUSED')
    self.preference = cmd.preference
    self.avoid = cmd.avoid.map((alias) => {
      const target = seats.find((a) => a.alias === alias && a !== self)
      if (!target) throw new RoomError('INVALID')
      return target.subject
    })
    return
  }
  if (cmd.type === 'draw') {
    if (user !== r.owner || r.phase !== 'Confirming' || seats.some((a) => !a.preference))
      throw new RoomError('PAUSED')
    const result = draw(r.members, exclusions)
    if (result.kind !== 'draw') throw new RoomError('INFEASIBLE')
    r.phase = 'Sending'
    r.version = 1
    r.edges = result.edges.map(([a, b]) => [a, b])
    r.deliveries = []
    return
  }
  if (r.phase !== 'Sending' || !r.edges || !r.deliveries) throw new RoomError('PAUSED')
  const to = r.edges.find(([a]) => a === user)?.[1]
  const incoming = r.deliveries.find((d) => d.to === user)
  if (!to) throw new RoomError('FORBIDDEN')
  if (cmd.type === 'send') {
    if (cmd.version !== r.version || r.deliveries.some((d) => d.from === user)) throw new RoomError('STALE')
    r.deliveries.push({ from: user, to, art: cmd.art, greeting: cmd.greeting, received: false })
  } else if (cmd.type === 'receive') {
    if (!incoming || incoming.received || cmd.version !== r.version) throw new RoomError('STALE')
    incoming.received = true
    if (r.deliveries.filter((d) => d.received).length === seats.length) r.phase = 'Complete'
  } else if (cmd.type === 'inbox' && !incoming) throw new RoomError('UNAVAILABLE')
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
  // One guard per small, closed pilot. Serialize new blocks against concurrent admissions and sends.
  const guard = key('PILOT', 'BLOCKS')
  async function safety() {
    const row = (await client.send(new GetItemCommand({ TableName, Key: guard, ConsistentRead: true }))).Item
    return { pairs: JSON.parse(row?.body.S ?? '[]') as Block[], version: Number(row?.revision.N ?? 0) }
  }
  async function directory(p?: Principal, open?: { id: string; type: 'reveal' | 'inbox'; revision: number }) {
    const { pairs } = await safety()
    const rows = await read()
    return rows.flatMap((r) => {
      const card = listing(r, Date.now())
      if (!card) return []
      const paused = held(r, pairs) || !covered(pilot)
      if (paused) card.status = 'Paused'
      if (!p) return [card]
      const owner = r.owner === p.subject
      const self = r.applicants.find((a) => a.subject === p.subject)
      const gift = r.deliveries?.find((d) => d.to === p.subject)
      const recipient = r.applicants.find((a) => a.subject === r.edges?.find(([u]) => u === p.subject)?.[1])
      const show = !paused && open?.id === r.id && open.revision === r.revision && r.phase === 'Sending'
      const reviewer = pilot.reviewers.includes(p.subject) && !pilot.eligible.includes(p.subject)
      const allowed =
        pilot.eligible.includes(p.subject) && !r.members.some((u) => blocked(pairs, p.subject, u))
      const aliasOf = (u: string) => r.applicants.find((a) => a.subject === u)?.alias
      const peers = r.applicants.filter((a) => a.subject !== p.subject && a.state === 'Approved')
      return [
        {
          ...card,
          ...(reviewer
            ? {
                cases: r.cases.map((c) => ({
                  id: c.id,
                  alias: aliasOf(c.target),
                  category: c.category,
                  action: c.history.at(-1)?.action,
                  appealed: c.appealed,
                  canReview: !c.appealed || c.history.at(-1)?.actor !== p.subject,
                })),
              }
            : {}),
          ...(self?.state === 'Approved'
            ? {
                readyCount: r.applicants.filter((a) => a.preference && a.state === 'Approved').length,
                ready: !!self.preference,
                preference: self.preference,
                avoid: peers.filter((a) => self.avoid?.includes(a.subject)).map((a) => a.alias),
                version: r.version,
                sent: r.deliveries?.some((d) => d.from === p.subject),
                arrived: !!gift,
                received: gift?.received,
                ...(show && open?.type === 'reveal' && recipient
                  ? { recipient: recipient.alias, style: recipient.preference }
                  : {}),
                ...(show && open?.type === 'inbox' && gift
                  ? { postcard: { art: gift.art, greeting: gift.greeting } }
                  : {}),
                peers: peers.map((a) => ({
                  alias: a.alias,
                  hidden: pairs.some(([x, y]) => x === p.subject && y === a.subject),
                  reported: r.cases.some((c) => c.reporter === p.subject && c.target === a.subject),
                })),
                appeals: r.cases
                  .filter(
                    (c) =>
                      c.target === p.subject &&
                      !c.appealed &&
                      ['Suspend', 'Quarantine'].includes(c.history.at(-1)?.action ?? ''),
                  )
                  .map((c) => c.id),
              }
            : {}),
          owner,
          eligible: allowed,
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
    const { pairs, version } = await safety()
    const eligible = (u: string) => covered(pilot) && pilot.eligible.includes(u)
    let r: Exchange
    if (cmd.type === 'list') {
      if (!eligible(user) || !pilot.hosts.includes(user)) throw new RoomError('FORBIDDEN')
      const creator = applicant(user, [])
      r = {
        id: randomUUID(),
        revision: 0,
        theme: cmd.theme,
        owner: user,
        deadline: now + 2 * 86400000,
        listed: true,
        cases: [],
        members: [user],
        applicants: [{ ...creator, state: 'Approved' }],
      }
    } else {
      r = (await read(cmd.id))[0]
      if (!r || !listing(r, now)) throw new RoomError('UNAVAILABLE')
      if (r.revision !== cmd.revision) throw new RoomError('STALE')
      const self = r.applicants.find((a) => a.subject === user)
      if (cmd.type === 'report' || cmd.type === 'block') {
        const target = r.applicants.find((a) => a.alias === cmd.alias && a.state === 'Approved')?.subject
        if (!target || target === user || self?.state !== 'Approved') throw new RoomError('FORBIDDEN')
        if (cmd.type === 'block') {
          if (!pairs.some(([x, y]) => x === user && y === target)) pairs.push([user, target])
        } else {
          if (r.cases.some((c) => c.reporter === user && c.target === target)) throw new RoomError('STALE')
          r.cases.push({
            id: randomUUID(),
            target,
            reporter: user,
            category: cmd.category,
            history: [],
            appealed: false,
          })
        }
      } else if (cmd.type === 'review' || cmd.type === 'appeal') {
        const c = r.cases.find((c) => c.id === cmd.caseId)
        if (!c) throw new RoomError('FORBIDDEN')
        const last = c.history.at(-1)
        if (cmd.type === 'appeal') {
          if (c.target !== user || !last || last.action === 'Restore' || c.appealed)
            throw new RoomError('FORBIDDEN')
          c.appealed = true
        } else {
          if (
            !pilot.reviewers.includes(user) ||
            pilot.eligible.includes(user) ||
            (c.appealed && last?.actor === user)
          )
            throw new RoomError('FORBIDDEN')
          if (c.history.length >= 12) throw new RoomError('PAUSED')
          c.history.push({ actor: user, action: cmd.action, reason: cmd.reason, time: now })
          c.appealed = false
        }
      } else if (cmd.type !== 'cancel' && (held(r, pairs) || !covered(pilot))) throw new RoomError('PAUSED')
      else if (
        cmd.type === 'lock' ||
        cmd.type === 'ready' ||
        cmd.type === 'draw' ||
        cmd.type === 'send' ||
        cmd.type === 'receive' ||
        cmd.type === 'leave' ||
        cmd.type === 'reveal' ||
        cmd.type === 'inbox'
      ) {
        if (!eligible(user)) throw new RoomError('FORBIDDEN')
        exchange(r, user, cmd, pairs)
        if (cmd.type === 'reveal' || cmd.type === 'inbox')
          return directory(p, { id: r.id, revision: r.revision, type: cmd.type })
      } else if (r.phase) throw new RoomError('PAUSED')
      else if (cmd.type === 'request') {
        if (!eligible(user) || r.members.some((u) => blocked(pairs, user, u)))
          throw new RoomError('FORBIDDEN')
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
          if (!('alias' in cmd)) throw new RoomError('INVALID')
          const target = r.applicants.find((a) => a.alias === cmd.alias && a.state === 'Pending')
          if (!target) throw new RoomError('STALE')
          if (cmd.type === 'decline') target.state = 'Declined'
          else {
            if (
              !eligible(target.subject) ||
              r.members.some((u) => blocked(pairs, target.subject, u)) ||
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
    const check = version
      ? { ConditionExpression: 'revision = :v', ExpressionAttributeValues: { ':v': num(version) } }
      : { ConditionExpression: 'attribute_not_exists(PK)' }
    const previous = r.revision++
    try {
      await client.send(
        new TransactWriteItemsCommand({
          TransactItems: [
            cmd.type === 'block'
              ? {
                  Put: {
                    TableName,
                    Item: { ...guard, revision: num(version + 1), body: str(JSON.stringify(pairs)) },
                    ...check,
                  },
                }
              : { ConditionCheck: { TableName, Key: guard, ...check } },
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
