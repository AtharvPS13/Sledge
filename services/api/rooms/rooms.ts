import { randomBytes, createHash } from 'node:crypto';
import { DynamoDBClient, TransactionCanceledException, TransactionConflictException, GetItemCommand, TransactGetItemsCommand, TransactWriteItemsCommand, type AttributeValue } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import { roomResponse, roomTitle, pins as pinsSchema, type Pins, type RoomVM } from '../../../packages/contracts/index.ts';
import type { PublicJob, Witness } from '../../../packages/verification/index.ts';
import type { Principal } from '../auth/principal.ts';

const second = 1000, hour = 3600 * second, day = 24 * hour;
export const id = () => randomBytes(16).toString('base64url');
export const key = (pk: string, sk: string) => ({ PK: { S: pk }, SK: { S: sk } });
export const num = (n: number) => ({ N: String(n) });
export const str = (s: string) => ({ S: s });
export const profileKey = (p: Principal) => key('U#' + p.subject, 'PROFILE');
export const roomKey = (rid: string) => key('R#' + rid, 'STATE');
const ledgerKey = (p: Principal, k: string) => key('U#' + p.subject, 'CMD#CREATE#' + k);
const time = z.iso.datetime({ offset: true }).transform(s => new Date(s).toISOString());
const termsSchema = z.strictObject({
  title: roomTitle,
  budgetINR: z.int().min(0).max(100000),
  joinBy: time, sendBy: time, openAt: time, plays: z.boolean(),
  giftMode: z.enum(['bought', 'handmade', 'digital', 'either']),
  settlement: z.enum(['server-only', 'solana-devnet-memo']),
});
export type CreateRoom = z.input<typeof termsSchema>;
export type Seat = {
  seat: string; subject: string; display: string; active: boolean; readyEpoch: number | null;
  wish: string[]; avoidSeatIds: string[]; joinedRevision?: number; notice?: RoomVM['self']['notice'];
};
export type Edge = { giver: string; receiver: string; assignmentId: string; incomingRef: string; version: number;
  status: 'unseen'|'opened'|'acknowledged'|'reserved'|'bought'|'sent'|'received'; openedVersion: number | null; ackVersion: number | null };
export type PendingDraw = { job: PublicJob; edges: Edge[]; witnesses: Witness[] };
export type RoomState = {
  id: string; owner: string; terms: z.output<typeof termsSchema>; termsDigest: string;
  phase: RoomVM['phase']; revision: number; epoch: number; activeVersion: number | null;
  expiresAt: string; seats: Seat[]; pins?: Pins;
  invites?: { id: string; digest: string; emailMac: string; expiresAt: string }[];
  exitQueue?: string[]; nextActionAt?: string; untrackedPurchase?: boolean;
  confirmBy?: string; edges?: Edge[];
  pending?: PendingDraw; anchor?: Omit<PendingDraw, 'edges'> & { signature: string };
  settledHead?: { version: number; root: string }; closeReason?: 'complete'|'incomplete';
};
export type Item = Record<string, AttributeValue>;
export class RoomError extends Error {
  readonly code: 'INVALID'|'UNAUTHENTICATED'|'UNAVAILABLE'|'EXPIRED'|'KEY_REUSED'|'RETRY'|'PAUSED'|'STALE'|'FORBIDDEN'|'RATE_LIMITED'|'INFEASIBLE'|'LOCKED';
  constructor(code: RoomError['code']) { super(code); this.code = code; }
}
export function validPrincipal(p: Principal) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(p.subject) || !Number.isSafeInteger(p.issuedAt) || p.issuedAt <= 0) {
    throw new RoomError('UNAUTHENTICATED');
  }
}
export function enabled(item: Item | undefined, p: Principal) {
  const cutoff = Number(item?.sessionCutoff?.N);
  if (item?.disabled?.BOOL !== false || !Number.isSafeInteger(cutoff) || cutoff < 0 || cutoff >= p.issuedAt) {
    throw new RoomError('UNAUTHENTICATED');
  }
}
export function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('base64url');
}
export function parseState(item: Item | undefined): RoomState {
  if (!item?.state?.S) throw new RoomError('UNAVAILABLE');
  // The state is written only by trusted typed services; never deserialize a request into it.
  const state = JSON.parse(item.state.S) as RoomState;
  if (String(state.revision) !== item.revision?.N || state.expiresAt !== item.expiresAt?.S) {
    throw new RoomError('RETRY');
  }
  return state;
}
export function encodeRoom(state: RoomState): Item {
  const body = JSON.stringify(state);
  if (Buffer.byteLength(body, 'utf8') > 120 * 1024) throw new RoomError('INVALID');
  const due = state.nextActionAt;
  return { ...roomKey(state.id), state: str(body),
    ...(due ? { duePK: str('REPAIR'), dueSK: str(due + '#' + state.id) } : {}),
    revision: num(state.revision), expiresAt: str(state.expiresAt),
    purgeAtEpoch: num(Math.floor(Date.parse(state.expiresAt) / second)) };
}

// A room's private state never gets spread into a response.
export function project(state: RoomState, subject: string, now: number) {
  const active = state.seats.filter(s => s.active);
  const self = active.find(s => s.subject === subject);
  const host = state.owner === subject;
  if (!host && !self) throw new RoomError('UNAVAILABLE');
  if (host && state.terms.plays && !self) throw new RoomError('UNAVAILABLE');
  if (!(Date.parse(state.expiresAt) > now)) throw new RoomError('EXPIRED');
  const ready = (s: Seat) => s.readyEpoch === state.epoch;
  const t = state.terms;
  const common = {
    id: state.id, title: t.title, phase: state.phase, revision: state.revision, epoch: state.epoch,
    activeVersion: state.activeVersion, budgetINR: t.budgetINR, joinBy: t.joinBy, sendBy: t.sendBy,
    openAt: t.openAt, giftMode: t.giftMode, mode: t.settlement,
    ...(state.phase === 'confirming' && state.confirmBy ? { confirmBy: state.confirmBy } : {}),
    ...(state.phase === 'closed' && state.closeReason ? { closeReason: state.closeReason } : {}),
    ...(state.pins ? { pins: state.pins } : {}),
    summary: { active: active.length, ready: active.filter(ready).length },
    self: { seat: self?.seat ?? null, ready: !!self && ready(self),
      notice: state.phase === 'active' || state.phase === 'hold' ? self?.notice ?? null : null },
  };
  const preDraw = state.phase === 'open' || state.phase === 'confirming';
  const incoming = state.phase === 'active' && self && state.edges?.find(e => e.receiver === self.seat && e.version === state.activeVersion && e.status === 'sent');
  const data = host ? {
    ...common, role: self ? 'playing-host' : 'non-playing-host',
    can: state.phase === 'open' ? ['createInvite','revokeInvite','freeze','close','leave','report']
      : state.phase === 'confirming' ? ['draw','close','leave','report']
      : state.phase === 'closed' ? ['report']
      : state.phase === 'active' || state.phase === 'hold' ? ['close','report','leave'] : ['report','leave'],
    ...(preDraw ? { readiness: active.map(s => ({ seat: s.seat, display: s.display, ready: ready(s) })) } : {}),
    ...(state.phase === 'open' ? { unusedInvites: (state.invites ?? []).filter(i => Date.parse(i.expiresAt) > now).map(i => ({ id: i.id, expiresAt: i.expiresAt })) } : {}),
  } : {
    ...common, role: 'participant',
    ...(incoming ? { incoming: { version: incoming.version, incomingRef: incoming.incomingRef } } : {}),
    can: preDraw ? ['saveCard','ready','leave','report'] : state.phase === 'closed' ? ['report']
      : state.phase === 'active' ? ['open','leave','report',...(incoming ? ['received'] : [])] : ['leave','report'],
    ...(preDraw ? {
      roster: active.filter(s => s !== self).map(s => ({ seat: s.seat, display: s.display })),
      ownDraft: { wish: self!.wish, avoidSeatIds: self!.avoidSeatIds },
    } : {}),
  };
  return roomResponse.parse({ data, revision: state.revision, activeVersion: state.activeVersion, serverTime: new Date(now).toISOString() });
}
export const authCondition = (TableName: string, p: Principal) => ({
    TableName, Key: profileKey(p), ConditionExpression: 'disabled = :no AND sessionCutoff >= :zero AND sessionCutoff < :issued',
    ExpressionAttributeValues: { ':no': { BOOL: false }, ':zero': num(0), ':issued': num(p.issuedAt) },
});

// Only retry a known conflict, never an ambiguous write or a failed condition.
// Keep post-commit reads separate so retrying a read cannot replay a mutation.
export async function retryConflict<T>(send: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await send(); }
    catch (error) {
      const reasons = error instanceof TransactionCanceledException ? error.CancellationReasons : undefined;
      const conflict = error instanceof TransactionConflictException ||
        (reasons?.some(r => r.Code === 'TransactionConflict') &&
         reasons.every(r => r.Code === 'None' || r.Code === 'TransactionConflict'));
      if (!conflict || attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, (25 + Math.random() * 25) * 2 ** attempt));
    }
  }
}

export function createRoomService(client: DynamoDBClient, TableName: string,
  options: { clock?: () => number; anchoring?: Omit<Pins, 'handle'>;
    admission?: 'server-only' | 'solana-devnet-memo' | 'paused' } = {}) {
  const clock = options.clock ?? Date.now;
  async function get(Key: Item) {
    return (await client.send(new GetItemCommand({ TableName, Key, ConsistentRead: true }))).Item;
  }
  async function load(p: Principal, rid: string) {
    validPrincipal(p);
    if (typeof rid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(rid)) throw new RoomError('INVALID');
    const result = await retryConflict(() => client.send(new TransactGetItemsCommand({ TransactItems: [
      { Get: { TableName, Key: profileKey(p) } }, { Get: { TableName, Key: roomKey(rid) } },
    ] })));
    enabled(result.Responses?.[0].Item, p);
    return parseState(result.Responses?.[1].Item);
  }
  async function read(p: Principal, rid: string) {
    const state = await load(p, rid);
    return project(state, p.subject, clock());
  }
  async function create(p: Principal, idempotency: string, request: unknown) {
    validPrincipal(p);
    if (!z.uuid().safeParse(idempotency).success) throw new RoomError('INVALID');
    const parsed = termsSchema.safeParse(request);
    if (!parsed.success) throw new RoomError('INVALID');
    const terms = parsed.data;
    const hash = digest(terms);
    const cmdKey = ledgerKey(p, idempotency.toLowerCase());
    async function replay(now: number) {
      const ledger = await get(cmdKey);
      if (!ledger || !(Number(ledger.until?.N) > now)) return undefined;
      if (ledger.digest?.S !== hash) throw new RoomError('KEY_REUSED');
      if (!ledger.room?.S) throw new RoomError('RETRY');
      return read(p, ledger.room.S);
    }
    // Auth before ledger lookup: disabled subjects may not probe even their old commands.
    enabled(await get(profileKey(p)), p);
    const previous = await replay(clock());
    if (previous) return previous;
    if (options.admission === 'paused' || (options.admission && terms.settlement !== options.admission)) {
      throw new RoomError('PAUSED');
    }
    const now = clock();
    const join = Date.parse(terms.joinBy), send = Date.parse(terms.sendBy), open = Date.parse(terms.openAt);
    if (!(now < join && join + 2 * hour <= send && send <= open && open <= now + 30 * day)) throw new RoomError('INVALID');
    if (terms.settlement !== 'server-only' && !options.anchoring) throw new RoomError('PAUSED');
    const state: RoomState = {
      id: id(), owner: p.subject, terms, termsDigest: hash, phase: 'open',
      revision: 0, epoch: 0, activeVersion: null, expiresAt: new Date(open + 14 * day).toISOString(),
      seats: terms.plays ? [{ seat: id(), subject: p.subject, display: 'Host', active: true, readyEpoch: null, wish: [], avoidSeatIds: [] }] : [],
      ...(terms.settlement === 'solana-devnet-memo' && options.anchoring
        ? { pins: pinsSchema.parse({ ...options.anchoring, handle: id() }) } : {}),
    };
    const pointer = { ...key('U#' + p.subject, 'R#' + state.id), room: str(state.id), role: str('host'), purgeAtEpoch: num(Math.floor(Date.parse(state.expiresAt) / second)) };
    const ledger = { ...cmdKey, digest: str(hash), room: str(state.id), until: num(now + day),
      purgeAtEpoch: num(Math.ceil((now + day) / second)) };
    try {
      await retryConflict(() => client.send(new TransactWriteItemsCommand({ TransactItems: [
        { ConditionCheck: authCondition(TableName, p) },
        { Put: { TableName, Item: encodeRoom(state), ConditionExpression: 'attribute_not_exists(PK)' } },
        { Put: { TableName, Item: pointer, ConditionExpression: 'attribute_not_exists(PK)' } },
        { Put: { TableName, Item: ledger, ConditionExpression: 'attribute_not_exists(PK) OR #until <= :now',
          ExpressionAttributeNames: { '#until': 'until' }, ExpressionAttributeValues: { ':now': num(now) } } },
      ] })));
    } catch {
      // A timeout may mean the write succeeded. Never invent success or create another room.
      enabled(await get(profileKey(p)), p);
      for (let i = 0; i < 4; i++) {
        const won = await replay(clock());
        if (won) return won;
        await new Promise(resolve => setTimeout(resolve, 20 * (i + 1)));
      }
      throw new RoomError('RETRY');
    }
    return read(p, state.id);
  }
  return { create, read, load };
}
