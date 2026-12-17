import { DynamoDBClient, GetItemCommand, TransactGetItemsCommand, TransactWriteItemsCommand, type TransactWriteItem } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import type { Principal } from '../auth/principal.ts';
import { authCondition, createRoomService, digest, enabled, encodeRoom, key, num, parseState,
  profileKey, roomKey, RoomError, str, validPrincipal, type Item, type RoomState } from './rooms.ts';

type Plan<T> = (state: RoomState, now: number) => Promise<{ extra: TransactWriteItem[]; value: T }>;
const DAY = 86_400_000;
const safeId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new RoomError('INVALID');
  return r.data;
}
export function createRoomCommands(client: DynamoDBClient, TableName: string, clock: () => number = Date.now) {
  const rooms = createRoomService(client, TableName, { clock });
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
  // A leave receipt must be replayable without granting the former member a room view.
  async function commit<T>(p: Principal, rid: string, commandKey: string, revision: number,
    action: string, body: unknown, plan: Plan<T>) {
    const cmd = parse(z.uuid(), commandKey).toLowerCase();
    parse(z.int().nonnegative(), revision);
    const state = await load(p, rid), now = clock();
    const ledgerKey = key('R#' + rid, 'CMD#' + p.subject + '#' + cmd);
    const hash = digest({ action, body });
    async function replay() {
      const prior = await get(ledgerKey);
      if (!prior || !(Number(prior.until?.N) > clock())) return undefined;
      if (prior.digest?.S !== hash) throw new RoomError('KEY_REUSED');
      return { phase: prior.leavePhase?.S, replayed: true as const };
    }
    const previous = await replay();
    if (previous) return previous;
    const { extra, value } = await plan(state, now);
    // Only confirmed exits may rebase onto a newer revision, including a winning reserve.
    if (action === 'leave' && revision < state.revision) revision = state.revision;
    if (state.revision !== revision) throw new RoomError('STALE');
    state.revision++;
    try {
      await client.send(new TransactWriteItemsCommand({ TransactItems: [
        { ConditionCheck: authCondition(TableName, p) },
        { Put: { TableName, Item: encodeRoom(state),
          ConditionExpression: 'revision = :rev AND expiresAt > :now',
          ExpressionAttributeValues: { ':rev': num(revision), ':now': str(new Date(now).toISOString()) } } },
        { Put: { TableName, Item: { ...ledgerKey, digest: str(hash), action: str(action), revision: num(state.revision),
          ...(action === 'leave' ? { leavePhase: str(state.phase) } : {}),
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
      throw new RoomError(current.revision !== revision && action !== 'leave' ? 'STALE' : 'RETRY');
    }
    return { phase: state.phase, replayed: false as const, value };
  }
  async function command<T>(p: Principal, rid: string, commandKey: string, revision: number,
    action: string, body: unknown, plan: Plan<T>) {
    const result = await commit(p, rid, commandKey, revision, action, body, plan);
    return { ...result, room: await rooms.read(p, rid) };
  }
  async function withdraw(p: Principal, rid: string, commandKey: string, revision: number, body: unknown, plan: Plan<null>) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await commit(p, rid, commandKey, revision, 'leave', body, plan);
      } catch (error) {
        if (attempt >= 3 || !(error instanceof RoomError) || error.code !== 'RETRY') throw error;
      }
    }
  }
  return { command, withdraw, load, get };
}
