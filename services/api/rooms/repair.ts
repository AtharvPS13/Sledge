import { ConditionalCheckFailedException, DynamoDBClient, PutItemCommand, QueryCommand, TransactWriteItemsCommand, TransactionCanceledException, type TransactWriteItem } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import { pendingResponse } from '../../../packages/contracts/index.ts';
import { draw, repair } from '../../../packages/matching/draw.ts';
import type { Principal } from '../auth/principal.ts';
import { createRoomCommands } from './commands.ts';
import { publicationKey } from '../../publisher/job.ts';
import { nextVersion, preparePending, resultFor, verifiedCondition } from './anchor.ts';
import { close, isLocked } from './progress.ts';
import { encodeRoom, id, key, num, parseState, RoomError, roomKey, str, type Edge, type Item, type RoomState } from './rooms.ts';

const confirmation = z.strictObject({ confirm: z.literal(true), untrackedPurchase: z.boolean() });
const pair = (edge: Edge) => [edge.giver, edge.receiver] as const;

function hold(state: RoomState, now: number) {
  state.phase = 'hold';
  delete state.nextActionAt;
  for (const seat of state.seats) {
    if (seat.active) seat.notice = { id: id(), type: 'HOLD', version: state.activeVersion,
      createdAt: new Date(now).toISOString(), requiresAck: false };
  }
}

// Plan replacements from the last visible graph, never an unexposed candidate.
function plan(state: RoomState, version: number): Edge[] | undefined {
  const previous = state.edges ?? [];
  const byGiver = new Map(previous.map(e => [e.giver, e]));
  const survivors = state.seats.filter(s => s.active);
  const alive = new Set(survivors.map(s => s.seat));
  if (version > 0xffffffff || state.untrackedPurchase) return;
  let result;
  try {
    if (state.activeVersion === null && state.terms.settlement === 'solana-devnet-memo' && state.settledHead) {
      result = draw([...alive], survivors.flatMap(s => s.avoidSeatIds.filter(v => alive.has(v)).map(v => [s.seat, v] as const)));
    } else {
      const departed = previous.filter(e => !alive.has(e.giver)).map(e => e.giver);
      if (!state.activeVersion || !departed.length || new Set(departed).size !== departed.length ||
          previous.some(e => e.version !== state.activeVersion) ||
          previous.length !== survivors.length + departed.length ||
          survivors.some(s => !byGiver.has(s.seat))) return;
      const queued = state.exitQueue ?? [];
      if (state.terms.settlement === 'server-only' &&
          (queued.length !== departed.length || new Set(queued).size !== queued.length ||
            queued.some(seat => !departed.includes(seat)))) return;
      const exclusions = survivors.flatMap(s => s.avoidSeatIds.filter(v => byGiver.has(v)).map(v => [s.seat, v] as const));
      result = repair({ previous: previous.map(pair), exclusions, departed, locks: previous.filter(isLocked).map(pair) });
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) return;
    throw error;
  }
  if (result.kind !== 'draw') return;
  return result.edges.map(([giver, receiver]) => {
    const old = byGiver.get(giver);
    return { giver, receiver, version, assignmentId: id(), incomingRef: id(),
      status: old && old.receiver === receiver && isLocked(old) ? old.status : 'unseen', openedVersion: null, ackVersion: null };
  });
}
function activate(state: RoomState, edges: Edge[], now: number) {
  const version = edges[0].version;
  for (const edge of edges) {
    const old = state.edges?.find(e => e.giver === edge.giver);
    const seat = state.seats.find(s => s.active && s.seat === edge.giver)!;
    if (old) seat.notice = { id: id(), type: old.receiver === edge.receiver ? 'UNCHANGED' : 'CHECK_AGAIN', version,
      createdAt: new Date(now).toISOString(), requiresAck: true };
  }
  state.edges = edges;
  state.activeVersion = version;
  state.phase = 'active';
  delete state.nextActionAt;
  delete state.exitQueue;
}

// Shared fence for confirmed exits and disabled-account cleanup. No public admin removal route.
export function fenceSeat(state: RoomState, subject: string, now: number, untrackedPurchase: boolean, TableName: string) {
  const rid = state.id, seat = state.seats.find(s => s.active && s.subject === subject);
  const host = state.owner === subject;
  const extra = [{ Delete: { TableName, Key: key('U#' + subject, 'R#' + rid) } }];
  if (host) state.owner = '';
  if (state.phase === 'open' || state.phase === 'confirming') {
    state.epoch++;
    state.seats = state.seats.filter(s => s !== seat);
    for (const other of state.seats) other.avoidSeatIds = other.avoidSeatIds.filter(v => v !== seat?.seat);
    for (const invite of state.invites ?? []) {
      extra.push({ Delete: { TableName, Key: key('R#' + rid, 'INV#' + invite.digest) } });
    }
    state.invites = [];
    if (host) close(state, now, 'incomplete');
  } else if (seat) {
    seat.active = false;
    seat.wish = [];
    seat.display = '';
    seat.avoidSeatIds = [];
    delete seat.notice;
    if (state.phase !== 'closed') {
      (state.exitQueue ??= []).push(seat.seat);
      if (untrackedPurchase) state.untrackedPurchase = true;
      // Publication owns a pending snapshot. Queue the exit without modifying that snapshot.
      if (state.phase !== 'pending' && state.phase !== 'hold') {
        if (state.untrackedPurchase || state.edges?.some(e => isLocked(e) &&
            (e.giver === seat.seat || e.receiver === seat.seat))) {
          hold(state, now);
        } else {
          state.phase = 'repairing';
          state.nextActionAt = new Date(now).toISOString();
        }
      }
    }
  }
  return extra;
}

export function createRepairService(client: DynamoDBClient, TableName: string, clock: () => number = Date.now) {
  const { withdraw, get } = createRoomCommands(client, TableName, clock);

  async function leave(p: Principal, rid: string, k: string, revision: number, input: unknown) {
    const parsed = confirmation.safeParse(input);
    if (!parsed.success) throw new RoomError('INVALID');
    const body = parsed.data;
    const receipt = await withdraw(p, rid, k, revision, body, async (state, now) => {
      const seat = state.seats.find(s => s.active && s.subject === p.subject);
      const host = state.owner === p.subject;
      if (!seat && !host) throw new RoomError('UNAVAILABLE');
      if (Date.parse(state.expiresAt) <= now) throw new RoomError('EXPIRED');
      if (revision < (seat?.joinedRevision ?? 0)) throw new RoomError('STALE');
      const extra = fenceSeat(state, p.subject, now, body.untrackedPurchase, TableName);
      return { extra, value: null };
    });
    if (receipt.phase === 'repairing' || receipt.phase === 'pending') {
      return pendingResponse.parse({ operationId: k.toLowerCase(), phase: receipt.phase, pollAfterMs: 1000 });
    }
    return { withdrawn: true, hold: receipt.phase === 'hold' } as const;
  }

  // Internal recovery only. A duplicate worker or another departure can win the revision.
  async function resume(rid: string) {
    const item = await get(roomKey(rid));
    if (!item) return false;
    const state = parseState(item), now = clock();
    if (state.id !== rid || !['repairing', 'pending'].includes(state.phase) ||
        !state.nextActionAt || Date.parse(state.nextActionAt) > now || Date.parse(state.expiresAt) <= now) return false;
    const extra: TransactWriteItem[] = [];
    if (state.phase === 'pending') {
      if (state.terms.settlement !== 'solana-devnet-memo') return false;
      const pending = state.pending;
      const result = resultFor(state, pending ? await get(publicationKey(pending.job)) : undefined, now);
      if (result.kind === 'wait') return false;
      if (result.kind === 'hold' || !pending) hold(state, now);
      else {
        extra.push(verifiedCondition(TableName, state, result.signature));
        state.settledHead = { version: pending.job.version, root: pending.job.root };
        delete state.pending;
        if (state.exitQueue?.length || state.untrackedPurchase ||
            pending.edges.some(e => !state.seats.some(s => s.active && s.seat === e.giver))) {
          // The record exists publicly, but its private graph was never made visible.
          state.phase = 'repairing';
          state.nextActionAt = new Date(now).toISOString();
        } else {
          state.anchor = { job: pending.job, witnesses: pending.witnesses, signature: result.signature };
          activate(state, pending.edges, now);
        }
      }
    } else {
      const anchored = state.terms.settlement === 'solana-devnet-memo';
      const edges = plan(state, anchored ? nextVersion(state) : (state.activeVersion ?? 0) + 1);
      if (!edges) hold(state, now);
      else if (anchored) extra.push(preparePending(TableName, state, edges, now));
      else activate(state, edges, now);
    }
    const revision = state.revision++;
    const put = { TableName, Item: encodeRoom(state), ConditionExpression: 'revision = :rev AND expiresAt > :now',
      ExpressionAttributeValues: { ':rev': num(revision), ':now': str(new Date(clock()).toISOString()) } };
    try {
      if (extra.length) await client.send(new TransactWriteItemsCommand({ TransactItems: [{ Put: put }, ...extra] }));
      else await client.send(new PutItemCommand(put));
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException || (error instanceof TransactionCanceledException &&
          error.CancellationReasons?.some(r => r.Code === 'ConditionalCheckFailed' || r.Code === 'TransactionConflict'))) return false;
      throw error;
    }
  }

  // Index entries are hints. The scheduler can continue from the returned cursor.
  async function sweep(cursor?: Item) {
    const page = await client.send(new QueryCommand({ TableName, IndexName: 'DueIndex', Limit: 25,
      ExclusiveStartKey: cursor, KeyConditionExpression: 'duePK = :pk AND dueSK < :before',
      ExpressionAttributeValues: { ':pk': str('REPAIR'), ':before': str(new Date(clock() + 1).toISOString()) } }));
    for (const hint of page.Items ?? []) {
      if (hint.SK?.S === 'STATE' && hint.PK?.S?.startsWith('R#')) await resume(hint.PK.S.slice(2));
    }
    return page.LastEvaluatedKey;
  }
  return { leave, resume, sweep };
}
