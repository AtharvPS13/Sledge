import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { start } from '../local/server.ts'
const files = new Map()
for (const name of ['index.html', 'site.js', 'site.css'])
  files.set('/' + name, await readFile('dist/release/site/' + name, 'utf8'))
assert.doesNotMatch(
  files.get('/site.js'),
  /x-sledge-local|Playing as|\/session\/|example\.test|fixture-clock/,
)
const server = await start(0),
  local = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
const site = 'https://site.test',
  api = 'https://api.test',
  hostedOrigin = 'https://example.auth.ap-south-1.amazoncognito.com'
const settings = { userPoolId: 'ap-south-1_example', clientId: 'exampleclient', hostedOrigin, apiOrigin: api }
const issuer = 'https://cognito-idp.ap-south-1.amazonaws.com/' + settings.userPoolId
const key = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = { ...key.publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'RS256', use: 'sig' }
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const see = (p, text) => p.getByText(text, { exact: true }).first().waitFor()
const errors = []
async function session(index) {
  const p = await browser.newPage({ viewport: { width: index ? 375 : 1280, height: 870 } })
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.name))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.type())
  })
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (link) => {
          window.link = link
        },
      },
    }),
  )
  let params
  const access = await (
    await fetch(local + '/session/' + index, { method: 'POST', headers: { 'x-sledge-local': '1' } })
  ).text()
  await p.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname
    const headers = {
      'access-control-allow-origin': site,
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET, POST, PUT, DELETE',
    }
    const reply = (json) => route.fulfill({ json, headers })
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (url.origin === site) {
      if (path === '/settings.json') return reply(settings)
      return route.fulfill({
        body: files.get(path) ?? files.get('/index.html'),
        contentType: path.endsWith('.js')
          ? 'text/javascript'
          : path.endsWith('.css')
            ? 'text/css'
            : 'text/html',
      })
    }
    if (url.origin === hostedOrigin && path === '/oauth2/authorize') {
      params = url.searchParams
      assert.equal(params.get('code_challenge_method'), 'S256')
      return route.fulfill({
        contentType: 'text/html',
        body:
          '<script>location.replace(' +
          JSON.stringify(site + '/callback?code=synthetic&state=' + params.get('state')) +
          ')</script>',
      })
    }
    if (url.origin === hostedOrigin && path === '/oauth2/token') {
      const data = new URLSearchParams(req.postData())
      assert.equal(
        createHash('sha256').update(data.get('code_verifier')).digest('base64url'),
        params.get('code_challenge'),
      )
      const now = Math.floor(Date.now() / 1000)
      const msg =
        encode({ alg: 'RS256', kid: 'test' }) +
        '.' +
        encode({
          iss: issuer,
          sub: 'player' + index,
          iat: now,
          exp: now + 600,
          aud: settings.clientId,
          token_use: 'id',
          nonce: params.get('nonce'),
        })
      return reply({
        access_token: access,
        id_token: msg + '.' + sign('RSA-SHA256', Buffer.from(msg), key.privateKey).toString('base64url'),
        token_type: 'Bearer',
        expires_in: 600,
        scope: 'openid email',
      })
    }
    if (req.url() === issuer + '/.well-known/jwks.json') return reply({ keys: [jwk] })
    if (url.origin === hostedOrigin && path === '/logout')
      return route.fulfill({
        contentType: 'text/html',
        body: '<script>location.replace("https://site.test/")</script>',
      })
    if (url.origin === api) {
      const h = { 'x-sledge-local': '1' }
      for (const k of ['authorization', 'content-type', 'if-match', 'idempotency-key'])
        if (req.headers()[k]) h[k] = req.headers()[k]
      assert.ok(h.authorization === 'Bearer ' + access)
      const res = await fetch(local + path + url.search, {
        headers: h,
        method: req.method(),
        body: req.postData() ?? undefined,
      })
      return route.fulfill({
        status: res.status,
        headers,
        contentType: 'application/json',
        body: await res.text(),
      })
    }
    errors.push('Unexpected network')
    return route.abort()
  })
  await p.goto(site + '/callback?state=invalid&code=fake')
  await see(p, 'Sign in again')
  assert.ok(!p.url().includes('?'))
  await click(p, 'Sign in')
  await see(p, 'My exchanges')
  assert.equal(p.url(), site + '/')
  assert.ok(await p.evaluate(() => !sessionStorage.length && !localStorage.length))
  return p
}
try {
  const host = await session(0)
  const spare = await session(8)
  await click(spare, 'Profile')
  await click(spare, 'Delete account')
  await spare.getByRole('button', { name: 'Cancel' }).focus()
  await spare.keyboard.press('Enter')
  await click(spare, 'Delete account')
  await spare.getByLabel('Disable my account and remove my data').check()
  await click(spare, 'Confirm deletion')
  await see(spare, 'Account disabled. Cleanup pending.')
  await click(host, 'Letters')
  await see(host, 'No private letters yet.')
  await click(host, 'Create')
  const players = [host]
  await click(host, 'Create room')
  await see(host, 'Winter gift club')
  for (const [i, name] of ['Asha', 'Dev', 'Ira'].entries()) {
    const guest = await session(i + 1)
    players.push(guest)
    await host.getByLabel('Verified email').fill(name.toLowerCase() + '@example.test')
    await click(host, 'Create invitation')
    await click(host, 'Copy invitation')
    const link = await host.evaluate(() => window.link)
    await guest.getByLabel('Private invitation').fill(link)
    await click(guest, 'Review invitation')
    await guest.getByLabel('Display name').fill(name)
    await guest.getByRole('checkbox').first().check()
    await click(guest, 'Join room')
    await see(guest, 'Waiting for the host')
    await click(host, 'Refresh')
    await see(host, i + 2 + ' players')
  }
  await click(host, 'Lock guest list')
  await see(host, 'Your wish list')
  for (const p of players) {
    if (p !== host) await click(p, 'Refresh')
    await p.getByLabel('Gift wish').fill('Tea')
    await p.getByLabel('Second idea').fill('Cocoa')
    await click(p, 'Save and confirm')
    await see(p, 'You’re ready')
  }
  await click(host, 'Refresh')
  await click(host, 'Draw names')
  await click(host, 'Letters')
  await click(host, 'Winter gift club · active')
  await see(host, 'Server-only draw · no blockchain receipt')
  await click(host, 'Open my letter')
  await see(host, 'Cocoa')
  await host.getByText('Report an issue').click()
  await host.getByLabel('Report about').selectOption('letter')
  await click(host, 'Send report')
  await host.getByText(/Report received/).waitFor()
  await click(host, 'Refresh')
  await host.getByText('Report an issue').click()
  await click(host, 'Send report')
  await host.getByText(/Report received/).waitFor()
  await click(host, 'My rooms')
  await host.getByLabel('Organise without taking part').check()
  await host.getByLabel('Gift type').selectOption('handmade')
  await host.getByLabel('Room name').fill('Craft night')
  await click(host, 'Create room')
  await see(host, '0 players')
  await host.getByLabel('Verified email').fill('ira@example.test')
  await click(host, 'Create invitation')
  await host.getByRole('button', { name: /Revoke invitation/ }).click()
  await host.getByRole('button', { name: /Revoke invitation/ }).waitFor({ state: 'hidden' })
  await click(host, 'Sign out')
  await see(host, 'Sign in')
  assert.deepEqual(errors, [])
  console.log('Offline managed login and four signed room sessions passed')
} finally {
  await browser.close()
  server.close()
}
