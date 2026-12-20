import { chromium } from 'playwright'
import { build } from 'esbuild'
import { blockhash, generateKeyPairSigner, getBase64EncodedWireTransaction, getSignatureFromTransaction,
  signTransactionMessageWithSigners } from '@solana/kit'
import { genesis, memoMessage, program } from '../../../services/publisher/message.ts'
import AxeBuilder from '@axe-core/playwright'
import { testLiveries } from './livery.test.mjs'
import { choose, evidence } from './evidence.mjs'
import { testReceipts } from './receipts.test.mjs'
import { testRaceProfile, testRecoveryPages } from './lost.test.mjs'
import { stationDetails, touchClock } from './scenery.test.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { start } from '../local/server.ts'
import { names, email } from '../local/shared.ts'
import checking from '../../../packages/contracts/fixtures/checking.json' with { type: 'json' }
import { buildTree, encodeRecord } from '../../../packages/verification/index.ts'
import { initial } from '../../../packages/verification/vectors.ts'
const files = new Map()
for (const name of ['index.html', 'site.js', 'room-proof.js', 'site.css', 'station.css', 'booking.css', 'coach.css', 'letters.css', 'scenery.css'])
  files.set('/' + name, await readFile('dist/release/site/' + name, 'utf8'))
for (const name of ['station.svg', 'carriage.svg', 'coach.svg', 'sorting.svg', 'morning.svg', 'signal.svg', 'libre-caslon.woff2', 'barlow.woff2', 'dm-sans.woff2'])
  files.set('/' + name, await readFile('dist/release/site/' + name))
assert.doesNotMatch(
  files.get('/site.js'),
  /x-sledge-local|Playing as|\/session\/|example\.test|fixture-clock|testMemo|Maple Leaf/,
)
assert.match(files.get('/site.js'), /Postcard inbox/)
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
const loseReply = new WeakSet()
const lateCheckIn = new WeakSet()
const delayedRead = new WeakMap()
function pauseRead(page) {
  const gate = { arrived: Promise.withResolvers(), resume: Promise.withResolvers() }
  const timer = setTimeout(() => gate.arrived.reject(new Error('Expected a final room read')), 6000)
  gate.arrived.promise.then(() => clearTimeout(timer), () => clearTimeout(timer))
  delayedRead.set(page, gate)
  return gate
}
async function session(index, intercept, beforeLogin, pass = 'skip', provider = {}) {
  const context = await browser.newContext({ hasTouch: index === 8, timezoneId: provider.timezoneId,
    viewport: { width: index ? 375 : 1280, height: 870 } })
  const p = await context.newPage()
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.name))
  const expectedErrors = new Map()
  p.on('console', (m) => {
    if (m.type() !== 'error') return
    const status = expectedErrors.get(m.location().url)
    if (status && m.text().startsWith(`Failed to load resource: the server responded with a status of ${status}`))
      expectedErrors.delete(m.location().url)
    else errors.push(m.type())
  })
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (link) => {
          if (window.denyCopy) throw Error()
          window.link = link
        },
      },
    }),
  )
  const transient = new Set(index === 0 ? ['/settings.json', '/' + settings.userPoolId + '/.well-known/jwks.json', '/v1/me/rooms'] : [])
  let params
  let access
  await p.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname
    const headers = {
      'access-control-allow-origin': site,
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET, POST, PUT, DELETE',
    }
    const reply = (json, status = 200) => {
      if (status >= 400) expectedErrors.set(req.url(), status)
      return route.fulfill({ json, headers, status })
    }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (req.method() === 'GET' && transient.delete(path)) return reply({}, 503)
    if (url.origin === site) {
      if (provider.failGameLoad && path === '/lost.js') {
        provider.failGameLoad = false
        return reply({}, 503)
      }
      if (provider.failNextSheet && path === '/lost.css') {
        provider.failNextSheet = false
        return reply({}, 503)
      }
      if (path === '/settings.json') return reply(provider.devnetPublisher ? { ...settings, devnetPublisher: provider.devnetPublisher } : settings)
      if (path.endsWith('.woff2') || path.endsWith('.svg'))
        return route.fulfill({ body: files.get(path), contentType: path.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2' })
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
      assert.equal(params.get('prompt'), 'login')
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
      const account = provider.account ?? index
      access = await (
        await fetch(local + '/session/' + account, { method: 'POST', headers: { 'x-sledge-local': '1' } })
      ).text()
      const msg =
        encode({ alg: 'RS256', kid: 'test' }) +
        '.' +
        encode({
          iss: issuer,
          sub: 'player' + account,
          email: email(names[account]), email_verified: true,
          auth_time: now - (provider.age ?? 0),
          iat: now,
          exp: now + 600,
          aud: settings.clientId,
          token_use: 'id',
          nonce: params.get('nonce'),
        })
      return reply({
        access_token: access,
        refresh_token: provider.refresh ? 'synthetic-refresh' : undefined,
        id_token: msg + '.' + sign('RSA-SHA256', Buffer.from(msg), key.privateKey).toString('base64url'),
        token_type: 'Bearer',
        expires_in: 600,
        scope: 'openid email',
      })
    }
    if (req.url() === issuer + '/.well-known/jwks.json') return reply({ keys: [jwk] })
    if (url.origin === hostedOrigin && path === '/oauth2/revoke') {
      provider.revocations = (provider.revocations ?? 0) + 1
      return reply({}, provider.rejectRevoke ? 503 : 200)
    }
    if (url.origin === hostedOrigin && path === '/logout')
      return route.fulfill({
        contentType: 'text/html',
        body: '<script>location.replace("https://site.test/")</script>',
      })
    if (url.origin === 'https://api.devnet.solana.com' && provider.devnetRpc) {
      assert.equal(req.headers().authorization, undefined)
      assert.equal(req.headers().referer, undefined)
      return reply(provider.devnetRpc(req.postDataJSON()))
    }
    if (url.origin === api) {
      const h = { 'x-sledge-local': '1' }
      for (const k of ['authorization', 'content-type', 'if-match', 'idempotency-key'])
        if (req.headers()[k]) h[k] = req.headers()[k]
      assert.ok(h.authorization === 'Bearer ' + access)
      if (path === '/v1/me/pass' ? await provider.pass?.(reply, req) : await intercept?.(url, reply, req)) return
      assert.ok(path !== '/v1/me' || req.method() !== 'DELETE', 'account deletion requires a synthetic reply')
      const res = await fetch(local + path + url.search, {
        headers: h,
        method: req.method(),
        body: req.postData() ?? undefined,
      })
      if (delayedRead.has(p) && req.method() === 'GET' && /\/rooms\/[\w-]+$/.test(path)) {
        const gate = delayedRead.get(p)
        delayedRead.delete(p)
        gate.arrived.resolve()
        await gate.resume.promise
      }
      if (res.ok && req.method() !== 'GET' && loseReply.delete(p)) return reply({})
      if (res.ok && /\/rooms\/[\w-]+$/.test(path) && lateCheckIn.delete(p)) {
        const room = await res.json()
        room.serverTime = room.data.confirmBy
        return reply(room)
      }
      if ((res.status === 404 && (path.endsWith('/preview') || path.endsWith('/me/incoming'))) ||
          (res.status === 409 && path.endsWith('/join')) ||
          (res.status === 422 && path.endsWith('/draw')))
        expectedErrors.set(req.url(), res.status)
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
  const loginButton = await beforeLogin?.(p)
  if (!beforeLogin) {
    await p.goto(site + '/callback?state=invalid&code=fake')
    await see(p, 'Sign in again')
    assert.ok(!p.url().includes('?'))
  }
  await click(p, loginButton ?? 'Sign in')
  if (pass === 'skip') await click(p, 'Skip for now')
  if (typeof pass === 'function') await pass(p)
  await p.getByRole('heading', { name: 'Departures' }).waitFor()
  assert.equal(await p.getByRole('dialog').count(), 0)
  assert.equal(p.url(), site + '/')
  assert.ok(await p.evaluate(() => !sessionStorage.length && !localStorage.length))
  assert.equal(transient.size, 0)
  return p
}

async function passPrivacy() {
  const pass = { name: 'Rowan', portrait: 'Snowy owl', scarf: 'Plum', hat: 'Classic', sky: 'Frost',
    glasses: 'Natural', knit: 'Solid', changes: 0, revision: 1 }
  const card = { id: 'club', theme: 'Books', revision: 1, status: 'Sending', state: 'Approved',
    count: 4, version: 1, peers: [], appeals: [] }
  const p = await session(7, async (url, reply, req) => {
    if (url.pathname === '/v1/me/rooms') await reply({ data: [], nextCursor: null })
    else if (url.pathname === '/v1/postcards')
      await reply([req.method() === 'POST' ? { ...card, recipient: 'Golden Fox', style: 'Pines' } : card])
    else throw Error('Unexpected account request')
    return true
  }, undefined, 'saved', {
    pass: async (reply, req) => {
      if (req.method() === 'GET') await reply({ pass, club: 'member' })
      else await reply({ error: { code: 'UNAUTHENTICATED' } }, 401)
      return true
    },
  })
  await click(p, 'Discover')
  await click(p, 'Open postcard club')
  await click(p, 'The Midnight Readers')
  await click(p, 'Open assignment')
  await see(p, 'For Golden Fox')
  await click(p, 'Passenger pass: Rowan')
  await p.getByRole('dialog').waitFor()
  assert.equal(await p.locator('[data-assignment]').count(), 0)
  await p.keyboard.press('Escape')
  await see(p, 'Open assignment')
  await click(p, 'Passenger pass: Rowan')
  await click(p, 'Save pass')
  await see(p, 'Session expired. Sign in again.')
  assert.equal(await p.locator('.pass-badge, .directory, .pass-dialog').count(), 0)
  await p.context().close()
}

async function checkWritingField(field) {
  await field.focus()
  const style = await field.evaluate(el => {
    const css = getComputedStyle(el)
    return { focused: el === document.activeElement, size: parseFloat(css.fontSize),
      height: el.offsetHeight, ring: parseFloat(css.outlineWidth), width: el.clientWidth }
  })
  assert.ok(style.focused && style.size >= 16 && style.height >= 48 && style.ring >= 2 && style.width > 0)
}

const passenger = 'तारा 林'
async function customizePass(p) {
  const editor = p.getByRole('dialog', { name: 'Your passenger pass' })
  const name = editor.getByLabel('Passenger name')
  await editor.waitFor()
  assert.equal(await editor.getByRole('button', { name: 'Skip for now' }).getAttribute('data-action'), 'secondary')
  const calls = []
  const record = req => calls.push(req.url())
  p.on('request', record)
  await checkWritingField(name)
  const suggestion = await name.inputValue()
  assert.ok(suggestion.trim().length)
  await click(p, 'Suggest another')
  assert.notEqual(await name.inputValue(), suggestion)
  await editor.getByRole('radio', { name: 'Pine conductor' }).press('ArrowRight')
  assert.ok(await editor.getByRole('radio', { name: 'Holly reader' }).isChecked())
  await editor.getByRole('radio', { name: 'Snowy owl' }).check()
  await editor.getByRole('radio', { name: 'Spruce' }).check()
  await editor.getByRole('img', { name: 'Snowy owl with a spruce scarf' }).waitFor()
  await click(p, 'Reset portrait')
  assert.ok(await editor.getByRole('radio', { name: 'Pine conductor' }).isChecked())
  await editor.getByRole('radio', { name: 'Winter elf' }).check()
  await editor.getByRole('radio', { name: 'Spruce' }).check()
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  const portrait = editor.locator('.pass-print')
  await portrait.hover({ position: { x: 20, y: 50 } })
  assert.ok(await portrait.evaluate(el => el.style.getPropertyValue('--look-x').startsWith('-')))
  await name.hover()
  assert.equal(await portrait.evaluate(el => el.style.getPropertyValue('--look-x')), '')
  await name.fill(' ')
  await click(p, 'Save pass')
  await see(p, 'Enter a name for your pass.')
  await name.fill('星'.repeat(33))
  await click(p, 'Save pass')
  await see(p, 'Use up to 32 characters.')
  assert.equal(await name.inputValue(), '星'.repeat(33))
  assert.ok(await editor.getByRole('radio', { name: 'Winter elf' }).isChecked())
  for (const draft of ['<Mira>', 'Mira()']) {
    await name.fill(draft)
    const printed = editor.locator('.pass-print bdi')
    assert.equal(await printed.textContent(), draft)
    assert.equal(await printed.locator('*').count(), 0)
    await name.press('Enter')
    await see(p, 'Use letters, numbers or emoji. Hyphens and apostrophes are welcome.')
    assert.equal(await name.inputValue(), draft)
    assert.ok(await name.evaluate(el => el === document.activeElement && el.getAttribute('aria-invalid') === 'true'))
  }
  await evidence(p, 'passenger-name-error')
  await name.fill(passenger)
  assert.equal(await name.getAttribute('aria-invalid'), 'false')
  await evidence(p, 'passenger')
  await click(p, 'Save pass')
  await p.getByRole('button', { name: `Passenger pass: ${passenger}` }).waitFor()
  await click(p, 'Profile')
  await click(p, 'Edit passenger pass')
  assert.equal(await name.inputValue(), passenger)
  await name.fill('Discard me')
  await p.keyboard.press('Escape')
  assert.equal(await p.locator(':focus').innerText(), 'Edit passenger pass')
  await click(p, 'Edit passenger pass')
  assert.equal(await name.inputValue(), passenger)
  await name.fill('星'.repeat(32))
  await click(p, 'Save pass')
  await click(p, `Passenger pass: ${'星'.repeat(32)}`)
  await name.fill(passenger)
  await click(p, 'Save pass')
  await click(p, 'Edit passenger pass')
  await see(p, 'Name changes used. You can still change your look.')
  assert.ok(await name.evaluate(el => el.readOnly))
  await editor.getByRole('radio', { name: 'Crown' }).check()
  await editor.getByRole('radio', { name: 'Round', exact: true }).check()
  await editor.getByRole('radio', { name: 'Stripes' }).check()
  await click(p, 'Save pass')
  await editor.waitFor({ state: 'hidden' })
  assert.ok(calls.filter(url => url.startsWith(api)).every(url => url === api + '/v1/me/pass'))
  p.off('request', record)
  await click(p, 'Home')
}

async function story(p) {
  const resources = []
  const record = req => resources.push(req.url(), req.postData() ?? '')
  p.on('request', record)
  await p.addInitScript(() => {
    window.firstSheet = 'missing'
    new MutationObserver(() => {
      if (window.firstSheet === 'missing' && document.querySelector('link[rel=stylesheet]'))
        window.firstSheet = location.hash ? 'before scrub' : 'clean'
    }).observe(document, { childList: true, subtree: true })
  })
  await p.goto(site + '/rooms/room#token=private')
  await see(p, 'Invitation protected. Sign in to continue.')
  await see(p, 'Create an account')
  await see(p, 'Join by invitation')
  await p.getByText(/paste the original link from your host/).waitFor()
  assert.equal(await p.evaluate(() => window.firstSheet), 'clean')
  assert.equal(p.url(), site + '/')
  assert.ok(!resources.some(item => /station\.svg|carriage\.svg|token=private/.test(item)))
  await p.goto(site + '/callback?error=access_denied&state=cancel')
  await see(p, 'Sign in again')
  await p.getByText('Can’t get into your account?').press('Enter')
  await p.getByText(/Forgot your password/).waitFor()
  await evidence(p, 'ticket-office')
  assert.equal(p.url(), site + '/')
  await p.goto(site)
  await see(p, 'A little more sky')
  await p.mouse.move(1040, 380)
  await p.locator('.story .snow:not([hidden])').waitFor()
  const position = () => p.locator('.express').evaluate(el => getComputedStyle(el).transform)
  const start = await position()
  await p.waitForFunction(first => getComputedStyle(document.querySelector('.express')).transform !== first, start)
  await click(p, 'Pause story')
  assert.equal(await p.locator('.story .snow').count(), 0)
  assert.equal(await p.locator('.express').evaluate(el => el.getAnimations()[0].playState), 'paused')
  await evidence(p, 'mountain-train')
  await p.getByRole('button', { name: 'Next scene' }).press('ArrowRight')
  await see(p, 'Where do the stars go?')
  await evidence(p, 'mira')
  await click(p, 'Next scene')
  await see(p, 'Seat 24')
  await evidence(p, 'parcel')
  await click(p, 'Next scene')
  await see(p, 'For the sky.')
  await evidence(p, 'sketchbook')
  await click(p, 'Next scene')
  await see(p, 'What’s your wish this Christmas?')
  assert.equal(await p.locator('main:focus').count(), 1)
  const note = p.getByRole('textbox', { name: 'My Christmas wish' })
  const paper = await note.evaluate(el => getComputedStyle(el).backgroundImage)
  await p.keyboard.press('Tab')
  assert.ok(await note.evaluate(el => el === document.activeElement && getComputedStyle(el).resize === 'none'))
  assert.notEqual(await note.evaluate(el => getComputedStyle(el).backgroundImage), paper)
  assert.match(await note.getAttribute('aria-describedby'), /wish-privacy/)
  const wish = p.getByRole('button', { name: 'Make a wish' })
  assert.equal(await wish.getAttribute('data-action'), 'primary')
  assert.ok(await p.evaluate(() => matchMedia('(prefers-reduced-motion: no-preference)').matches))
  await wish.hover()
  const { x, y, width, height } = await wish.boundingBox()
  for (const fraction of [.2, .8]) {
    await p.mouse.move(x + width * fraction, y + height / 2)
    await p.waitForFunction(target => {
      const button = document.querySelector('.wish-slip button[data-action="primary"]')
      return Math.abs(parseFloat(button.style.getPropertyValue('--day')) - target) < .05
    }, fraction)
  }
  await note.fill('  ')
  await click(p, 'Make a wish')
  assert.equal(await p.getByLabel('My Christmas wish').evaluate(el => el.validity.valid), false)
  await p.getByLabel('My Christmas wish').fill('a-private-starry-night')
  await click(p, 'Make a wish')
  await see(p, 'Your wish is yours to keep.')
  assert.equal(await p.locator('textarea').count(), 0)
  await evidence(p, 'wished')
  assert.ok(await p.evaluate(() => !localStorage.length && !sessionStorage.length))
  assert.ok(!resources.some(item => item.includes('a-private-starry-night')))
  await click(p, 'Replay story')
  await see(p, 'Pause story')
  assert.equal(await p.locator('.express').evaluate(el => el.getAnimations()[0].playState), 'running')
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await see(p, 'Play story')
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.reload()
  await see(p, 'Play story')
  await click(p, 'Skip story')
  await p.getByRole('button', { name: 'Replay story' }).press('Enter')
  await see(p, 'Play story')
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0)
  await click(p, 'Skip story')
  await see(p, 'What’s your wish this Christmas?')
  await see(p, 'Create an account')
  await p.getByText('Can’t get into your account?').press('Enter')
  await p.getByText(/check that inbox for a reset code/).waitFor()
  await evidence(p, 'wish')
  await p.getByLabel('My Christmas wish').fill('a-private-starry-night')
  await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  assert.equal(await p.getByLabel('My Christmas wish').inputValue(), '')
  await click(p, 'Explore themes')
  await choose(p, 'Interest', 'Handmade')
  await p.getByLabel('Find a theme').fill('Craft')
  await click(p, 'Back to the station')
  await see(p, 'What’s your wish this Christmas?')
  assert.ok(!resources.some(item => item.includes('a-private-starry-night') || item.startsWith(api)))
  p.off('request', record)
  // A clean-visit Sign in must still reach the provider when the artwork is missing.
  await p.route('**/*.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }))
  await p.reload()
  await see(p, 'A little more sky')
  await p.unroute('**/*.svg')
}

async function dropdownJourney(p) {
  const trigger = p.getByRole('combobox', { name: 'Interest', exact: true })
  const menu = p.getByRole('listbox', { name: 'Interest' })
  const highlighted = () => trigger.evaluate(el => document.getElementById(el.getAttribute('aria-activedescendant'))?.textContent)
  await trigger.press('Space')
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
  assert.equal(await menu.getByRole('option', { selected: true }).textContent(), 'All themes')
  await p.keyboard.press('ArrowDown')
  assert.equal(await highlighted(), 'Books')
  await evidence(p, 'dropdown')
  await p.keyboard.press('End')
  assert.equal(await highlighted(), 'Handmade')
  await p.keyboard.press('Home')
  assert.equal(await highlighted(), 'All themes')
  await p.keyboard.press('Escape')
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
  assert.ok(await trigger.evaluate(el => el.matches(':focus')))
  assert.equal(await trigger.textContent(), 'All themes')
  await trigger.click()
  await p.getByRole('heading', { name: 'Discover' }).click()
  assert.equal(await p.getByRole('option').count(), 0)
  await trigger.press('ArrowUp')
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await menu.waitFor({ state: 'hidden' })
  await p.evaluate(() => window.scrollTo(0, 0))
  await trigger.press('ArrowDown')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Tab')
  assert.equal(await p.locator(':focus').textContent(), 'Reset filters')
  assert.equal(await p.locator(':focus').getAttribute('data-action'), 'secondary')
  assert.equal(await trigger.textContent(), 'All themes')
  await p.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  await trigger.press('i')
  await p.keyboard.press('n')
  assert.equal(await highlighted(), 'Indie')
  assert.ok(await menu.evaluate(el => el.getAnimations({ subtree: true }).length === 0))
  await p.keyboard.press('Enter')
  assert.equal(await trigger.textContent(), 'Indie')
  await p.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
  await click(p, 'Reset filters')
  assert.equal(await trigger.textContent(), 'All themes')
  await trigger.press('Enter')
  await p.keyboard.press('End')
  await p.keyboard.press('Enter')
  assert.equal(await trigger.textContent(), 'Handmade')
  const viewport = p.viewportSize()
  for (const width of [320, 375, 390]) {
    await p.setViewportSize({ width, height: 844 })
    const reset = p.getByRole('button', { name: 'Reset filters' })
    const field = await trigger.boundingBox()
    const action = await reset.boundingBox()
    assert.ok(Math.abs(field.y - action.y) < 5 && field.height <= action.height, `Discover filter row at ${width}`)
  }
  await p.setViewportSize(viewport)
}

async function stationJourney() {
  const requests = []
  let failure
  const delayed = Promise.withResolvers()
  const p = await session(7, async (url, reply) => {
    requests.push(url.pathname)
    if (failure === 'delay') await delayed.promise
    if (!failure || failure === 'delay') return false
    if (failure === 'denied' || failure === 'expired') {
      const expired = failure === 'expired'
      await reply({ error: expired ? { code: 'UNAUTHENTICATED', action: 'signIn' }
        : { code: 'FORBIDDEN', action: 'refresh' }, requestId: 'test' }, expired ? 401 : 403)
      return true
    }
    await reply({}) // Unreadable list response
    return true
  })
  const nav = p.getByRole('navigation', { name: 'Main' })
  const board = p.getByRole('list', { name: 'My exchanges' })
  await see(p, 'No exchanges yet')
  assert.deepEqual(await nav.getByRole('button').allTextContents(), ['Home', 'Discover', 'Create', 'Letters', 'Profile'])
  assert.equal(await nav.locator('[data-action]').count(), 0)
  assert.equal(await p.getByLabel('Room name').count(), 0)
  assert.equal(await p.locator('main:focus').count(), 1)
  await p.emulateMedia({ reducedMotion: 'reduce' })
  requests.length = 0
  await click(p, 'Discover')
  await p.getByLabel('Find a theme').fill('no such poster')
  await see(p, 'No matching themes')
  await click(p, 'Reset filters')
  assert.equal(await p.locator('main').evaluate(el => getComputedStyle(el).borderTopWidth), '0px')
  await evidence(p, 'discover')
  await dropdownJourney(p)
  await p.locator('summary').filter({ hasText: 'Handmade Post & Tea Craft' }).press('Enter')
  await see(p, 'Example dates and group size')
  await click(p, 'Use this theme')
  assert.equal(await p.getByRole('combobox', { name: 'Gift type' }).textContent(), 'Handmade')
  assert.equal(await p.getByLabel(/Gift budget/).inputValue(), '0')
  assert.equal(await p.getByLabel('Room name').inputValue(), 'Handmade Post & Tea Craft')
  await checkWritingField(p.getByLabel('Room name'))
  await checkWritingField(p.getByLabel(/Gift budget/))
  await checkWritingField(p.getByLabel('Join by'))
  const organise = p.getByLabel('Organise without taking part')
  await organise.press('Space')
  assert.ok(await organise.isChecked())
  await organise.press('Space')
  assert.equal(await organise.isChecked(), false)
  await p.getByLabel('Join by').fill(await p.getByLabel('Send by').inputValue())
  await click(p, 'Review terms')
  await see(p, 'Choose a send date after joining closes.')
  assert.equal(await p.locator(':focus').getAttribute('name'), 'send')
  await p.getByLabel('Send by').fill(await p.getByLabel('Open gifts').inputValue())
  await click(p, 'Review terms')
  await see(p, '₹0 including shipping')
  await see(p, 'Host and player')
  assert.equal(await p.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), false)
  await click(p, 'Create')
  await see(p, 'Review your exchange')
  await click(p, 'Edit terms')
  assert.equal(await p.getByRole('combobox', { name: 'Gift type' }).textContent(), 'Handmade')
  await click(p, 'Home')
  await p.getByRole('dialog', { name: 'Leave this draft?' }).waitFor()
  assert.equal(await p.locator('.dialog-heading .porter').count(), 1)
  await evidence(p, 'discard-draft')
  await click(p, 'Keep editing')
  assert.equal(await p.getByLabel(/Gift budget/).inputValue(), '0')
  await click(p, 'Home')
  await click(p, 'Discard draft')
  await see(p, 'No exchanges yet')
  assert.deepEqual(requests, ['/v1/me/rooms'])
  requests.length = 0
  await click(p, 'Create')
  await p.getByLabel(/Gift budget/).fill('100001')
  await click(p, 'Review terms')
  await see(p, 'Enter a whole amount from ₹0 to ₹1,00,000.')
  await p.getByLabel(/Gift budget/).fill('0')
  await choose(p, 'Gift type', 'Digital')
  await evidence(p, 'create')
  assert.deepEqual(requests, [])

  // Cross the API's 25-room page boundary using real signed writes.
  for (let i = 1; i <= 26; i++) {
    if (i > 1) await click(p, 'Create')
    await p.getByLabel('Room name').fill(`Alpine club ${i}`)
    await click(p, 'Review terms')
    if (i === 1) {
      await p.locator('.booking-review').getByText('Digital', { exact: true }).waitFor()
      await see(p, '₹0 including shipping')
      await evidence(p, 'terms')
      loseReply.add(p)
    }
    if (i === 1) {
      await p.getByRole('button', { name: 'Create room' }).evaluate(b => { b.click(); b.click() })
    } else await click(p, 'Create room')
    if (i === 1) {
      await see(p, 'The result is uncertain. Retry the same request to check it.')
      assert.equal(requests.filter(path => path === '/v1/rooms').length, 1)
      assert.ok(await nav.getByRole('button', { name: 'Home' }).isDisabled())
      assert.ok(await p.locator('button[role=combobox]').isDisabled())
      await click(p, 'Retry')
    }
    await p.getByRole('heading', { name: `Alpine club ${i}`, exact: true }).waitFor()
    await p.getByLabel('Verified email').waitFor()
  }
  await click(p, 'Home')
  await board.waitFor()
  assert.equal(await board.getByRole('button').count(), 25)
  const more = p.getByRole('button', { name: 'More rooms' })
  assert.equal(await more.getAttribute('data-action'), 'secondary')
  const pageTwo = p.waitForResponse(r => r.url().includes('/v1/me/rooms?cursor=') && r.request().method() === 'GET')
  await more.click()
  const [last] = (await (await pageTwo).json()).data
  await board.getByText(last.title, { exact: true }).waitFor()
  assert.equal(await board.getByRole('button').count(), 26)
  assert.ok((await p.locator(':focus').innerText()).includes(last.title))
  requests.length = 0
  await p.keyboard.press('Enter')
  await p.getByRole('heading', { name: last.title, exact: true }).waitFor()
  assert.equal(requests[0], '/v1/rooms/' + last.id)
  assert.ok(requests.every(path => !path.includes('assignment') && !path.endsWith('/open')))

  // All 26 rooms are still accepting players. Only show the empty state after the last page.
  await click(p, 'Letters')
  await see(p, 'No draws on this page. Check your other rooms.')
  assert.equal(await p.getByText('No private letters yet.').count(), 0)
  assert.equal(await more.getAttribute('data-action'), 'secondary')
  await more.press('Enter')
  await see(p, 'No private letters yet.')
  assert.equal(await p.locator('.letter-list .booking-page:focus').count(), 1)
  assert.equal(await p.getByText(/Alpine club/).count(), 0)
  failure = 'list'
  await click(p, 'Home')
  await p.getByRole('alert').waitFor()
  assert.equal(await board.count(), 0)
  assert.equal(await p.locator('[data-alpine-launch], dialog.alpine').count(), 0)
  await evidence(p, 'retry-list')
  failure = 'delay'
  await click(p, 'Retry')
  await see(p, 'Loading exchanges…')
  assert.ok(await nav.getByRole('button', { name: 'Letters' }).isDisabled())
  assert.equal(await p.locator('.rail-list .sleigh-spinner').count(), 1)
  await evidence(p, 'loading-exchanges')
  delayed.resolve()
  await board.waitFor()
  failure = 'denied'
  await board.getByRole('button').first().click()
  await see(p, 'This exchange is unavailable. Refresh your list to check access.')
  assert.equal(await board.count(), 0)
  assert.equal(await p.locator('[data-alpine-launch], dialog.alpine').count(), 0)
  await evidence(p, 'access-unavailable')
  await click(p, 'Profile')
  await click(p, 'Make a passenger pass')
  await p.getByLabel('Passenger name').fill('Station inspector')
  await click(p, 'Save pass')
  await click(p, 'Home')
  await see(p, 'This exchange is unavailable. Refresh your list to check access.')
  failure = 'expired'
  await click(p, 'Retry')
  await see(p, 'Session expired. Sign in again.')
  assert.equal(await p.getByText(/Alpine club/).count(), 0)
  assert.equal(await p.getByText('Station inspector').count(), 0)
  await p.getByRole('button', { name: 'Sign in', exact: true }).waitFor()
  assert.equal(await p.locator('[data-alpine-launch], dialog.alpine').count(), 0)
  await evidence(p, 'session-expired')
  await p.context().close()

  // Sign out with a page request in flight. Its late response must never restore the list.
  const release = Promise.withResolvers()
  const signedOut = await session(7, async url => {
    if (url.searchParams.has('cursor')) await release.promise
  }, undefined, 'returning')
  await signedOut.keyboard.press('Tab')
  assert.equal(await signedOut.locator(':focus').innerText(), 'Skip to main content')
  await signedOut.keyboard.press('Enter')
  assert.equal(await signedOut.locator('main:focus').count(), 1)
  const pending = signedOut.waitForRequest(r => r.method() === 'GET' && r.url().includes('/v1/me/rooms?cursor='))
  await click(signedOut, 'More rooms')
  await pending
  await click(signedOut, 'Sign out')
  await see(signedOut, 'Sign in')
  release.resolve()
  assert.equal(await signedOut.getByText(/Alpine club/).count(), 0)
  // Keep the synthetic clock isolated from signed requests.
  await signedOut.clock.install()
  await signedOut.reload()
  await see(signedOut, 'Pause story')
  await signedOut.clock.fastForward(4500)
  await click(signedOut, 'Pause story')
  await signedOut.clock.fastForward(10000)
  await see(signedOut, 'A little more sky')
  await click(signedOut, 'Play story')
  for (const title of ['Where do the stars go?', 'Seat 24', 'For the sky.', 'What’s your wish this Christmas?']) {
    await signedOut.clock.fastForward(title === 'Where do the stars go?' ? 4200 : 8600)
    await see(signedOut, title)
  }
  await signedOut.context().close()
}

async function accountJourney() {
  const provider = { age: 301, refresh: true }
  const deletions = []
  const p = await session(9, async (url, reply, req) => {
    if (req.method() !== 'DELETE') return
    deletions.push(req.postDataJSON())
    await reply({ error: { code: 'UNAUTHENTICATED', action: 'signIn' }, requestId: 'fresh' }, 401)
    return true
  }, undefined, 'skip', provider)
  await click(p, 'Profile')
  await see(p, 'Signed in as r•••@example.test')
  await p.getByText('Help with sign-in').press('Enter')
  await p.getByText(/under “Join by invitation” on Departures/).waitFor()
  await click(p, 'Delete account')
  await see(p, 'Sign in again to continue')
  assert.equal(await p.getByRole('checkbox').count(), 0)
  provider.age = 0
  await click(p, 'Sign in again')
  await click(p, 'Skip for now')
  await click(p, 'Profile')
  assert.equal(await p.getByRole('dialog').count(), 0)
  await click(p, 'Make a passenger pass')
  await p.getByLabel('Passenger name').fill('Old passenger')
  await click(p, 'Save pass')
  provider.account = 10
  await click(p, 'Switch account')
  await click(p, 'Skip for now')
  await click(p, 'Profile')
  await see(p, 'Signed in as t•••@example.test')
  assert.doesNotMatch(await p.locator('body').innerText(), /Old passenger|r•••/)
  assert.equal(provider.revocations, 2)
  await click(p, 'Delete account')
  await p.getByLabel('No, I haven’t').check()
  await click(p, 'Confirm deletion')
  assert.ok(await p.getByRole('checkbox').evaluate(el => el.matches(':invalid')))
  await p.getByRole('checkbox').check()
  await click(p, 'Confirm deletion')
  await see(p, 'Session expired. Sign in again.')
  assert.deepEqual(deletions, [{ confirm: true, untrackedPurchase: false }])
  assert.equal(await p.getByRole('dialog').count(), 0)
  assert.equal(await p.getByText(/t•••/).count(), 0)
  await click(p, 'Sign in')
  await click(p, 'Skip for now')
  provider.rejectRevoke = true
  await click(p, 'Sign out')
  await see(p, 'This tab is signed out')
  assert.equal(await p.getByRole('navigation').count(), 0)
  await click(p, 'Finish signing out')
  await see(p, 'Sign in')
  assert.ok(await p.evaluate(() => !localStorage.length && !sessionStorage.length))
  await p.context().close()
}

async function preview(p, link) {
  await p.getByText('Join by invitation', { exact: true }).click()
  await p.getByLabel('Private invitation').fill(link)
  await click(p, 'Review invitation')
}
async function join(p, alias) {
  await p.getByLabel('Display name').fill(alias)
  await p.getByRole('checkbox').first().check()
  await click(p, 'Join room')
}

async function inviteFirst(host) {
  await host.getByLabel('Verified email').fill('asha@example.test')
  loseReply.add(host)
  await click(host, 'Create invitation')
  await click(host, 'Retry')
  await see(host, 'The link can’t be recovered. Reissue it for the same inbox.')
  await host.getByLabel('Verified email').fill('asha@example.test')
  await click(host, 'Reissue invitation')
  await host.evaluate(() => { window.denyCopy = true })
  await click(host, 'Copy invitation')
  const manual = host.getByLabel('Copy this private link')
  const old = await manual.inputValue()
  assert.ok(await manual.evaluate(el => el.readOnly && el.selectionEnd === el.value.length))
  await click(host, 'Hide link')
  assert.equal(await manual.count(), 0)
  await host.evaluate(() => { window.denyCopy = false })
  await host.getByLabel('Verified email').fill('asha@example.test')
  await click(host, 'Reissue invitation')
  await click(host, 'Copy invitation')
  const link = await host.evaluate(() => window.link)
  assert.ok(old !== link)
  await evidence(host, 'invitations')
  assert.equal(await host.getByRole('button', { name: 'Refresh', exact: true }).getAttribute('data-action'), 'secondary')
  await click(host, 'Refresh')
  await host.getByLabel('Verified email').waitFor()
  assert.equal(await host.getByRole('button', { name: 'Copy invitation' }).count(), 0)
  let limited = true
  const other = await session(4, async (url, reply) => {
    if (!limited || !url.pathname.endsWith('/preview')) return
    limited = false
    await reply({ error: { code: 'RATE_LIMITED', action: 'retry', retryAfterMs: 800 }, requestId: 'limit' }, 429)
    return true
  })
  await preview(other, link)
  await see(other, 'Too many attempts. Wait before checking again.')
  assert.ok(await other.getByRole('button', { name: 'Review latest terms' }).isDisabled())
  await click(other, 'Review latest terms')
  await see(other, 'Invitation unavailable')
  assert.equal(await other.getByText('Winter gift club').count(), 0)
  await other.context().close()
  const guest = await session(1, undefined, async page => {
    await page.goto(link)
    await see(page, 'Invitation protected. Sign in to continue.')
    assert.ok(page.url() === site + '/')
    assert.ok(await page.evaluate(() => !localStorage.length && !sessionStorage.length))
  })
  await preview(guest, old)
  await see(guest, 'Invitation unavailable')
  await click(guest, 'Back to departures')
  await preview(guest, link)
  await see(guest, 'Signed in as a•••@example.test')
  await checkWritingField(guest.getByLabel('Display name'))
  await guest.getByLabel('Display name').fill('Asha')
  await evidence(guest, 'invitation')
  await click(guest, 'Join room')
  assert.ok(await guest.getByRole('checkbox').evaluate(el => !el.validity.valid))
  // Advance the room revision before joining, then explicitly accept the new offer.
  await host.getByLabel('Verified email').fill('kabir@example.test')
  await click(host, 'Create invitation')
  await host.getByRole('button', { name: /Revoke invitation 2/ }).waitFor()
  await join(guest, 'Asha')
  await see(guest, 'The room changed')
  assert.equal(await guest.getByRole('checkbox').count(), 0)
  await click(guest, 'Review latest terms')
  assert.ok(!await guest.getByRole('checkbox').isChecked())
  await guest.getByLabel('Display name').fill('asha@example.test')
  await guest.getByRole('checkbox').check()
  await click(guest, 'Join room')
  await see(guest, 'Use letters, numbers or emoji. Leave out links and contact details.')
  return guest
}

async function privateTicket(p) {
  const open = p.getByRole('button', { name: 'Open my letter' })
  const hide = p.getByRole('button', { name: 'Hide letter' })
  const name = p.locator('[data-recipient]')
  const stub = p.locator('.ticket-stub')
  async function sealed() {
    await open.waitFor()
    assert.equal(await name.count(), 0)
    assert.doesNotMatch(await p.locator('body').textContent(), /Asha|Dev|Ira|Cocoa/)
  }
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await sealed()
  await see(p, 'Server-only draw · no blockchain receipt')
  await evidence(p, 'sealed')
  const before = await stub.boundingBox()
  const gate = pauseRead(p)
  await open.press('Enter')
  await gate.arrived.promise
  await see(p, 'Checking your seat and draw…')
  assert.equal(await name.count(), 0)
  assert.ok(await hide.isEnabled())
  assert.deepEqual(await stub.boundingBox(), before)
  await p.keyboard.press('Escape')
  gate.resume.resolve()
  await sealed()
  await click(p, 'Refresh')
  await open.waitFor()

  // Interrupt the actual cover motion; no timer may reveal a name after a dismissal.
  await p.evaluate(() => {
    window.punch = new Promise(resolve => {
      function start(e) {
        if (e.animationName !== 'lift-cover') return
        document.removeEventListener('animationstart', start)
        e.target.getAnimations()[0].pause()
        resolve(true)
      }
      document.addEventListener('animationstart', start)
    })
  })
  await open.press('Enter')
  await see(p, 'Cocoa')
  await p.waitForFunction(() => document.getAnimations().some(a => a.playState === 'paused'))
  assert.ok(await p.evaluate(() => window.punch))
  assert.equal(await name.count(), 1)
  assert.match(await name.innerText(), /^(Asha|Dev|Ira)$/)
  assert.equal(await p.getByRole('heading', { name: 'Your private recipient' }).evaluate(n => n === document.activeElement), true)
  assert.deepEqual(await stub.boundingBox(), before)
  await p.keyboard.press('Escape')
  await sealed()
  assert.equal(await p.locator(':focus').innerText(), 'Open my letter')
  assert.equal(await p.evaluate(() => document.getAnimations().filter(a => a.animationName === 'lift-cover').length), 0)

  await p.setViewportSize({ width: 390, height: 844 })
  const cpu = await p.context().newCDPSession(p)
  await cpu.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await open.click()
  await see(p, 'Cocoa')
  assert.equal(await p.locator('.snow, .station-scene').count(), 0)
  const motion = await p.evaluate(async () => {
    const frames = []
    const animations = document.querySelector('.gift-ticket').getAnimations({ subtree: true })
    const stub = document.querySelector('.ticket-stub')
    const control = document.querySelector('[data-conceal]')
    while (animations.some(a => a.playState === 'running')) {
      const t = await new Promise(requestAnimationFrame)
      const { x, y } = stub.getBoundingClientRect()
      frames.push([t, x, y, control.getBoundingClientRect().y])
    }
    const elapsed = frames.slice(1).map(([t], i) => t - frames[i][0]).sort((a,b) => a-b)
    return { frames: frames.length, positions: new Set(frames.map(f => f.slice(1).join(','))).size,
      medianMs: Math.round(elapsed[Math.floor(elapsed.length / 2)]) }
  })
  assert.ok(motion.frames > 1)
  assert.equal(motion.positions, 1)
  console.log('Ticket at 390px with 4× CPU slowdown', motion)
  await cpu.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  await cpu.detach()
  await p.setViewportSize({ width: 1280, height: 870 })
  await evidence(p, 'revealed')
  assert.ok(await p.evaluate(() => !sessionStorage.length && !localStorage.length && !location.hash))
  assert.doesNotMatch(await p.title(), /Cocoa|Asha|Dev|Ira/)
  assert.doesNotMatch((await p.locator('[aria-live], [role=status], [role=alert]').allTextContents()).join(), /Cocoa|Asha|Dev|Ira/)
  assert.equal(await p.getByRole('button', { name: /Check receipt|Reserve gift/ }).count(), 0)
  await hide.click()
  await sealed()
  await p.emulateMedia({ reducedMotion: 'reduce' })
  for (const type of ['blur', 'popstate', 'visibilitychange']) {
    await open.press('Enter')
    await see(p, 'Cocoa')
    assert.equal(await p.locator('.gift-ticket').evaluate(n => n.getAnimations({ subtree: true }).length), 0)
    assert.ok(await p.evaluate(type => {
      if (type !== 'visibilitychange') window.dispatchEvent(new Event(type))
      else {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true })
        document.dispatchEvent(new Event(type))
      }
      return !document.querySelector('[data-recipient]') && !document.body.textContent.includes('Cocoa')
    }, type), `clear the DOM during ${type}`)
    if (type === 'visibilitychange') await p.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await sealed()
  }
  await open.click()
  await see(p, 'Cocoa')
  await click(p, 'Letters')
  await see(p, 'Winter gift club')
  assert.equal(await name.count(), 0)
  await p.getByRole('button', { name: /Winter gift club/ }).click()
  await sealed()

  // A progress response may contain the full assignment. Interrupt it on its last read.
  await open.click()
  await see(p, 'Cocoa')
  const progress = pauseRead(p)
  await click(p, 'Confirm recipient')
  await progress.arrived.promise
  await see(p, 'Updating your gift…')
  assert.equal(await name.count(), 0)
  assert.ok(await hide.isEnabled())
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  progress.resume.resolve()
  await sealed()
  await click(p, 'Refresh')
  await open.click()
  await see(p, 'Cocoa')
  await p.getByRole('button', { name: 'Reserve gift' }).waitFor()
  assert.doesNotMatch(await p.locator('main').innerText(), /You can order/)
  await hide.press('Enter')
  await sealed()
}

// A release with no publisher pin must withhold shopping actions even
// if the assignment response suggests them, and drop the letter on a changed binding.
async function receiptJourney() {
  const room = structuredClone(checking.room)
  const envelope = data => ({ data, activeVersion: 1, revision: room.revision, serverTime: room.joinBy })
  let expired = false
  const p = await session(9, async (url, reply) => {
    if (expired) await reply({ error: { code: 'UNAUTHENTICATED', action: 'signIn' }, requestId: 'test' }, 401)
    else if (url.pathname === '/v1/me/rooms') await reply({ data: [room], nextCursor: null })
    else if (url.pathname.endsWith('/me/open')) {
      room.revision++
      await reply(envelope({ ...checking.letter, can: ['hide', 'check', 'ack'],
        recipient: { ...checking.letter.recipient, ...(room.revision > 15 ? {
          display: '雪'.repeat(32), wish: ['Sketchbooks'.repeat(9), 'دفتر رسم'.repeat(10), 'A pocket notebook'],
        } : {}) } }))
    } else {
      assert.match(url.pathname, /\/rooms\/r_snow(\/status)?$/)
      await reply(envelope(room))
    }
    return true
  }, undefined, false)
  await click(p, 'Letters')
  await p.getByRole('button', { name: /Snow Day Readers/ }).click()
  await click(p, 'Open my letter')
  await see(p, 'Maple Leaf')
  await see(p, 'Check the receipt before confirming your recipient.')
  assert.equal(await p.getByRole('button', { name: 'Check receipt' }).getAttribute('data-action'), 'secondary')
  assert.equal(await p.getByRole('button', { name: 'Hide letter' }).getAttribute('data-action'), null)
  await click(p, 'Check receipt')
  await see(p, 'Receipt unavailable. Keep shopping paused and try again.')
  assert.equal(await p.getByRole('button', { name: /Confirm recipient|Reserve gift/ }).count(), 0)
  assert.doesNotMatch(await p.locator('main').innerText(), /Server-only|Inclusion confirmed/)
  await evidence(p, 'receipt-unavailable')
  room.pins.publisher = '3'.repeat(43)
  await click(p, 'Check receipt')
  await see(p, 'Receipt mismatch. Stop shopping.')
  assert.equal(await p.locator('[data-recipient]').count(), 0)
  await click(p, 'Home')
  await p.getByRole('button', { name: /Snow Day Readers/ }).click()
  await click(p, 'Open my letter')
  await see(p, '雪'.repeat(32))
  const message = p.getByRole('region', { name: 'Private letter' })
  assert.ok(await message.evaluate(n => n.scrollWidth === n.clientWidth && n.scrollHeight > n.clientHeight))
  await message.press('End')
  await p.waitForFunction(() => document.querySelector('.ticket-message').scrollTop > 0)
  expired = true
  await click(p, 'Check receipt')
  await see(p, 'Session expired. Sign in again.')
  assert.doesNotMatch(await p.locator('body').textContent(), /Maple Leaf|A pocket notebook|雪/)
  await p.context().close()
}

// The guarded hosted bundle must fetch its own reader and send only the signature to Devnet.
async function hostedDevnetReceipt() {
  const signer = await generateKeyPairSigner()
  const { job, witnesses } = buildTree(initial)
  const witness = witnesses[0]
  const tx = await signTransactionMessageWithSigners(memoMessage(signer, encodeRecord(job),
    { blockhash: blockhash('1'.repeat(32)), lastValidBlockHeight: 100n }))
  const signature = getSignatureFromTransaction(tx)
  const room = structuredClone(checking.room)
  room.pins = { handle: job.handle, publisher: signer.address, network: 'devnet', genesis, program }
  room.self.seat = witness.giver
  const letter = { ...checking.letter, can: ['hide', 'check', 'ack'],
    recipient: { ...checking.letter.recipient, seat: witness.receiver } }
  const roster = witnesses.map(row => row.giver)
  for (const index of [0, 9]) {
    const methods = new Set()
    const envelope = data => ({ data, revision: room.revision, activeVersion: 1, serverTime: room.joinBy })
    const p = await session(index, async (url, reply) => {
      if (url.pathname === '/v1/me/rooms') await reply({ data: [room], nextCursor: null })
      else if (url.pathname.endsWith('/me/open')) {
        room.revision++
        await reply(envelope(letter))
      } else if (url.pathname.endsWith('/me/receipt')) {
        await reply({ ...envelope({ ...witness, signature }), roster })
      } else {
        assert.match(url.pathname, /\/rooms\/r_snow(\/status)?$/)
        await reply(envelope(room))
      }
      return true
    }, undefined, false, { devnetPublisher: signer.address, devnetRpc({ id, method, params }) {
      methods.add(method)
      let result
      if (method === 'getGenesisHash') result = genesis
      else {
        assert.deepEqual(method === 'getSignatureStatuses' ? params[0] : [params[0]], [signature])
        if (method === 'getSignatureStatuses') result = { value: [{ confirmationStatus: 'finalized', err: null }] }
        else {
          assert.equal(method, 'getTransaction')
          result = { version: 0, meta: { err: null }, transaction: [getBase64EncodedWireTransaction(tx), 'base64'] }
        }
      }
      return { jsonrpc: '2.0', id, result }
    } })
    await click(p, 'Letters')
    await p.getByRole('button', { name: /Snow Day Readers/ }).click()
    await click(p, 'Open my letter')
    const check = p.getByRole('button', { name: 'Check receipt' })
    await check.press('Enter')
    await see(p, 'Inclusion confirmed for this assignment. This check covers your letter only.')
    await p.getByRole('button', { name: 'Confirm recipient' }).waitFor()
    assert.deepEqual([...methods].sort(), ['getGenesisHash', 'getSignatureStatuses', 'getTransaction'])
    await p.context().close()
  }
}

// This isolated test page controls the trusted reader's timing. Exercise the same controller
// and React ticket as the release, without shipping a fixture or a test switch.
async function verifiedTicket() {
  const { job, witnesses } = buildTree(initial)
  const w = witnesses[0]
  const room = structuredClone(checking.room)
  room.pins.handle = initial.handle
  room.self.seat = w.giver
  const letter = { ...checking.letter, can: ['check', 'hide', 'ack'],
    recipient: { ...checking.letter.recipient, seat: w.receiver } }
  const signature = '1'.repeat(64)
  const memo = { ...room.pins, signature, record: encodeRecord(job), finalized: true, success: true }
  const trust = { pins: room.pins, roster: witnesses.map(row => row.giver) }
  const script = await build({ bundle: true, write: false, jsx: 'automatic', stdin: {
    loader: 'tsx', resolveDir: process.cwd() + '/apps/web/site', contents: `
      import {createRoot} from 'react-dom/client'
      import {createController} from '../controller.ts'
      import {LetterRoom} from './Letters.tsx'
      import {Wordmark} from './Station.tsx'
      const root = createRoot(document.getElementById('app'))
      const controller = createController({
        origin: location.origin, accessToken: () => 'synthetic',
        proof: () => ({ ...${JSON.stringify(trust)}, readMemo: () => window.testMemo }),
        render: view => root.render(view.room && <div className="rail">
          <header className="rail-header"><Wordmark/><span>Synthetic receipt</span></header><main>
          <LetterRoom room={controller} view={view} host={false}/>
        </main></div>),
      })
      controller.enter('${room.id}', 'player')
    `,
  } })
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  const p = await context.newPage()
  p.setDefaultTimeout(10000)
  p.on('pageerror', e => errors.push(e.name))
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  let checks = 0
  await p.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') return route.fulfill({ contentType: 'text/html',
      body: files.get('/index.html').replace('</head>', '<link rel="stylesheet" href="/site.css"></head>') })
    if (path === '/site.js') return route.fulfill({ contentType: 'text/javascript', body: script.outputFiles[0].text })
    if (files.has(path)) return route.fulfill({ body: files.get(path), contentType:
      path.endsWith('.css') ? 'text/css' : path.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2' })
    const open = path.endsWith('/me/open'), read = path.endsWith('/me/receipt')
    if (open) room.revision++
    if (read) checks++
    if (path.endsWith('/' + room.id) && checks === 3) {
      room.revision++
      room.activeVersion++
    }
    return route.fulfill({ json: { data: open ? letter : read ? { ...w, signature } : room,
      revision: room.revision, activeVersion: read ? 1 : room.activeVersion, serverTime: room.joinBy } })
  })
  await p.goto('https://ticket.test/')
  await p.evaluate(() => { window.testMemo = new Promise(() => {}) })
  await click(p, 'Open my letter')
  await click(p, 'Check receipt')
  await see(p, 'Checking your receipt…')
  assert.equal(await p.locator('[data-recipient]').count(), 0)
  await see(p, 'The receipt check timed out. Keep shopping paused and try again.')
  assert.equal(await p.getByRole('button', { name: /Confirm recipient|Reserve gift/ }).count(), 0)
  await p.evaluate(memo => { window.testMemo = Promise.resolve(memo) }, memo)
  await p.getByRole('button', { name: 'Check receipt' }).press('Enter')
  await see(p, 'Inclusion confirmed for this assignment. This check covers your letter only.')
  await p.getByRole('button', { name: 'Confirm recipient' }).waitFor()
  assert.equal(await p.getByRole('button', { name: 'Reserve gift' }).count(), 0)
  await evidence(p, 'receipt-included')
  await click(p, 'Check receipt')
  await see(p, 'This receipt belongs to an earlier draw. Stop shopping and check your current letter.')
  assert.equal(await p.locator('[data-recipient]').count(), 0)
  await p.context().close()
}

async function legacyClosure() {
  const room = { ...checking.room, phase: 'closed', can: ['report'] }
  const p = await session(9, async (url, reply, req) => {
    assert.equal(req.method(), 'GET')
    if (url.pathname === '/v1/me/rooms') await reply({ data: [room], nextCursor: null })
    else {
      assert.equal(url.pathname, '/v1/rooms/' + room.id)
      await reply({ data: room, activeVersion: room.activeVersion, revision: room.revision, serverTime: room.joinBy })
    }
    return true
  }, undefined, false)
  await see(p, 'Guest · Closed')
  await click(p, 'Letters')
  await see(p, 'Closed')
  await p.getByRole('button', { name: /Snow Day Readers/ }).press('Enter')
  await see(p, 'Exchange closed')
  assert.doesNotMatch(await p.locator('main').textContent(), /complete|early|Merry Christmas|Open my letter/i)
  assert.equal(await p.locator('.christmas-morning').count(), 0)
  await p.context().close()
}

async function parcelJourney(players, issued) {
  const [host, ...guests] = players
  const button = (p, name) => p.getByRole('button', { name, exact: true })
  const count = type => issued.filter(t => t === type).length
  async function visit(p) {
    await click(p, 'Home')
    await p.getByText('Winter gift club', { exact: true }).click()
    await button(p, 'Open my letter').waitFor()
  }
  async function receive(p, last = false) {
    await button(p, 'Confirm delivery').press('Enter')
    await p.getByRole('dialog', { name: 'Has your gift arrived?' }).waitFor()
    assert.equal(await p.locator('[data-recipient]').count(), 0)
    await p.keyboard.press('Escape')
    assert.equal(await p.locator(':focus').innerText(), 'Confirm delivery')
    const before = count('received')
    await click(p, 'Confirm delivery')
    await button(p, 'Yes, it’s here').press('Enter')
    await see(p, last ? 'Exchange complete' : 'Delivery confirmed')
    assert.equal(count('received'), before + 1)
    assert.equal(await button(p, 'Confirm delivery').count(), 0)
    assert.equal(await p.locator('.christmas-morning').count(), last ? 1 : 0)
  }

  await click(host, 'Check delivery')
  await see(host, 'No delivery to confirm yet.')
  await click(host, 'Open my letter')
  await see(host, 'Your gift to send')
  await button(host, 'Reserve gift').waitFor()
  const receiver = guests[['Asha', 'Dev', 'Ira'].indexOf(await host.locator('[data-recipient]').innerText())]
  assert.ok(receiver)
  const opens = count('open')
  assert.equal(count('reserve'), 0)
  await evidence(host, 'before-reserving')
  loseReply.add(host)
  await button(host, 'Reserve gift').press('Enter')
  await see(host, 'We couldn’t confirm your reservation. Reopen the letter to check before spending.')
  assert.equal(count('reserve'), 1)
  assert.equal(count('open'), opens)
  assert.equal(await host.locator('[data-recipient]').count(), 0)
  assert.doesNotMatch(await host.locator('main').innerText(), /You can order|Mark bought|Mark sent|Cocoa/)
  await evidence(host, 'reservation-uncertain')
  await click(host, 'Open my letter')
  await see(host, 'Reserved. You can order this gift now.')
  assert.equal(count('reserve'), 1)
  assert.equal(await button(host, 'Mark sent').count(), 0)
  assert.equal(await button(host, 'Reserve gift').count(), 0)
  await evidence(host, 'reservation')
  const gate = pauseRead(host)
  await button(host, 'Mark bought').press('Enter')
  await gate.arrived.promise
  await see(host, 'Updating your gift…')
  assert.equal(await button(host, 'Mark bought').count(), 0)
  assert.equal(await button(host, 'Mark sent').count(), 0)
  gate.resume.resolve()
  await see(host, 'Gift bought')
  assert.equal(count('bought'), 1)
  assert.equal(await host.locator(':focus').innerText(), 'Mark sent')
  await click(host, 'Mark sent')
  await see(host, 'Gift sent')
  assert.equal(await button(host, 'Mark sent').count(), 0)
  assert.equal(count('sent'), 1)
  await evidence(host, 'parcel-sent')
  await click(host, 'Hide letter')
  assert.equal(await host.getByText('Gift sent', { exact: true }).count(), 0)

  // One participant receives a gift before opening or reserving their outgoing one.
  await visit(receiver)
  await button(receiver, 'Confirm delivery').waitFor()
  assert.equal(await button(receiver, 'Close exchange').count(), 0)
  assert.equal(await receiver.locator('[data-recipient]').count(), 0)
  await evidence(receiver, 'incoming')
  await receive(receiver)
  assert.equal(count('reserve'), 1)
  await evidence(receiver, 'delivery-confirmed')
  for (const p of guests) {
    await visit(p)
    await click(p, 'Open my letter')
    await click(p, 'Confirm recipient')
    await click(p, 'Reserve gift')
    await see(p, 'Reserved. You can order this gift now.')
    assert.equal(await button(p, 'Mark sent').count(), 0)
    await click(p, 'Mark bought')
    await click(p, 'Mark sent')
    await see(p, 'Gift sent')
    await click(p, 'Hide letter')
  }
  for (const p of guests) {
    await visit(p)
    if (p !== receiver) await receive(p)
    else assert.equal(await button(p, 'Confirm delivery').count(), 0)
  }
  assert.deepEqual(['reserve','bought','sent','received'].map(count), [4,4,4,3])
  await visit(host)
  assert.equal(await button(host, 'Confirm delivery').count(), 0)
  await click(host, 'Check delivery')
  await button(host, 'Confirm delivery').waitFor()
  await receive(host, true)
  assert.equal(await host.locator(':focus').innerText(), 'Exchange complete')
  assert.doesNotMatch(await host.locator('main').textContent(), /Cocoa|Tea|Asha|Dev|Ira|incomingRef|assignmentId/)
  assert.equal(await host.getByRole('button', { name: /Open my letter|Check delivery|Close exchange|Leave room/ }).count(), 0)
  await evidence(host, 'christmas-morning')
  await click(host, 'Back to departures')
  await see(host, 'Host · Complete')
  await click(host, 'Letters')
  await see(host, 'Complete')
  await host.getByText('Winter gift club', { exact: true }).click()
  await see(host, 'Exchange complete')
  await button(host, 'Report an issue').waitFor()
  assert.equal(count('received'), 4)
}

async function recoveryJourney() {
  const room = { ...checking.room, phase: 'pending', activeVersion: null, can: ['leave','report'] }
  const writes = []
  const p = await session(9, async (url, reply, req) => {
    if (url.pathname === '/v1/me/rooms') await reply({ data: [room], nextCursor: null })
    else if (url.pathname.endsWith('/me/leave')) {
      writes.push(req.postDataJSON())
      await reply({})
    } else {
      assert.equal(req.method(), 'GET')
      assert.match(url.pathname, /\/rooms\/r_snow(\/status)?$/)
      await reply({ data: room, activeVersion: room.activeVersion, revision: room.revision, serverTime: room.joinBy })
    }
    return true
  }, undefined, false)
  await p.getByText(room.title, { exact: true }).click()
  await see(p, 'Waiting for the draw')
  await see(p, 'Please wait before buying or sending a gift.')
  assert.equal(await p.locator('.gift-ticket').count(), 0)
  Object.assign(room, { phase: 'repairing', revision: room.revision + 1, activeVersion: 1 })
  await click(p, 'Refresh')
  await see(p, 'Checking the draw')
  await p.locator('.rail-signal').evaluate(async node => {
    const art = new Image()
    art.src = getComputedStyle(node).backgroundImage.slice(5, -2)
    await art.decode()
  })
  await evidence(p, 'repairing')
  assert.equal(await p.getByRole('button', { name: /Open my letter|Mark sent|Reserve gift/ }).count(), 0)
  await click(p, 'Leave room')
  await p.getByLabel('Yes, I have').check()
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.getByRole('dialog').waitFor({ state: 'detached' })
  await click(p, 'Leave room')
  assert.equal(await p.getByRole('dialog').locator(':checked').count(), 0)
  await p.getByLabel('No, I haven’t').check()
  await click(p, 'Confirm withdrawal')
  await see(p, 'We couldn’t confirm your withdrawal')
  assert.deepEqual(writes, [{ confirm: true, untrackedPurchase: false }])
  assert.doesNotMatch(await p.locator('main').innerText(), /You left the room|Snow Day Readers|Open my letter|Maple Leaf/)
  await evidence(p, 'withdrawal-uncertain')
  await click(p, 'Back to departures')
  await see(p, 'Guest · Draw under review')
  await p.context().close()
}

async function stationLayout(p) {
  const original = p.viewportSize()
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 860 })
    await p.evaluate(() => document.fonts.ready)
    assert.ok(await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').length === 3))
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${width}`)
    assert.ok(await p.getByRole('navigation').getByRole('button').evaluateAll(
      buttons => buttons.every(b => b.getBoundingClientRect().height >= 48)))
    if (width === 390 || width === 1440) {
      const result = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      assert.deepEqual(result.violations.map(v => [v.id, v.nodes.map(n => n.target)]), [])
      await p.screenshot({ path: `test-results/station/${width}.png`, fullPage: true })
    }
  }
  await p.evaluate(() => { document.documentElement.style.zoom = '200%' })
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.evaluate(() => { document.documentElement.style.zoom = '' })
  await p.setViewportSize(original)
}
try {
  await testRecoveryPages(browser, local, files, settings)
  await testReceipts(session)
  await testRaceProfile(session)
  await stationDetails(session)
  await legacyClosure()
  await recoveryJourney()
  await receiptJourney()
  await hostedDevnetReceipt()
  await verifiedTicket()
  await testLiveries(session)
  await accountJourney()
  await passPrivacy()
  await stationJourney()
  let failRefresh = false
  const reports = []
  const host = await session(0, async (url, reply, req) => {
    if (url.pathname.endsWith('/reports')) {
      reports.push(req.postDataJSON())
      if (reports.length === 2) failRefresh = true
    } else if (failRefresh && /\/rooms\/[\w-]+$/.test(url.pathname)) {
      failRefresh = false
      await reply({})
      return true
    }
  }, story, customizePass)
  const writes = []
  host.on('request', req => {
    if (req.url().startsWith(api)) writes.push(req.postData() ?? '')
  })
  const removals = []
  const spare = await session(8, async (url, reply, req) => {
    if (req.method() !== 'DELETE') return
    assert.equal(url.pathname, '/v1/me')
    removals.push(req.postDataJSON())
    await reply({ disabled: true, cleanupPending: true }, 202)
    return true
  }, async p => {
    await p.goto(site)
    await see(p, 'A little more sky')
    assert.equal(await p.getByRole('button', { name: 'Next scene' }).isVisible(), false)
    await p.touchscreen.tap(305, 400)
    await see(p, 'Where do the stars go?')
    await p.touchscreen.tap(45, 400)
    await see(p, 'A little more sky')
    const cdp = await p.context().newCDPSession(p)
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 400 }] : [] })
    await touch('touchStart', 290)
    await p.locator('.story.still').waitFor()
    await touch('touchMove', 90)
    await touch('touchEnd')
    await see(p, 'Where do the stars go?')
    await click(p, 'Pause story')
    await touch('touchStart', 290)
    await touch('touchCancel')
    await see(p, 'Where do the stars go?')
    await cdp.detach()
    for (let i = 0; i < 3; i++) await p.touchscreen.tap(305, 400)
    await see(p, 'What’s your wish this Christmas?')
    await p.getByLabel('My Christmas wish').tap()
    await p.getByLabel('My Christmas wish').fill('a wish')
    return 'Sign up or sign in'
  }, async p => {
    await p.getByRole('radio', { name: 'Fox in a scarf' }).tap()
    await p.getByLabel('Passenger name').fill(passenger)
    await p.getByRole('button', { name: 'Save pass' }).tap()
    await p.getByRole('dialog').waitFor({ state: 'hidden' })
  })
  await touchClock(spare)
  await click(spare, 'Create')
  const gift = spare.getByRole('combobox', { name: 'Gift type' })
  await gift.tap()
  await spare.getByRole('option', { name: 'Flexible' }).tap()
  assert.equal(await gift.textContent(), 'Flexible')
  assert.equal(await gift.evaluate(el => new FormData(el.form).get('mode')), 'either')
  await gift.tap()
  await spare.evaluate(() => window.dispatchEvent(new Event('blur')))
  await spare.getByRole('listbox').waitFor({ state: 'hidden' })
  await click(spare, 'Profile')
  await click(spare, 'Discard draft')
  await spare.getByText('Privacy and room safety').press('Enter')
  await evidence(spare, 'profile')
  await click(spare, 'Delete account')
  const deletion = spare.getByRole('dialog', { name: 'Delete this account?' })
  await deletion.getByText('Signed in as o•••@example.test').waitFor()
  assert.equal(await deletion.locator('.porter, .snow').count(), 0)
  assert.equal(await deletion.getByRole('button', { name: 'Cancel' }).getAttribute('data-action'), 'secondary')
  assert.equal(await deletion.getByRole('button', { name: 'Confirm deletion' }).getAttribute('data-action'), 'negative')
  await spare.getByRole('button', { name: 'Cancel' }).focus()
  await spare.keyboard.press('Enter')
  assert.equal(await spare.locator(':focus').innerText(), 'Delete account')
  for (const event of ['blur', 'visibilitychange']) {
    await click(spare, 'Delete account')
    await spare.getByLabel('Yes, I have').check()
    await spare.getByRole('checkbox').check()
    await spare.evaluate(type => {
      if (type === 'blur') window.dispatchEvent(new Event(type))
      else {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event(type))
        delete document.hidden
      }
    }, event)
    await deletion.waitFor({ state: 'hidden' })
  }
  await click(spare, 'Delete account')
  assert.equal(await deletion.locator(':checked').count(), 0)
  await spare.getByRole('checkbox').check()
  await click(spare, 'Confirm deletion')
  assert.equal(await deletion.getByRole('radio').first().evaluate(el => el.matches(':invalid')), true)
  assert.deepEqual(removals, [])
  await spare.getByLabel('Yes, I have').check()
  await evidence(spare, 'account-deletion')
  await click(spare, 'Confirm deletion')
  await see(spare, 'Account disabled. Cleanup pending.')
  assert.deepEqual(removals, [{ confirm: true, untrackedPurchase: true }])
  assert.equal(await spare.getByRole('navigation').count(), 0)
  await evidence(spare, 'account-disabled')
  assert.equal(await spare.getByText(passenger).count(), 0)
  await click(host, 'Letters')
  await see(host, 'No private letters yet.')
  await evidence(host, 'letters-empty')
  await click(host, 'Create')
  const players = [host]
  await click(host, 'Review terms')
  await click(host, 'Create room')
  await see(host, '1 player')
  for (const [i, name] of ['Asha', 'Dev', 'Ira'].entries()) {
    const guest = i === 0 ? await inviteFirst(host) : await session(i + 1)
    players.push(guest)
    if (i) {
      await host.getByLabel('Verified email').fill(name.toLowerCase() + '@example.test')
      await click(host, 'Create invitation')
      await click(host, 'Copy invitation')
      const link = await host.evaluate(() => window.link)
      await preview(guest, link)
      if (i === 1) {
        await click(guest, 'Decline invitation')
        await see(guest, 'No exchanges yet')
        assert.equal(await guest.getByText('Winter gift club').count(), 0)
        await preview(guest, link)
      }
      assert.equal(await guest.getByLabel('Display name').inputValue(), '')
    }
    assert.equal(await guest.getByText(passenger).count(), 0)
    if (!i) loseReply.add(guest)
    await join(guest, name)
    if (!i) await click(guest, 'Retry')
    await see(guest, 'Waiting for the host')
    assert.ok(await guest.evaluate(() => !location.hash && !sessionStorage.length && !localStorage.length))
    await click(host, 'Refresh')
    await see(host, i + 2 + ' players')
  }
  const issued = []
  for (const p of players) p.on('request', req => {
    if (req.url().startsWith(api) && ['PUT','POST'].includes(req.method())) issued.push(new URL(req.url()).pathname.split('/').pop())
  })
  await evidence(host, 'carriage')
  await host.getByRole('button', { name: 'Lock guest list' }).press('Enter')
  await host.getByRole('dialog', { name: 'Lock the guest list?' }).waitFor()
  await host.keyboard.press('Escape')
  assert.equal(await host.locator(':focus').innerText(), 'Lock guest list')
  assert.deepEqual(issued, [])
  await click(host, 'Lock guest list')
  await click(host, 'Close admissions')
  await see(host, '0 of 4 ready')
  assert.equal(await host.getByRole('progressbar', { name: 'Players ready' }).getAttribute('value'), '0')
  assert.ok(await host.getByRole('button', { name: 'Draw names' }).isDisabled())
  assert.equal(await host.getByLabel('Gift wish').count(), 0)
  await host.getByText(/First check-in/).waitFor()
  await see(host, '120 min left')
  lateCheckIn.add(host)
  await click(host, 'Write my wishes')
  await see(host, 'Your wish list')
  await see(host, 'Check-in has passed. Everyone keeps their seat and can still confirm.')
  await checkWritingField(host.getByLabel('Gift wish'))
  await host.getByLabel('Gift wish').fill('An unfinished page')
  await click(host, 'Home')
  await click(host, 'Keep editing')
  assert.equal(await host.getByLabel('Gift wish').inputValue(), 'An unfinished page')
  await click(host, 'Back to host view')
  await click(host, 'Discard draft')
  await click(host, 'Write my wishes')
  assert.equal(await host.getByLabel('Gift wish').inputValue(), '')
  await host.getByLabel('Gift wish').fill('private@example.test')
  await click(host, 'Save wishes')
  await see(host, 'Leave out links, contact details and angle brackets.')
  assert.equal(await host.locator(':focus').getAttribute('name'), 'wish')
  assert.deepEqual(issued, ['freeze'])
  const author = players[1]
  for (const [i, p] of players.entries()) {
    if (p !== host && p !== author) await click(p, 'Refresh')
    await p.getByLabel('Gift wish').fill('Tea')
    await p.getByLabel('Second idea').fill('Cocoa')
    if (p === host) {
      await p.getByText('Private exclusions', { exact: true }).press('Enter')
      assert.equal(await p.getByRole('checkbox').count(), 3)
      for (const peer of ['Asha', 'Dev', 'Ira']) await p.getByLabel(peer, { exact: true }).check()
      await evidence(p, 'wish-list')
    }
    await click(p, 'Save wishes')
    await see(p, 'Wishes saved')
    assert.equal(issued.filter(type => type === 'ready').length, i)
    assert.equal(await p.getByLabel('Gift wish').count(), 0)
    assert.equal(await p.locator('[role=status], [role=alert], [aria-live]').filter({ hasText: /Tea|Cocoa|Asha|Dev|Ira/ }).count(), 0)
    if (p === host) {
      await evidence(p, 'saved')
      await p.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await p.getByText('Wishes saved').waitFor({ state: 'detached' })
      assert.equal(await p.getByText('Cocoa').count(), 0)
      await p.evaluate(() => {
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await see(p, 'Your wish list')
      assert.equal(await p.getByLabel('Second idea').inputValue(), 'Cocoa')
      assert.equal(await p.getByRole('button', { name: 'Confirm I’m ready' }).count(), 0)
      await click(p, 'Save wishes')
      await see(p, 'Wishes saved')
      await click(author, 'Refresh')
      await author.getByLabel('Gift wish').fill('Keep this draft')
    }
    await p.getByRole('button', { name: 'Confirm I’m ready' }).press('Enter')
    await see(p, 'You’re ready')
    assert.equal(await p.getByText('Cocoa', { exact: true }).count(), 0)
    if (p === host) {
      await see(host, '1 of 4 ready')
      // A different player confirmed while this tab was writing.
      await click(author, 'Save wishes')
      await author.getByRole('alert').filter({ hasText: /room changed/ }).waitFor()
      assert.equal(await author.getByLabel('Gift wish').inputValue(), 'Keep this draft')
      assert.equal(issued.filter(type => type === 'card').length, 2)
      await evidence(host, 'waiting')
    }
  }
  await click(host, 'Refresh')
  await see(host, '4 of 4 ready')
  assert.equal(await host.getByRole('progressbar', { name: 'Players ready' }).getAttribute('value'), '4')
  await click(host, 'Draw names')
  await click(host, 'Confirm draw')
  await see(host, 'A draw isn’t possible yet.')
  assert.doesNotMatch(await host.getByRole('alert').innerText(), /Asha|Dev|Ira|Cocoa/)
  assert.equal(issued.filter(type => type === 'draw').length, 1)
  await click(host, 'Edit wishes')
  await host.getByText('Private exclusions', { exact: true }).press('Enter')
  assert.equal(await host.locator('input:checked').count(), 3)
  for (const peer of ['Asha', 'Dev', 'Ira']) await host.getByLabel(peer, { exact: true }).uncheck()
  await click(host, 'Save wishes')
  await see(host, '3 of 4 ready')
  await click(host, 'Confirm I’m ready')
  await click(host, 'Draw names')
  await evidence(host, 'draw')
  loseReply.add(host)
  await click(host, 'Confirm draw')
  await see(host, 'Check the room before trying again.')
  await click(host, 'Refresh room')
  await host.getByRole('button', { name: 'Open my letter' }).waitFor()
  assert.equal(issued.filter(type => type === 'draw').length, 2)
  await click(host, 'Letters')
  await see(host, 'Winter gift club')
  assert.doesNotMatch(await host.locator('main').textContent(), /Cocoa|Asha|Dev|Ira/)
  await evidence(host, 'letters')
  await host.getByRole('button', { name: /Winter gift club/ }).press('Enter')
  await privateTicket(host)
  await click(host, 'Open my letter')
  await see(host, 'Cocoa')
  await click(host, `Passenger pass: ${passenger}`)
  assert.equal(await host.getByText('Cocoa').count(), 0)
  await click(host, 'Cancel')
  await click(host, 'Open my letter')
  await see(host, 'Cocoa')
  await click(host, 'Report an issue')
  await choose(host, 'Report about', 'My letter')
  await choose(host, 'Reason', 'Privacy concern')
  await click(host, 'Send report')
  await host.getByText(/Report received/).waitFor()
  assert.equal(await host.getByText('Cocoa').count(), 0)
  assert.equal(reports.length, 1)
  assert.equal(reports[0].reason, 'privacy-concern')
  assert.deepEqual(Object.keys(reports[0]).sort(), ['contentRef', 'reason'])
  await click(host, 'Refresh')
  await click(host, 'Report an issue')
  await host.getByRole('combobox', { name: 'Report about' }).press('Enter')
  assert.deepEqual(await host.getByRole('option').allTextContents(), ['Room'])
  await host.keyboard.press('Escape')
  await host.getByRole('dialog').waitFor()
  await host.keyboard.press('Escape')
  assert.equal(await host.locator(':focus').innerText(), 'Report an issue')
  await click(host, 'Report an issue')
  await choose(host, 'Reason', 'Unwanted invitation')
  await evidence(host, 'report')
  await click(host, 'Send report')
  await see(host, 'Your report went through. Only the room failed to refresh.')
  const receipt = await host.locator('[data-case]').innerText()
  assert.match(receipt, /^[\w-]+$/)
  await click(host, 'Refresh room')
  await host.getByRole('button', { name: 'Open my letter' }).waitFor()
  assert.equal(await host.locator('[data-case]').innerText(), receipt)
  assert.equal(reports.length, 2)
  assert.notEqual(reports[0].contentRef, reports[1].contentRef)
  assert.equal(reports[1].reason, 'unwanted-invite')
  await click(host, 'Home')
  assert.equal(await host.locator('[data-case]').count(), 0)
  await see(host, 'Winter gift club')
  assert.doesNotMatch(await host.locator('main').innerText(), /Cocoa|Asha|Dev|Ira|players|recipient/)
  await stationLayout(host)
  await host.getByText('Winter gift club', { exact: true }).click()
  await host.getByRole('button', { name: 'Open my letter' }).waitFor()
  assert.equal(await host.getByText('Cocoa').count(), 0)
  await parcelJourney(players, issued)
  await click(host, 'Create')
  await host.getByLabel('Organise without taking part').check()
  await choose(host, 'Gift type', 'Handmade')
  await host.getByLabel('Room name').fill('Craft night')
  await click(host, 'Review terms')
  await see(host, 'Organiser only')
  await click(host, 'Create room')
  await see(host, '0 players')
  assert.equal(await host.getByRole('button', { name: 'Write my wishes' }).count(), 0)
  assert.ok(await host.getByRole('button', { name: 'Lock guest list' }).isDisabled())
  await host.getByLabel('Verified email').fill('ira@example.test')
  await click(host, 'Create invitation')
  await host.getByRole('button', { name: /Revoke invitation/ }).click()
  await host.keyboard.press('Escape')
  await host.getByRole('button', { name: /Revoke invitation/ }).press('Enter')
  await click(host, 'Confirm revocation')
  await host.getByRole('button', { name: /Revoke invitation/ }).waitFor({ state: 'hidden' })
  await click(host, 'Sign out')
  await see(host, 'Sign in')
  assert.equal(await host.getByText(passenger).count(), 0)
  assert.ok(writes.every(body => !body.includes(passenger)))
  await click(players[1], 'Profile')
  await click(players[1], 'Make a passenger pass')
  await players[1].getByLabel('Passenger name').fill('Fresh snow')
  await click(players[1], 'Save pass')
  await players[1].getByRole('button', { name: 'Passenger pass: Fresh snow' }).waitFor()
  await players[1].reload()
  await click(players[1], 'Sign in')
  await see(players[1], 'Winter gift club')
  assert.equal(await players[1].getByRole('listitem').count(), 1)
  await players[1].getByRole('button', { name: 'Passenger pass: Fresh snow' }).waitFor()
  await click(host, 'Sign in')
  await host.getByRole('button', { name: 'Passenger pass: ' + passenger }).waitFor()
  await click(host, 'Discover')
  await click(host, 'Open postcard club')
  await click(host, 'List a postcard room')
  await see(host, 'The Midnight Readers')
  await evidence(host, 'hosted-postcards')
  await click(host, 'Private exchange themes')
  await see(host, 'Winter collection')
  assert.deepEqual(errors, [])
  console.log('Offline managed login and four signed room sessions passed')
} finally {
  await browser.close()
  server.close()
}
