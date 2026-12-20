import { postcards, type Pilot } from './postcards.ts';
import { randomUUID } from 'node:crypto';
import { ConditionalCheckFailedException, DynamoDBClient, PutItemCommand, QueryCommand, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import { AuthError, createPrincipalAdapter } from '../auth/principal.ts';
import type { CognitoSettings } from '../auth/config.ts';
import { errorResponse, passengerRecord, passengerStyle } from '../../../packages/contracts/index.ts';
import { createRoomCommands } from './commands.ts';
import { createRoomService, key, num, RoomError, str } from './rooms.ts';
import { createSeatService } from './seats.ts';
import { createDrawService } from './draw.ts';
import { createProgressService } from './progress.ts';
import { createRepairService } from './repair.ts';
import { createPrivacyService } from './privacy.ts';

const safeId = /^[A-Za-z0-9_-]{1,128}$/;
const statuses = { INVALID: 400, UNAUTHENTICATED: 401, FORBIDDEN: 403, UNAVAILABLE: 404, EXPIRED: 410,
  STALE: 409, KEY_REUSED: 409, PAUSED: 409, LOCKED: 409, INFEASIBLE: 422, RATE_LIMITED: 429, RETRY: 503 } as const;
const actions = { INVALID: 'edit', UNAUTHENTICATED: 'signIn', FORBIDDEN: 'recover', UNAVAILABLE: 'refresh',
  EXPIRED: 'refresh', STALE: 'refresh', KEY_REUSED: 'refresh', PAUSED: 'refresh', LOCKED: 'recover',
  INFEASIBLE: 'edit', RATE_LIMITED: 'retry', RETRY: 'retry' } as const;
const methods = ['GET', 'POST', 'PUT', 'DELETE'];
const allowedHeaders = ['authorization', 'content-type', 'idempotency-key', 'if-match'];
async function json(req: Request): Promise<unknown> {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('content-type') ?? '') ||
      !req.body) throw new RoomError('INVALID');
  const reader = req.body.getReader(), chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 16_384) { await reader.cancel(); throw new RoomError('INVALID'); }
      chunks.push(value);
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new RoomError('INVALID');
  } finally { reader.releaseLock(); }
}
type Log = { requestId: string; action: string; status: number; latencyMs: number };
export function createTransport(client: DynamoDBClient, TableName: string,
  options: { pilot?: Pilot; cognito: CognitoSettings; allowedOrigin: string; emailMacKey: Uint8Array;
    roomCreation?: NonNullable<Parameters<typeof createRoomService>[2]>;
    stewards?: readonly string[]; provisionProfiles?: boolean; fetchUserInfo?: typeof fetch; log?: (entry: Log) => void }) {
  const catalog = options.pilot && postcards(client,TableName,options.pilot);
  const origin = new URL(options.allowedOrigin);
  if (origin.protocol !== 'https:' || origin.origin !== options.allowedOrigin) throw new Error('Invalid static origin');
  const { get } = createRoomCommands(client, TableName);
  const auth = createPrincipalAdapter(options.cognito, async subject => {
    const Key = key('U#' + subject, 'PROFILE');
    let profile = await get(Key);
    // This callback runs only after signature, issuer, audience, scope and expiry checks.
    // Never recreate a disabled tombstone, including during concurrent first sign-ins.
    if (!profile && options.provisionProfiles === true) {
      try {
        await client.send(new PutItemCommand({ TableName, Item: { ...Key, disabled: { BOOL: false }, sessionCutoff: num(0) },
          ConditionExpression: 'attribute_not_exists(PK)' }));
      } catch (error) {
        if (!(error instanceof ConditionalCheckFailedException)) throw error;
      }
      profile = await get(Key);
    }
    return { disabled: profile?.disabled?.BOOL !== false, sessionCutoff: Number(profile?.sessionCutoff?.N) };
  }, options.fetchUserInfo);
  const rooms = createRoomService(client, TableName, options.roomCreation), seats = createSeatService(client, TableName, { emailMacKey: options.emailMacKey });
  const draws = createDrawService(client, TableName), progress = createProgressService(client, TableName);
  const repair = createRepairService(client, TableName), privacy = createPrivacyService(client, TableName, { stewards: options.stewards });
  const mutations = {
    'POST invites': seats.createInvite, 'POST join': seats.join,
    'PUT me/card': seats.saveCard, 'POST me/ready': seats.ready, 'POST freeze': draws.freeze,
    'POST draw': draws.draw, 'POST me/open': draws.open, 'POST me/ack': progress.ack,
    'POST me/reserve': progress.reserve, 'POST me/bought': progress.bought, 'POST me/sent': progress.sent,
    'POST me/received': progress.received, 'POST me/leave': repair.leave, 'POST close': progress.close,
    'POST reports': privacy.report,
  } as const;
  // No principal, role, stage or test identity can be supplied through request JSON or headers.
  async function handle(req: Request): Promise<Response> {
    const requestId = randomUUID(), started = Date.now(), requestOrigin = req.headers.get('origin');
    const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Vary': 'Origin',
      'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'X-Request-Id': requestId });
    let action = 'unknown';
    const reply = (status: number, data?: unknown) => {
      try { options.log?.({ requestId, action, status, latencyMs: Date.now() - started }); } catch { /* logging cannot turn a durable write into a retry */ }
      return new Response(data === undefined ? null : JSON.stringify(data), { status, headers });
    };
    try {
      if (requestOrigin !== null && requestOrigin !== origin.origin) throw new RoomError('FORBIDDEN');
      if (requestOrigin === origin.origin) headers.set('Access-Control-Allow-Origin', origin.origin);
      if (req.method === 'OPTIONS') {
        action = 'preflight';
        if (requestOrigin !== origin.origin || !methods.includes(req.headers.get('access-control-request-method') ?? '') ||
            !(req.headers.get('access-control-request-headers') ?? '').split(',').map(x => x.trim().toLowerCase())
              .filter(Boolean).every(x => allowedHeaders.includes(x))) throw new RoomError('FORBIDDEN');
        headers.set('Access-Control-Allow-Methods', methods.join(', '));
        headers.set('Access-Control-Allow-Headers', allowedHeaders.join(', '));
        return reply(204);
      }
      const url = new URL(req.url), path = url.pathname;
      if (path === '/v1/health' && req.method === 'GET' && !url.search) { action = 'health'; return reply(200, { ok: true }); }
      const bearer = req.headers.get('authorization') ?? undefined;
      if (catalog && path === '/v1/postcards' && !url.search) {
        action = 'postcards';
        if(req.method==='GET') return reply(200,await catalog.directory(bearer ? await auth.principal(bearer) : undefined));
        if(req.method==='POST') return reply(200,await catalog.execute(await auth.principal(bearer),await json(req)));
      }
      const p = await auth.principal(bearer);
      if (path === '/v1/me/pass' && !url.search && (req.method === 'GET' || req.method === 'PUT')) {
        action = 'pass';
        const Key = key('U#' + p.subject, 'PROFILE');
        const profile = await get(Key);
        if (profile?.disabled?.BOOL !== false) throw new RoomError('FORBIDDEN');
        const saved = profile.pass?.S ? passengerRecord.parse(JSON.parse(profile.pass.S)) : null;
        const group = options.pilot;
        const club = group?.reviewers.includes(p.subject) ? 'reviewer' :
          group?.hosts.includes(p.subject) ? 'host' : group?.eligible.includes(p.subject) ? 'member' : null;
        if (req.method === 'GET') return reply(200, { pass: saved, club });
        const draft = passengerStyle.safeParse(await json(req));
        if (!draft.success) throw new RoomError('INVALID');
        if (req.headers.get('if-match') !== '"' + (saved?.revision ?? 0) + '"') throw new RoomError('STALE');
        const changes = (saved?.changes ?? 0) + (saved && draft.data.name !== saved.name ? 1 : 0);
        if (changes > 2) throw new RoomError('LOCKED');
        const pass = { ...draft.data, changes, revision: (saved?.revision ?? 0) + 1 };
        try {
          await client.send(new UpdateItemCommand({ TableName, Key,
            UpdateExpression: 'SET #pass = :next',
            ConditionExpression: 'disabled = :active AND ' + (saved ? '#pass = :old' : 'attribute_not_exists(#pass)'),
            ExpressionAttributeNames: { '#pass': 'pass' },
            ExpressionAttributeValues: { ':active': { BOOL: false }, ':next': str(JSON.stringify(pass)),
              ...(saved ? { ':old': profile.pass } : {}) },
          }));
        } catch (error) {
          if (error instanceof ConditionalCheckFailedException) throw new RoomError('STALE');
          throw error;
        }
        return reply(200, { pass, club });
      }
      if (path === '/v1/me/rooms' && req.method === 'GET') {
        action = 'list';
        const cursor = url.searchParams.get('cursor');
        if ([...url.searchParams.keys()].some(k => k !== 'cursor') || url.searchParams.getAll('cursor').length > 1 ||
            (cursor !== null && !safeId.test(cursor))) throw new RoomError('INVALID');
        const page = await client.send(new QueryCommand({ TableName, ConsistentRead: true, Limit: 25,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :room)',
          ExpressionAttributeValues: { ':pk': str('U#' + p.subject), ':room': str('R#') },
          ExclusiveStartKey: cursor ? key('U#' + p.subject, 'R#' + cursor) : undefined, ProjectionExpression: 'SK' }));
        const data = [];
        for (const item of page.Items ?? []) {
          try { data.push((await rooms.read(p, item.SK!.S!.slice(2))).data); }
          catch (error) {
            if (!(error instanceof RoomError) || !['UNAVAILABLE', 'EXPIRED'].includes(error.code)) throw error;
          }
        }
        return reply(200, { data, nextCursor: page.LastEvaluatedKey?.SK?.S?.slice(2) ?? null });
      }
      if (url.search) throw new RoomError('INVALID');
      if (path === '/v1/me' && req.method === 'DELETE') {
        action = 'disable';
        return reply(202, await privacy.disable(await auth.freshPrincipal(bearer), await json(req)));
      }
      if (path === '/v1/rooms' && req.method === 'POST') {
        action = 'create';
        return reply(201, await rooms.create(p, req.headers.get('idempotency-key') ?? '', await json(req)));
      }
      const match = /^\/v1\/rooms\/([A-Za-z0-9_-]{1,128})(?:\/(.*))?$/.exec(path);
      if (!match) throw new RoomError('UNAVAILABLE');
      const [, rid, suffix = ''] = match, route = req.method + ' ' + suffix;
      if (route === 'GET ' || route === 'GET status') { action = 'read'; return reply(200, await rooms.read(p, rid)); }
      if (route === 'GET me/card') { action = 'ownCard'; return reply(200, await seats.ownCard(p, rid)); }
      if (route === 'GET me/receipt') { action = 'receipt'; return reply(200, await draws.receipt(p, rid)); }
      if (route === 'GET me/incoming') { action = 'incoming'; return reply(200, await progress.incoming(p, rid)); }
      if (route === 'POST preview') {
        action = 'preview';
        const parsed = z.strictObject({ token: z.string() }).safeParse(await json(req));
        if (!parsed.success) throw new RoomError('INVALID');
        return reply(200, await seats.preview(await auth.verifiedEmail(bearer), rid, parsed.data.token));
      }
      const revoke = req.method === 'DELETE' ? /^invites\/([A-Za-z0-9_-]{1,128})$/.exec(suffix) : null;
      if (!revoke && !Object.hasOwn(mutations, route)) throw new RoomError('UNAVAILABLE');
      action = revoke ? 'revokeInvite' : route; // route belongs to the fixed allowlist.
      const tag = req.headers.get('if-match'), k = req.headers.get('idempotency-key') ?? '';
      if (!/^"(0|[1-9]\d{0,15})"$/.test(tag ?? '') || !z.uuid().safeParse(k).success) throw new RoomError('INVALID');
      const revision = Number(tag!.slice(1, -1));
      if (!Number.isSafeInteger(revision)) throw new RoomError('INVALID');
      if (revoke) return reply(200, await seats.revokeInvite(p, rid, k, revision, revoke[1]));
      const body = await json(req);
      if (route === 'POST join') return reply(200, await seats.join(await auth.verifiedEmail(bearer), rid, k, revision, body));
      const run = mutations[route as Exclude<keyof typeof mutations, 'POST join'>];
      const result = await run(p, rid, k, revision, body);
      return reply(route === 'POST me/leave' && 'operationId' in result ? 202 : route === 'POST reports' ? 201 : 200, result);
    } catch (error) {
      const code = error instanceof AuthError ? 'UNAUTHENTICATED' : error instanceof RoomError ? error.code : 'RETRY';
      if (code === 'RATE_LIMITED') headers.set('Retry-After', '60');
      return reply(statuses[code], errorResponse.parse({ error: { code, action: actions[code],
        ...(code === 'RATE_LIMITED' ? { retryAfterMs: 60_000 } : {}) }, requestId }));
    }
  }

  const maintenance = createMaintenance(client, TableName);
  return { handle, maintenance, verifier: auth.verifier };
}

export function createMaintenance(client: DynamoDBClient, TableName: string) {
  const { get } = createRoomCommands(client, TableName);
  const repair = createRepairService(client, TableName), privacy = createPrivacyService(client, TableName);
  // Invoke from the private scheduler only; never dispatch based on an HTTP path or body.
  return async function maintenance() {
    const Key = key('SYS#MAINT', 'CURSOR'), before = await get(Key);
    const revision = Number(before?.revision?.N ?? 0);
    const [repairCursor, accountCursor, expiryCursor] = [
      await repair.sweep(before?.repairCursor?.M), await privacy.sweepAccounts(before?.accountCursor?.M),
      await privacy.sweepExpired(before?.expiryCursor?.M),
    ];
    try {
      await client.send(new PutItemCommand({ TableName, Item: { ...Key, revision: num(revision + 1),
        ...(repairCursor ? { repairCursor: { M: repairCursor } } : {}), ...(accountCursor ? { accountCursor: { M: accountCursor } } : {}),
        ...(expiryCursor ? { expiryCursor: { M: expiryCursor } } : {}) },
        ConditionExpression: before ? 'revision = :rev' : 'attribute_not_exists(PK)',
        ...(before ? { ExpressionAttributeValues: { ':rev': num(revision) } } : {}) }));
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  };
}
