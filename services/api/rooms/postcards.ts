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
const category = z.enum(['Harassment', 'Privacy', 'Other'])
const policyVersion = 1
const answer = z.strictObject({ promptId: z.literal('BooksOrCocoa'), choice: z.enum(['Books', 'Cocoa']) })
const play = z.discriminatedUnion('type', [
  z.strictObject({ type: z.enum(['lock', 'draw', 'leave', 'reveal', 'inbox']), ...ref }),
  z.strictObject({ type: z.literal('ready'), preference: art, avoid: z.array(z.string()).max(11), ...ref }),
  z.strictObject({ type: z.literal('send'), art, greeting, version: z.int().positive(), ...ref }),
  z.strictObject({ type: z.literal('receive'), version: z.int().positive(), ...ref }),
])
const commands = z.discriminatedUnion('type', [
  ...play.options,
  z.strictObject({ type: z.literal('promptConsent'), policyVersion: z.literal(policyVersion), accepted: z.boolean(), ...ref }),
  z.strictObject({ type: z.literal('prompt'), ...answer.shape, ...ref }),
  z.strictObject({ type: z.literal('hidePrompt'), contentId: z.uuid(), ...ref }),
  z.strictObject({ type: z.literal('reportPrompt'), contentId: z.uuid(), category, ...ref }),
  z.strictObject({ type: z.literal('block'), alias: z.string(), ...ref }),
  z.strictObject({
    type: z.literal('report'),
    alias: z.string(),
    category,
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
function reviewer(pilot: Pilot, user: string) {
  return !!user && pilot.reviewers.includes(user) && !pilot.hosts.includes(user) && !pilot.eligible.includes(user)
}
export function covered(pilot: Pilot) {
  return new Set(pilot.reviewers.filter((u) => reviewer(pilot, u))).size >= 2
}
type Evidence = z.infer<typeof answer> & { contentId: string }
type Prompt = Evidence & { author: string; time: number; hiddenBy: string[]; withdrawn?: boolean }
function evidence({ contentId, promptId, choice }: Prompt): Evidence {
  return { contentId, promptId, choice }
}
type Decision = { actor: string; action: 'Quarantine' | 'Suspend' | 'Restore'; reason: string; time: number }
type Incident = {
  id: string
  target: string
  reporter: string
  category: string
  prompt?: Evidence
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
  promptPolicy?: number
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
  prompts?: Prompt[]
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

// Keep unrelated seats, delivery history and moderation holds. Never silently
// redraw an assignment that somebody may have opened before account removal.
export function scrubPostcard(body: string, subject: string) {
  const room: Exchange = JSON.parse(body)
  const keep = (user: string) => user !== subject
  const owner = room.owner === subject
  if (owner) {
    room.owner = ''
    if (!room.phase) room.listed = false
  }
  if (room.phase && room.phase !== 'Complete' && (owner || room.members.includes(subject))) room.phase = 'Hold'
  room.members = room.members.filter(keep)
  room.applicants = room.applicants.filter(a => keep(a.subject))
  for (const a of room.applicants) if (a.avoid) a.avoid = a.avoid.filter(keep)
  room.edges = room.edges?.filter(pair => !pair.includes(subject))
  room.deliveries = room.deliveries?.filter(d => keep(d.from) && keep(d.to))
  room.prompts = room.prompts?.filter(post => keep(post.author))
  for (const post of room.prompts ?? []) post.hiddenBy = post.hiddenBy.filter(keep)
  for (const incident of room.cases) {
    if (incident.target === subject) incident.target = ''
    if (incident.reporter === subject) incident.reporter = ''
    for (const decision of incident.history) if (decision.actor === subject) decision.actor = ''
  }
  if (JSON.stringify(room) === body) return
  room.revision++
  return JSON.stringify(room)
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

const beforeDraw = (r: Exchange) => !r.phase || r.phase === 'Confirming'

function visiblePrompts(r: Exchange, user: string, pairs: Block[], pilot: Pilot) {
  const visible = []
  for (const post of r.prompts ?? []) {
    if (post.hiddenBy.includes(user)) {
      visible.push({ contentId: post.contentId, hidden: true })
      continue
    }
    const author = r.applicants.find((a) => a.subject === post.author)
    if (post.withdrawn || !pilot.eligible.includes(post.author) || author?.state !== 'Approved' ||
        author.promptPolicy !== policyVersion || blocked(pairs, user, post.author)) continue
    visible.push({ ...evidence(post), alias: author.alias })
  }
  return visible
}

export function postcards(client: DynamoDBClient, TableName: string, pilot: Pilot, clock = Date.now) {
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
    // A configured reviewer may not have signed in yet. A disabled profile,
    // however, can no longer hear appeals and must not count toward coverage.
    const [guardRead, reviewers] = await Promise.all([
      client.send(new GetItemCommand({ TableName, Key: guard, ConsistentRead: true })),
      Promise.all(pilot.reviewers.map(async subject => {
        const { Item } = await client.send(new GetItemCommand({
          TableName, Key: key('U#' + subject, 'PROFILE'), ConsistentRead: true, ProjectionExpression: 'disabled',
        }))
        return Item && Item.disabled?.BOOL !== false ? '' : subject
      })),
    ])
    const row = guardRead.Item
    return { pairs: JSON.parse(row?.body.S ?? '[]') as Block[], version: Number(row?.revision.N ?? 0),
      staffed: covered({ ...pilot, reviewers }) }
  }
  async function directory(p?: Principal, open?: { id: string; type: 'reveal' | 'inbox'; revision: number }) {
    const { pairs, staffed } = await safety()
    const rows = await read()
    return rows.flatMap((r) => {
      const card = listing(r, clock())
      if (!card) return []
      const paused = held(r, pairs) || !staffed
      if (paused) card.status = 'Paused'
      if (!p) return [card]
      const owner = r.owner === p.subject
      const self = r.applicants.find((a) => a.subject === p.subject)
      const gift = r.deliveries?.find((d) => d.to === p.subject)
      const recipient = r.applicants.find((a) => a.subject === r.edges?.find(([u]) => u === p.subject)?.[1])
      const show = !paused && open?.id === r.id && open.revision === r.revision && r.phase === 'Sending'
      const canReview = !owner && !self && reviewer(pilot, p.subject)
      const allowed =
        pilot.eligible.includes(p.subject) && !r.members.some((u) => blocked(pairs, p.subject, u))
      const aliasOf = (u: string) => r.applicants.find((a) => a.subject === u)?.alias
      const peers = r.applicants.filter((a) => a.subject !== p.subject && a.state === 'Approved')
      return [
        {
          ...card,
          ...(canReview
            ? {
                cases: r.cases.map((c) => ({
                  id: c.id,
                  alias: aliasOf(c.target) ?? 'Former player',
                  category: c.category,
                  ...(c.prompt ? { prompt: c.prompt } : {}),
                  action: c.history.at(-1)?.action,
                  appealed: c.appealed,
                  canReview: !c.appealed || c.history.at(-1)?.actor !== p.subject,
                })),
              }
            : {}),
          ...(self?.state === 'Approved'
            ? {
                ...(!paused && beforeDraw(r) && pilot.eligible.includes(p.subject) && self.promptPolicy === policyVersion
                  ? { prompts: visiblePrompts(r, p.subject, pairs, pilot) }
                  : {}),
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
                  reported: r.cases.some((c) => !c.prompt && c.reporter === p.subject && c.target === a.subject),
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
      now = clock(),
      user = p.subject
    const { pairs, version, staffed } = await safety()
    const eligible = (u: string) => staffed && pilot.eligible.includes(u)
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
      if (cmd.type === 'promptConsent' || cmd.type === 'prompt') {
        if (self?.state !== 'Approved' || !pilot.eligible.includes(user)) throw new RoomError('FORBIDDEN')
        if (cmd.type === 'promptConsent' && !cmd.accepted) {
          delete self.promptPolicy
          for (const post of r.prompts ?? []) if (post.author === user) post.withdrawn = true
        } else {
          if (!beforeDraw(r) || !staffed || held(r, pairs)) throw new RoomError('PAUSED')
          if (cmd.type === 'promptConsent') self.promptPolicy = cmd.policyVersion
          else {
            if (self.promptPolicy !== policyVersion) throw new RoomError('FORBIDDEN')
            const posts = (r.prompts ??= [])
            const mine = posts.filter((post) => post.author === user)
            if (mine.length >= 3) throw new RoomError('PAUSED')
            if (mine.length && now - mine[mine.length - 1].time < 60_000) throw new RoomError('RATE_LIMITED')
            posts.push({
              promptId: cmd.promptId, choice: cmd.choice, contentId: randomUUID(),
              author: user, time: now, hiddenBy: [],
            })
          }
        }
      } else if (cmd.type === 'hidePrompt' || cmd.type === 'reportPrompt') {
        const post = r.prompts?.find((item) => item.contentId === cmd.contentId)
        if (!post || post.author === user || self?.state !== 'Approved' ||
            !pilot.eligible.includes(user) || self.promptPolicy !== policyVersion) throw new RoomError('FORBIDDEN')
        if (!post.hiddenBy.includes(user) && (post.withdrawn || !pilot.eligible.includes(post.author) ||
            blocked(pairs, user, post.author))) throw new RoomError('FORBIDDEN')
        if (cmd.type === 'hidePrompt') {
          if (!post.hiddenBy.includes(user)) post.hiddenBy.push(user)
        } else {
          if (r.cases.some((c) => c.reporter === user && c.prompt?.contentId === post.contentId))
            throw new RoomError('STALE')
          r.cases.push({
            id: randomUUID(), target: post.author, reporter: user, category: cmd.category,
            prompt: evidence(post), history: [], appealed: false,
          })
        }
      } else if (cmd.type === 'report' || cmd.type === 'block') {
        const target = r.applicants.find((a) => a.alias === cmd.alias && a.state === 'Approved')?.subject
        if (!target || target === user || self?.state !== 'Approved') throw new RoomError('FORBIDDEN')
        if (cmd.type === 'block') {
          if (!pairs.some(([x, y]) => x === user && y === target)) pairs.push([user, target])
        } else {
          if (r.cases.some((c) => !c.prompt && c.reporter === user && c.target === target)) throw new RoomError('STALE')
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
            !reviewer(pilot, user) || self || r.owner === user ||
            (c.appealed && last?.actor === user)
          )
            throw new RoomError('FORBIDDEN')
          if (c.history.length >= 12) throw new RoomError('PAUSED')
          c.history.push({ actor: user, action: cmd.action, reason: cmd.reason, time: now })
          c.appealed = false
        }
      } else if (cmd.type !== 'cancel' && (held(r, pairs) || !staffed)) throw new RoomError('PAUSED')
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
