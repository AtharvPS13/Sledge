import { createServer } from 'node:http';
import { advance, localStore, readRevision, type Store } from './store.ts';

// Local B1 probe only. No identity adapter, arbitrary room IDs or production routes.
export function listen(store: Store, port = 0) {
  const server = createServer({ requestTimeout: 5000, headersTimeout: 5000 }, async (req, res) => {
    function reply(status: number, revision?: number) {
      res.setHeader('Cache-Control', 'no-store');
      res.statusCode = status;
      if (revision !== undefined) {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('ETag', '"' + revision + '"');
        res.end(JSON.stringify({ revision }));
      } else {
        res.end();
      }
    }

    if (req.headers.host !== '127.0.0.1:' + req.socket.localPort || req.headers.origin) return reply(403);
    if (req.url !== '/fixture') return reply(404);
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0) return reply(400);
    try {
      if (req.method === 'GET') {
        const revision = await readRevision(store);
        return revision === null ? reply(404) : reply(200, revision);
      }
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        return reply(405);
      }
      const tag = req.headers['if-match'];
      if (tag === undefined) return reply(428);
      if (!/^"(0|[1-9][0-9]{0,15})"$/.test(tag)) return reply(400);
      const expected = Number(tag.slice(1, -1));
      if (!Number.isSafeInteger(expected) || expected >= Number.MAX_SAFE_INTEGER) return reply(400);
      return await advance(store, expected) ? reply(200, expected + 1) : reply(412);
    } catch {
      // A database failure must never look like a successful write or expose SDK details.
      return reply(503);
    }
  });
  return server.listen(port, '127.0.0.1');
}

if (import.meta.main) {
  const server = listen(localStore(), 3001);
  server.once('listening', () => console.log('Local fixture at http://127.0.0.1:3001/fixture'));
}
