import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { ConditionalCheckFailedException, DynamoDBClient, GetItemCommand, TransactGetItemsCommand,
  TransactWriteItemsCommand, UpdateItemCommand, type TransactWriteItem } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import type { Principal } from '../auth/principal.ts';
import { authCondition, createRoomService, digest, enabled, encodeRoom, id, key, num, parseState,
  profileKey, roomKey, RoomError, str, validPrincipal, type Item, type RoomState } from './rooms.ts';

export type VerifiedPrincipal = Principal & { email: string };
const DAY = 86_400_000, WINDOW = 600_000;
const safeId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const inviteToken = z.string().regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/);
const email = z.string().trim().toLowerCase().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
const plain = (max: number) => z.string().trim().min(1).max(max)
  .refine(s => !/[<>\u0000-\u001f]|(?:https?:\/\/|www\.|\S+@\S+)|(?:\d[\s().+-]*){7,}/i.test(s));
const joinBody = z.strictObject({ token: inviteToken, alias: plain(32), termsDigest: z.string().length(43), consent: z.literal(true) });
const cardBody = z.strictObject({ rosterEpoch: z.int().nonnegative(), wish: z.array(plain(100)).max(3),
  avoidSeatIds: z.array(safeId).max(11).refine(v => new Set(v).size === v.length) });
const readyBody = z.strictObject({ rosterEpoch: z.int().nonnegative(), consent: z.literal(true) });
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new RoomError('INVALID');
  return r.data;
}
const tokenDigest = (token: string) => createHash('sha256').update(Buffer.from(token, 'base64url')).digest('base64url');
const inviteKey = (rid: string, d: string) => key('R#' + rid, 'INV#' + d);
function open(state: RoomState, now: number) {
  if (state.phase !== 'open' || Date.parse(state.terms.joinBy) <= now) throw new RoomError('UNAVAILABLE');
}
function owner(state: RoomState, p: Principal, now: number) {
  if (state.owner !== p.subject) throw new RoomError('UNAVAILABLE');
  if (Date.parse(state.expiresAt) <= now) throw new RoomError('EXPIRED');
}
function self(state: RoomState, p: Principal, now: number) {
  const seat = state.seats.find(s => s.active && s.subject === p.subject);
  if (!seat) throw new RoomError('UNAVAILABLE');
  if (Date.parse(state.expiresAt) <= now) throw new RoomError('EXPIRED');
  if (state.phase !== 'open' && state.phase !== 'confirming') throw new RoomError('PAUSED');
  return seat;
}

export function createSeatService(client: DynamoDBClient, TableName: string,
  options: { emailMacKey: Uint8Array; clock?: () => number }) {
  if (options.emailMacKey.byteLength < 32) throw Error('A server-owned invite MAC key is required');
  const secret = Buffer.from(options.emailMacKey);
  const clock = options.clock ?? Date.now;
  const rooms = createRoomService(client, TableName, { clock });
  // Room-bound MAC prevents cross-room equality correlation.
  const mac = (rid: string, address: string) => createHmac('sha256', secret)
    .update(JSON.stringify([rid, parse(email, address)])).digest('base64url');
  async function get(Key: Item) {
    return (await client.send(new GetItemCommand({ TableName, Key, ConsistentRead: true }))).Item;
  }
  async function load(p: Principal, rid: string) {
    validPrincipal(p);
    parse(safeId, rid);
    const out = await client.send(new TransactGetItemsCommand({ TransactItems: [
      { Get: { TableName, Key: profileKey(p) } }, { Get: { TableName, Key: roomKey(rid) } },
    ] }));
    enabled(out.Responses?.[0].Item, p);
    return parseState(out.Responses?.[1].Item);
  }
  async function rate(p: Principal, now: number) {
    const bucket = Math.floor(now / WINDOW);
    try {
      await client.send(new UpdateItemCommand({ TableName, Key: key('U#' + p.subject, 'RATE#INV#' + bucket),
        UpdateExpression: 'SET purgeAtEpoch = :ttl ADD attempts :one',
        ConditionExpression: 'attribute_not_exists(attempts) OR attempts < :limit',
        ExpressionAttributeValues: { ':ttl': num(Math.ceil((bucket + 1) * WINDOW / 1000)), ':one': num(1), ':limit': num(5) },
      }));
    } catch (e) {
      if (e instanceof ConditionalCheckFailedException) throw new RoomError('RATE_LIMITED');
      throw new RoomError('RETRY');
    }
  }
  async function invitation(p: VerifiedPrincipal, state: RoomState, token: string, now: number) {
    open(state, now);
    if (Date.parse(state.expiresAt) <= now) throw new RoomError('UNAVAILABLE');
    const d = tokenDigest(token);
    const ref = state.invites?.find(i => i.digest === d);
    const row = ref && await get(inviteKey(state.id, d));
    const expected = mac(state.id, p.email);
    if (!ref || !row || row.consumed?.BOOL !== false || row.emailMac?.S !== ref.emailMac ||
        row.expiresAt?.S !== ref.expiresAt || Date.parse(ref.expiresAt) <= now ||
        expected.length !== ref.emailMac.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(ref.emailMac))) {
      throw new RoomError('UNAVAILABLE');
    }
    return ref;
  }

  // Single CAS mutation helper. The ledger records only a digest, action and revision;
  // replies are reconstructed after re-checking the current user's membership.
  async function command<T>(p: Principal, rid: string, commandKey: string, revision: number,
    action: string, body: unknown, plan: (state: RoomState, now: number) => Promise<{ extra: TransactWriteItem[]; value: T }>) {
    const cmd = parse(z.uuid(), commandKey).toLowerCase();
    parse(z.int().nonnegative(), revision);
    const state = await load(p, rid), now = clock();
    const ledgerKey = key('R#' + rid, 'CMD#' + p.subject + '#' + cmd);
    const hash = digest({ action, body });
    async function replay() {
      const prior = await get(ledgerKey);
      if (!prior || !(Number(prior.until?.N) > clock())) return undefined;
      if (prior.digest?.S !== hash) throw new RoomError('KEY_REUSED');
      const room = await rooms.read(p, rid);
      return { room, replayed: true as const };
    }
    const previous = await replay();
    if (previous) return previous;
    if (state.revision !== revision) throw new RoomError('STALE');
    const { extra, value } = await plan(state, now);
    state.revision++;
    try {
      await client.send(new TransactWriteItemsCommand({ TransactItems: [
        { ConditionCheck: authCondition(TableName, p) },
        { Put: { TableName, Item: encodeRoom(state),
          ConditionExpression: 'revision = :rev AND expiresAt > :now',
          ExpressionAttributeValues: { ':rev': num(revision), ':now': str(new Date(now).toISOString()) } } },
        { Put: { TableName, Item: { ...ledgerKey, digest: str(hash), action: str(action), revision: num(state.revision),
          until: num(now + DAY), purgeAtEpoch: num(Math.ceil((now + DAY) / 1000)) },
          ConditionExpression: 'attribute_not_exists(PK) OR #until <= :now',
          ExpressionAttributeNames: { '#until': 'until' }, ExpressionAttributeValues: { ':now': num(now) } } },
        ...extra,
      ] }));
    } catch {
      enabled(await get(profileKey(p)), p);
      const retry = await replay();
      if (retry) return retry;
      const current = parseState(await get(roomKey(rid)));
      throw new RoomError(current.revision !== revision ? 'STALE' : 'RETRY');
    }
    return { room: await rooms.read(p, rid), replayed: false as const, value };
  }
  return {
    async createInvite(p: Principal, rid: string, commandKey: string, revision: number, input: unknown) {
      const { email: address } = parse(z.strictObject({ email }), input);
      const emailMac = mac(rid, address);
      const result = await command(p, rid, commandKey, revision, 'invite', { emailMac }, async (state, now) => {
        owner(state, p, now); open(state, now);
        const refs = (state.invites ?? []).filter(i => Date.parse(i.expiresAt) > now);
        const old = refs.find(i => i.emailMac === emailMac);
        if (refs.length >= 12 && !old) throw new RoomError('PAUSED');
        const token = randomBytes(32).toString('base64url');
        const ref = { id: id(), digest: tokenDigest(token), emailMac,
          expiresAt: new Date(Math.min(now + DAY, Date.parse(state.terms.joinBy))).toISOString() };
        state.invites = [...refs.filter(i => i !== old), ref];
        const extra: TransactWriteItem[] = [{ Put: { TableName, Item: {
          ...inviteKey(rid, ref.digest), id: str(ref.id), emailMac: str(emailMac), expiresAt: str(ref.expiresAt),
          consumed: { BOOL: false }, purgeAtEpoch: num(Math.ceil(Date.parse(ref.expiresAt) / 1000)),
        }, ConditionExpression: 'attribute_not_exists(PK)' } }];
        if (old) extra.push({ Delete: { TableName, Key: inviteKey(rid, old.digest) } });
        return { extra, value: { id: ref.id, token, expiresAt: ref.expiresAt } };
      });
      // A replay never returns the raw token; UI must revoke/reissue using a fresh key.
      return result.replayed ? { room: result.room, reissue: true as const } : { room: result.room, invite: result.value };
    },
    async revokeInvite(p: Principal, rid: string, commandKey: string, revision: number, invitationId: string) {
      parse(safeId, invitationId);
      return (await command(p, rid, commandKey, revision, 'revokeInvite', { invitationId }, async (state, now) => {
        owner(state, p, now); open(state, now);
        const ref = state.invites?.find(i => i.id === invitationId);
        if (!ref) throw new RoomError('UNAVAILABLE');
        state.invites = state.invites!.filter(i => i !== ref);
        return { extra: [{ Delete: { TableName, Key: inviteKey(rid, ref.digest) } }], value: null };
      })).room;
    },
    async preview(p: VerifiedPrincipal, rid: string, token: string) {
      const state = await load(p, rid), now = clock();
      await rate(p, now);
      await invitation(p, state, parse(inviteToken, token), now);
      const { title, budgetINR, joinBy, sendBy, openAt, giftMode, settlement } = state.terms;
      return { id: rid, title, budgetINR, joinBy, sendBy, openAt, giftMode, mode: settlement,
        termsDigest: state.termsDigest, revision: state.revision, ...(state.pins ? { pins: state.pins } : {}) };
    },
    async join(p: VerifiedPrincipal, rid: string, commandKey: string, revision: number, input: unknown) {
      const body = parse(joinBody, input);
      return (await command(p, rid, commandKey, revision, 'join',
        { ...body, token: tokenDigest(body.token), emailMac: mac(rid, p.email) }, async (state, now) => {
          await rate(p, now);
          const ref = await invitation(p, state, body.token, now);
          if (state.termsDigest !== body.termsDigest) throw new RoomError('STALE');
          if (state.owner === p.subject || state.seats.some(s => s.subject === p.subject)) throw new RoomError('UNAVAILABLE');
          const active = state.seats.filter(s => s.active);
          if (active.length >= 12 || active.some(s => s.display.toLowerCase() === body.alias.toLowerCase())) throw new RoomError('UNAVAILABLE');
          state.seats.push({ seat: id(), subject: p.subject, display: body.alias, active: true, readyEpoch: null,
            wish: [], avoidSeatIds: [] });
          state.epoch++;
          state.invites = state.invites!.filter(i => i !== ref);
          return { extra: [
            { Update: { TableName, Key: inviteKey(rid, ref.digest), UpdateExpression: 'SET #consumed = :yes',
              ConditionExpression: '#consumed = :no AND expiresAt > :now AND emailMac = :mac',
              ExpressionAttributeNames: { '#consumed': 'consumed' },
              ExpressionAttributeValues: { ':yes': { BOOL: true }, ':no': { BOOL: false },
                ':now': str(new Date(now).toISOString()), ':mac': str(ref.emailMac) } } },
            { Put: { TableName, Item: { ...key('U#' + p.subject, 'R#' + rid), room: str(rid), role: str('participant'),
              purgeAtEpoch: num(Math.ceil(Date.parse(state.expiresAt) / 1000)) }, ConditionExpression: 'attribute_not_exists(PK)' } },
          ], value: null };
        })).room;
    },
    async ownCard(p: Principal, rid: string) {
      const state = await load(p, rid), seat = self(state, p, clock());
      return { wish: seat.wish, avoidSeatIds: seat.avoidSeatIds, rosterEpoch: state.epoch };
    },
    async saveCard(p: Principal, rid: string, commandKey: string, revision: number, input: unknown) {
      const body = parse(cardBody, input);
      return (await command(p, rid, commandKey, revision, 'saveCard', body, async (state, now) => {
        const seat = self(state, p, now);
        if (body.rosterEpoch !== state.epoch) throw new RoomError('STALE');
        if (body.avoidSeatIds.some(avoid => !state.seats.some(s => s.active && s !== seat && s.seat === avoid))) throw new RoomError('INVALID');
        seat.wish = body.wish; seat.avoidSeatIds = body.avoidSeatIds; seat.readyEpoch = null;
        return { extra: [], value: null };
      })).room;
    },
    async ready(p: Principal, rid: string, commandKey: string, revision: number, input: unknown) {
      const body = parse(readyBody, input);
      return (await command(p, rid, commandKey, revision, 'ready', body, async (state, now) => {
        const seat = self(state, p, now);
        if (body.rosterEpoch !== state.epoch) throw new RoomError('STALE');
        seat.readyEpoch = state.epoch;
        return { extra: [], value: null };
      })).room;
    },
  };
}
