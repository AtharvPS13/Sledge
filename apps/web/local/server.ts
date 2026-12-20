// Only this local process issues demo identities. Nothing here is a release entry.
import { generateKeyPairSync, randomBytes, randomUUID, sign } from 'node:crypto'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { init, localStore } from '../../../infra/local/store.ts'
import { createTransport } from '../../../services/api/rooms/transport.ts'
import { createRepairService } from '../../../services/api/rooms/repair.ts'
import { email, names, origin, pilotNames } from './shared.ts'

const lostAssets = new Map([
  ['/alpine.js', ['alpine.mjs', 'text/javascript']],
  ['/models.js', ['models.mjs', 'text/javascript']],
  ['/lost.js', ['lost.mjs', 'text/javascript']],
  ['/lost.css', ['lost.css', 'text/css']],
  ['/libre-caslon.woff2', ['libre-caslon.woff2', 'font/woff2']],
  ['/barlow.woff2', ['barlow.woff2', 'font/woff2']],
  ['/dm-sans.woff2', ['dm-sans.woff2', 'font/woff2']],
])

export async function start(port: number, options?: { reviewers?: string[] }) {
  const store = localStore({ ...process.env, FIXTURE_NAMESPACE: 'walk-' + randomUUID().slice(0, 12) })
  await init(store)
  const { client, TableName } = store
  const signing = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const cognito = {
    userPoolId: 'ap-south-1_fixture',
    clientId: 'fixture',
    hostedOrigin: 'https://fixture.auth.ap-south-1.amazoncognito.com',
  }
  const transport = createTransport(client, TableName, {
    cognito,
    allowedOrigin: origin,
    provisionProfiles: true,
    pilot: {
      hosts: [names[0]],
      eligible: names,
      reviewers: options?.reviewers ?? pilotNames.slice(names.length),
    },
    emailMacKey: randomBytes(32),
    fetchUserInfo: async (_, init) => {
      const jwt = new Headers(init?.headers).get('authorization')!
      const { sub } = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString())
      return Response.json({ sub, email: email(sub), email_verified: true })
    },
  })
  transport.verifier.cacheJwks({
    keys: [
      { ...signing.publicKey.export({ format: 'jwk' }), kty: 'RSA', kid: 'local', alg: 'RS256', use: 'sig' },
    ],
  })
  const repair = createRepairService(client, TableName)
  function token(sub: string) {
    const now = Math.floor(Date.now() / 1000)
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const message =
      encode({ alg: 'RS256', kid: 'local' }) +
      '.' +
      encode({
        sub,
        iss: 'https://cognito-idp.ap-south-1.amazonaws.com/' + cognito.userPoolId,
        iat: now,
        auth_time: now,
        exp: now + 3600,
        client_id: cognito.clientId,
        token_use: 'access',
        scope: 'openid',
      })
    return message + '.' + sign('RSA-SHA256', Buffer.from(message), signing.privateKey).toString('base64url')
  }
  const server = createServer(async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort
    const path = req.url ?? ''
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'",
    )
    try {
      if (
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== 'http://' + host) ||
        (req.headers['sec-fetch-site'] === 'cross-site' && req.headers['sec-fetch-mode'] !== 'navigate')
      ) {
        res.writeHead(403).end()
        return
      }
      if (req.headers['x-sledge-local'] === '1') {
        const session = /^\/session\/(\d+)$/.exec(path)
        if (session && req.method === 'POST' && pilotNames[+session[1]]) {
          res.end(token(pilotNames[+session[1]]))
          return
        }
        if (path.startsWith('/v1/')) {
          const headers = new Headers({ origin })
          for (const key of ['authorization', 'content-type', 'idempotency-key', 'if-match']) {
            const value = req.headers[key]
            if (typeof value === 'string') headers.set(key, value)
          }
          let body = ''
          req.setEncoding('utf8')
          for await (const chunk of req) {
            body += chunk
            if (body.length > 16384) {
              res.writeHead(413).end()
              return
            }
          }
          const result = await transport.handle(
            new Request(origin + path, { method: req.method, headers, body: body || undefined }),
          )
          const exit = /^\/v1\/rooms\/([\w-]+)\/me\/leave$/.exec(path)
          if (exit && result.status === 202) await repair.resume(exit[1])
          res.writeHead(result.status, { 'Content-Type': 'application/json' }).end(await result.text())
          return
        }
      }
      const lostAsset = lostAssets.get(path)
      if (req.method === 'GET' && lostAsset) {
        const file = new URL('../site/' + lostAsset[0], import.meta.url)
        // Match the release's standalone race assets even before a release build.
        const content = path.endsWith('.js') || path.endsWith('.css')
          ? (await build({ entryPoints: [fileURLToPath(file)], bundle: true, format: 'esm', write: false })).outputFiles[0].contents
          : await readFile(file)
        res.writeHead(200, { 'Content-Type': lostAsset[1] }).end(content)
        return
      }
      const asset = /^\/assets\/[\w-]+\.(js|css|svg|woff2)$/.exec(path)
      if (req.method !== 'GET' || (!asset && !/^\/play\/\d+\?discover$/.test(path) && !/^\/(play\/\d+(\/rooms\/[\w-]+)?)?$/.test(path))) {
        const route = path.split('?')[0]
        if (req.method === 'GET' && req.headers.accept?.includes('text/html') &&
            /^\/[\w-][\w/-]*(?:\.html?)?$/i.test(route) &&
            !/^\/(?:play|rooms|callback|session|settings|assets|api|v1)(?:\/|$)/i.test(route)) {
          const page = await readFile(new URL('../site/404.html', import.meta.url))
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(page)
          return
        }
        res.writeHead(404).end()
        return
      }
      const file = await readFile(new URL('./dist' + (asset ? path : '/index.html'), import.meta.url)).catch(error => {
        if (asset && error.code === 'ENOENT') return null
        throw error
      })
      if (!file) {
        res.writeHead(404).end()
        return
      }
      res.setHeader(
        'Content-Type',
        asset ? ({ js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' }[asset[1]]!) : 'text/html',
      )
      res.end(file)
    } catch {
      res.writeHead(503).end()
    }
  })
  server.once('close', () => client.destroy())
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  return server
}

if (import.meta.main) {
  await start(5173)
  console.log('Sledge local exchange · http://127.0.0.1:5173/')
}
