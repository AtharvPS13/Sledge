import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const eventSchema = z.object({
  version: z.literal('2.0'), rawPath: z.string().regex(/^\/v1(?:\/[A-Za-z0-9_-]+)+$/),
  rawQueryString: z.string().max(2048), requestContext: z.object({ http: z.object({
    method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']),
  }) }),
  headers: z.record(z.string(), z.string()).optional(),
  body: z.string().max(22_000).nullable().optional(), isBase64Encoded: z.boolean(),
});
type Transport = { handle(req: Request): Promise<Response>; maintenance(): Promise<boolean> };
type GatewayReply = { statusCode: number; headers: Record<string, string>; body: string; isBase64Encoded: false };

function problem(statusCode: 400 | 403 | 503): GatewayReply {
  return { statusCode, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' },
    body: JSON.stringify({ error: { code: statusCode === 400 ? 'INVALID' : statusCode === 403 ? 'FORBIDDEN' : 'RETRY',
      action: statusCode === 400 ? 'edit' : statusCode === 403 ? 'recover' : 'retry' }, requestId: randomUUID() }),
    isBase64Encoded: false };
}

export function createLambdaAdapter(allowedOrigin: string, start: () => Promise<Transport>, scheduled?: () => Promise<boolean>) {
  const origin = new URL(allowedOrigin);
  if (origin.protocol !== 'https:' || origin.origin !== allowedOrigin) throw Error('Invalid origin');

  async function http(event: unknown): Promise<GatewayReply> {
    const parsed = eventSchema.safeParse(event);
    if (!parsed.success) return problem(400);
    const e = parsed.data;
    try {
      const headers = new Headers(e.headers), requestOrigin = headers.get('origin');
      if (requestOrigin !== null && requestOrigin !== allowedOrigin) return problem(403);
      const method = e.requestContext.http.method;
      const body = e.body == null ? undefined : Buffer.from(e.body, e.isBase64Encoded ? 'base64' : 'utf8');
      if (body && (body.length > 16_384 || e.isBase64Encoded && body.toString('base64') !== e.body ||
          ['GET', 'OPTIONS'].includes(method))) return problem(400);
      // Liveness does not prove datastore or SSM readiness. It cannot expose configuration or data.
      if (method === 'GET' && e.rawPath === '/v1/health' && !e.rawQueryString) {
        return { statusCode: 200, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store', vary: 'Origin',
          ...(requestOrigin === allowedOrigin ? { 'access-control-allow-origin': allowedOrigin } : {}) },
          body: '{"ok":true}', isBase64Encoded: false };
      }
      const request = new Request('https://api.invalid' + e.rawPath + (e.rawQueryString ? '?' + e.rawQueryString : ''), {
        method, headers, ...(body === undefined ? {} : { body }),
      });
      const response = await (await start()).handle(request);
      return { statusCode: response.status, headers: Object.fromEntries(response.headers), body: await response.text(), isBase64Encoded: false };
    } catch {
      // Never let malformed events, environment details, SDK errors or secret bytes enter the response.
      return problem(503);
    }
  }

  async function maintenance(event: unknown) {
    if (!z.strictObject({ kind: z.literal('maintenance') }).safeParse(event).success) throw Error('Invalid scheduled invocation');
    return { ok: await (scheduled ? scheduled() : (await start()).maintenance()) };
  }
  return { http, maintenance };
}
