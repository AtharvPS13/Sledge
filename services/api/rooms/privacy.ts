import { ConditionalCheckFailedException, DeleteItemCommand, DynamoDBClient, PutItemCommand,
  QueryCommand, ScanCommand, TransactGetItemsCommand, TransactWriteItemsCommand, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import type { FreshPrincipal, Principal } from '../auth/principal.ts';
import { createRoomCommands } from './commands.ts';
import { scrubPostcard } from './postcards.ts';
import { fenceSeat } from './repair.ts';
import { authCondition, digest, enabled, encodeRoom, key, num, parseState, profileKey, roomKey,
  RoomError, str, validPrincipal, type Item } from './rooms.ts';

const DAY = 86_400_000;
const opaque = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const reason = z.enum(['receipt-mismatch', 'unwanted-invite', 'harassment-or-abuse', 'privacy-concern', 'other']);
const reportInput = z.strictObject({ reason, contentRef: opaque });
const deletionInput = z.strictObject({ confirm: z.literal(true), untrackedPurchase: z.boolean() });
const purgeKey = (subject: string) => key('U#' + subject, 'PURGE');
const caseKey = (rid: string, caseId: string) => key('R#' + rid, 'CASE#' + caseId);
const pageSize = 25;

export function createPrivacyService(client: DynamoDBClient, TableName: string,
  options: { stewards?: readonly string[]; clock?: () => number } = {}) {
  const clock = options.clock ?? Date.now;
  const stewards = new Set(options.stewards ?? []);
  const { command, get } = createRoomCommands(client, TableName, clock);

  async function report(p: Principal, rid: string, k: string, revision: number, input: unknown) {
    const parsed = reportInput.safeParse(input);
    if (!parsed.success || !z.uuid().safeParse(k).success) throw new RoomError('INVALID');
    const body = parsed.data;
    // A scoped random UUID gives the same opaque case reference on retry.
    const caseId = digest([rid, p.subject, k.toLowerCase()]);
    const bucket = Math.floor(clock() / 3_600_000);
    const counter = key('U#' + p.subject, 'REPORT#' + bucket);
    try {
      await command(p, rid, k, revision, 'report', body, async (state, now) => {
        const seat = state.seats.find(s => s.active && s.subject === p.subject);
        if (!seat && state.owner !== p.subject) throw new RoomError('UNAVAILABLE');
        if (Date.parse(state.expiresAt) <= now) throw new RoomError('EXPIRED');
        const allowed = body.contentRef === rid || !!seat && state.phase === 'active' && state.edges?.some(e =>
          e.version === state.activeVersion && ((e.giver === seat.seat && e.openedVersion === e.version &&
            body.contentRef === e.assignmentId) || (e.receiver === seat.seat && e.status === 'sent' && body.contentRef === e.incomingRef)));
        if (!allowed) throw new RoomError('UNAVAILABLE');
        if (Number((await get(counter))?.count?.N ?? 0) >= 5) throw new RoomError('RATE_LIMITED');
        return { value: null, extra: [
          { Put: { TableName, Item: { ...caseKey(rid, caseId), reason: str(body.reason),
            // Do not persist wish text, bearer tokens, subject, or assignment IDs.
            reporterSeat: str(seat?.seat ?? 'host'), scope: str(body.contentRef === rid ? 'room' : 'letter'),
            createdAt: str(new Date(now).toISOString()), purgeAtEpoch: num(Math.floor((now + 30 * DAY) / 1000)) },
            ConditionExpression: 'attribute_not_exists(PK)' } },
          { Update: { TableName, Key: counter,
            UpdateExpression: 'SET purgeAtEpoch = :expiry ADD #count :one',
            ConditionExpression: 'attribute_not_exists(#count) OR #count < :limit',
            ExpressionAttributeNames: { '#count': 'count' },
            ExpressionAttributeValues: { ':expiry': num(Math.ceil((bucket + 1) * 3600)), ':one': num(1), ':limit': num(5) } } },
        ] };
      });
    } catch (error) {
      if (error instanceof RoomError && error.code === 'RETRY' && Number((await get(counter))?.count?.N ?? 0) >= 5)
        throw new RoomError('RATE_LIMITED');
      throw error;
    }
    return { caseId };
  }

  async function readCase(p: Principal, rid: string, caseId: string) {
    validPrincipal(p);
    if (!stewards.has(p.subject) || !opaque.safeParse(rid).success || !opaque.safeParse(caseId).success)
      throw new RoomError('UNAVAILABLE');
    const result = await client.send(new TransactGetItemsCommand({ TransactItems: [
      { Get: { TableName, Key: profileKey(p) } }, { Get: { TableName, Key: caseKey(rid, caseId) } },
    ] }));
    enabled(result.Responses?.[0].Item, p);
    const row = result.Responses?.[1].Item;
    if (!row || !(Number(row.purgeAtEpoch?.N) > Math.floor(clock() / 1000))) throw new RoomError('UNAVAILABLE');
    return { caseId, reason: reason.parse(row.reason?.S), scope: z.enum(['room', 'letter']).parse(row.scope?.S),
      createdAt: z.iso.datetime().parse(row.createdAt?.S) };
  }

  async function disable(p: FreshPrincipal, input: unknown) {
    validPrincipal(p);
    const parsed = deletionInput.safeParse(input), now = clock(), seconds = Math.floor(now / 1000);
    if (!parsed.success) throw new RoomError('INVALID');
    if (!Number.isSafeInteger(p.authenticatedAt) || p.authenticatedAt <= 0 || p.authenticatedAt > p.issuedAt ||
        p.issuedAt > seconds || seconds - p.authenticatedAt > 300) throw new RoomError('UNAUTHENTICATED');
    const auth = authCondition(TableName, p);
    try {
      await client.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName, Item: { ...profileKey(p), disabled: { BOOL: true }, sessionCutoff: num(seconds),
          providerDeletionPending: { BOOL: true } },
          ConditionExpression: auth.ConditionExpression, ExpressionAttributeValues: auth.ExpressionAttributeValues } },
        { Put: { TableName, Item: { ...purgeKey(p.subject), revision: num(0),
          duePK: str('PURGE'), dueSK: str(new Date(now).toISOString() + '#' + digest(p.subject)),
          untrackedPurchase: { BOOL: parsed.data.untrackedPurchase } }, ConditionExpression: 'attribute_not_exists(PK)' } },
      ] }));
    } catch {
      // A request can time out after the disable commits. Return only a non-private receipt.
      const prior = await get(purgeKey(p.subject));
      if ((await get(profileKey(p)))?.disabled?.BOOL !== true || !prior) throw new RoomError('RETRY');
      if (prior.untrackedPurchase?.BOOL !== parsed.data.untrackedPurchase) throw new RoomError('KEY_REUSED');
    }
    return { disabled: true, cleanupPending: true } as const;
  }

  async function cleanMembership(subject: string, item: Item, untrackedPurchase: boolean) {
    const state = parseState(item), now = clock();
    const involved = state.owner === subject || state.seats.some(s => s.subject === subject);
    if (!involved) return;
    const revision = state.revision++;
    const active = state.owner === subject || state.seats.some(s => s.active && s.subject === subject);
    const extra = active ? fenceSeat(state, subject, now, untrackedPurchase, TableName) : [];
    for (const seat of state.seats) {
      if (seat.subject === subject) {
        seat.subject = ''; seat.display = ''; seat.wish = []; seat.avoidSeatIds = [];
        delete seat.notice;
      }
    }
    await client.send(new TransactWriteItemsCommand({ TransactItems: [
      { ConditionCheck: { TableName, Key: key('U#' + subject, 'PROFILE'), ConditionExpression: 'disabled = :yes',
        ExpressionAttributeValues: { ':yes': { BOOL: true } } } },
      { Put: { TableName, Item: encodeRoom(state), ConditionExpression: 'revision = :rev',
        ExpressionAttributeValues: { ':rev': num(revision) } } },
      ...extra,
    ] }));
  }

  async function replacePostcardData(item: Item, body: string) {
    await client.send(new PutItemCommand({
      TableName, Item: { ...item, body: str(body), revision: num(Number(item.revision.N) + 1) },
      ConditionExpression: 'revision = :rev', ExpressionAttributeValues: { ':rev': item.revision },
    }));
  }

  // Account pointers alone miss people who previously left. Bounded base-table pages also scrub
  // historical seats and private command keys. No new membership can be written after disable.
  async function purgeAccount(subject: string) {
    if (!opaque.safeParse(subject).success) throw new RoomError('INVALID');
    const job = await get(purgeKey(subject));
    if (!job || (await get(key('U#' + subject, 'PROFILE')))?.disabled?.BOOL !== true) return false;
    const page = await client.send(new ScanCommand({ TableName, ConsistentRead: true, Limit: pageSize,
      ExclusiveStartKey: job.cursor?.M }));
    for (const item of page.Items ?? []) {
      const pk = item.PK?.S ?? '', sk = item.SK?.S ?? '';
      if (pk.startsWith('R#') && sk === 'STATE') await cleanMembership(subject, item, job.untrackedPurchase?.BOOL !== false);
      else if (pk === 'POSTCARDS') {
        const body = scrubPostcard(item.body.S!, subject);
        if (body) await replacePostcardData(item, body);
      } else if ((pk === 'U#' + subject && sk !== 'PROFILE' && sk !== 'PURGE') ||
          (pk.startsWith('R#') && sk.startsWith('CMD#' + subject + '#'))) {
        await client.send(new DeleteItemCommand({ TableName, Key: key(pk, sk) }));
      }
    }
    const revision = Number(job.revision?.N);
    const condition = { TableName, Key: purgeKey(subject), ConditionExpression: 'revision = :rev',
      ExpressionAttributeValues: { ':rev': num(revision) } };
    if (page.LastEvaluatedKey) {
      const { Key: _, ...write } = condition;
      await client.send(new PutItemCommand({ ...write, Item: { ...job, revision: num(revision + 1),
        cursor: { M: page.LastEvaluatedKey } } }));
    } else {
      // Keep blocks in force until every club room has been scrubbed. The
      // revision check also fences an unrelated block added during this read.
      const guard = await get(key('PILOT', 'BLOCKS'));
      if (guard) {
        const pairs: string[][] = JSON.parse(guard.body.S!);
        const keep = pairs.filter(pair => !pair.includes(subject));
        if (keep.length !== pairs.length) await replacePostcardData(guard, JSON.stringify(keep));
      }
      await client.send(new DeleteItemCommand(condition));
    }
    return true;
  }

  async function sweepAccounts(cursor?: Item) {
    const page = await client.send(new QueryCommand({ TableName, IndexName: 'DueIndex', Limit: pageSize,
      ExclusiveStartKey: cursor, KeyConditionExpression: 'duePK = :pk',
      ExpressionAttributeValues: { ':pk': str('PURGE') } }));
    for (const hint of page.Items ?? []) {
      if (!hint.PK?.S?.startsWith('U#') || hint.SK?.S !== 'PURGE') continue;
      try {
        await purgeAccount(hint.PK.S.slice(2));
      } catch (error) {
        // Leave the job/cursor intact for a later pass when a concurrent transaction wins.
        if (!(error instanceof ConditionalCheckFailedException || error instanceof TransactionCanceledException)) throw error;
      }
    }
    return page.LastEvaluatedKey;
  }

  // TTL is a backstop. Explicitly delete expired API records, preserving publisher-owned jobs
  // and disabled profiles. A refreshed row cannot lose a conditional delete race.
  async function sweepExpired(cursor?: Item) {
    const now = Math.floor(clock() / 1000);
    const page = await client.send(new ScanCommand({ TableName, Limit: pageSize, ExclusiveStartKey: cursor,
      ProjectionExpression: 'PK, SK, purgeAtEpoch' }));
    for (const item of page.Items ?? []) {
      if (!item.PK?.S || !item.SK?.S || item.PK.S.startsWith('J#') || ['PROFILE', 'PURGE'].includes(item.SK.S)) continue;
      // Early closure can shorten STATE expiry while an old navigation pointer still has its original TTL.
      if (item.PK.S.startsWith('U#') && item.SK.S.startsWith('R#')) {
        const state = await get(roomKey(item.SK.S.slice(2)));
        if (!state || Date.parse(state.expiresAt?.S ?? '') <= now * 1000) {
          await client.send(new DeleteItemCommand({ TableName, Key: key(item.PK.S, item.SK.S) }));
          continue;
        }
      }
      if (!item.purgeAtEpoch?.N || Number(item.purgeAtEpoch.N) > now) continue;
      try {
        await client.send(new DeleteItemCommand({ TableName, Key: key(item.PK.S, item.SK.S),
          ConditionExpression: 'purgeAtEpoch <= :now', ExpressionAttributeValues: { ':now': num(now) } }));
      } catch (error) {
        if (!(error instanceof ConditionalCheckFailedException)) throw error;
      }
    }
    return page.LastEvaluatedKey;
  }

  return { report, readCase, disable, purgeAccount, sweepAccounts, sweepExpired };
}
