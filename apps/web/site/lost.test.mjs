import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { evidence } from './evidence.mjs'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const text = (page, name) => page.getByText(name, { exact: true }).waitFor()
const unknown = '/cold-pass/private-path?code=private-query#token=private-fragment'

async function routes(local) {
  const html = { headers: { accept: 'text/html' } }
  for (const path of ['/callback?state=X', '/rooms/example', '/settings.json', '/session/1',
    '/v1/me/rooms', '/api/unknown', '/assets/missing.js', '/missing.svg', '/play/0/rooms/x/secret']) {
    const response = await fetch(local + path, html)
    assert.equal(response.status, 404, path)
    assert.equal(await response.text(), '', path)
  }
  for (const options of [{}, { ...html, method: 'POST' }]) {
    const response = await fetch(local + unknown, options)
    assert.equal(response.status, 404)
    assert.equal(await response.text(), '')
  }
  const response = await fetch(local + unknown, html)
  assert.equal(response.status, 404)
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  const document = await response.text()
  assert.match(document, /Page not found/)
  assert.doesNotMatch(document, /private-path|private-query|private-fragment|site\.js|session\//)
  assert.equal(document, await readFile('dist/release/site/404.html', 'utf8'))
  const missing = await fetch(local + '/old-timetable.html', html)
  assert.equal(missing.status, 404)
  assert.equal(await missing.text(), document)
}

async function play(page, local) {
  const requests = []
  page.on('request', req => {
    if (!req.isNavigationRequest()) requests.push([req.url(), req.headers().referer])
  })
  const response = await page.goto(local + unknown)
  assert.equal(response.status(), 404)
  await text(page, 'Page not found')
  const home = page.getByRole('link', { name: 'Back to Home' })
  const start = button(page, 'Race the Alpine Express')
  await start.waitFor()
  assert.equal(await home.getAttribute('href'), '/')
  assert.ok(requests.every(([url, referrer]) => !referrer && url.startsWith(local + '/') &&
    !/session|settings|v1|private-|app\.tsx/.test(url)))
  assert.doesNotMatch(await page.locator('body').innerText(), /private-|token|code=/)
  assert.deepEqual(requests.map(([url]) => new URL(url).pathname).sort(), ['/lost.css', '/lost.js'])
  assert.equal(await page.locator('canvas').count(), 0)
  await page.keyboard.press('Tab')
  assert.ok(await home.evaluate(node => node.matches(':focus')))
  await page.keyboard.press('Tab')
  assert.ok(await start.evaluate(node => node.matches(':focus')))
  await evidence(page, 'lost-luggage')
  const art = await page.locator('.pass').evaluate(svg => {
    const copy = svg.cloneNode(true)
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    return copy.outerHTML
  })
  await writeFile('test-results/alpine/express.svg', art)
  const before = requests.length
  await start.press('Enter')
  await button(page, 'Next rider').waitFor()
  assert.ok(requests.slice(before).every(([, referrer]) => !referrer))
  assert.deepEqual(requests.slice(before).map(([url]) => url).sort(), [local + '/alpine.js', local + '/models.js'])
  const ready = requests.length
  await page.context().setOffline(true)
  await button(page, 'Next rider').press('Enter')
  await text(page, 'Workshop elf')
  await button(page, 'Previous rider').press('Enter')
  await evidence(page, 'express-platform')
  await button(page, 'Rotate rider').press('Enter')
  await text(page, 'Santa')
  const hd = button(page, 'HD scenery')
  assert.equal(await hd.getAttribute('aria-pressed'), 'false')
  await hd.click()
  assert.equal(await hd.getAttribute('aria-pressed'), 'true')
  await hd.click()
  await button(page, 'Start race').press('Enter')
  const camera = page.locator('[data-do=panorama]')
  await page.keyboard.press('c')
  assert.equal(await camera.getAttribute('aria-pressed'), 'true')
  await camera.click()
  assert.equal(await camera.getAttribute('aria-pressed'), 'false')
  assert.match(await page.locator('.gap').innerText(), /ahead|behind|Level/)
  assert.ok(await page.locator('dialog.alpine').evaluate(el => el.matches(':focus')))
  await page.keyboard.down('ArrowLeft')
  await page.keyboard.press('Space')
  await page.keyboard.up('ArrowLeft')
  assert.equal(await camera.getAttribute('aria-pressed'), 'false')
  await camera.press('Space')
  assert.equal(await camera.getAttribute('aria-pressed'), 'true')
  assert.ok(await camera.evaluate(el => el.matches(':focus')))
  await page.keyboard.press('Escape')
  await text(page, 'Game paused')
  assert.equal(await button(page, 'Restart').getAttribute('data-action'), 'secondary')
  const paused = await page.locator('.paper').innerText()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('.paper').innerText(), paused)
  await button(page, 'Resume').press('Enter')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await text(page, 'Game paused')
  // Reproduce the stale first RAF from #188. Capture the queued input and
  // check that the animation clock cannot start before the restart.
  await page.evaluate(() => {
    const original = window.requestAnimationFrame
    let pending
    window.requestAnimationFrame = callback => { pending = callback; return 42 }
    const now = performance.now()
    document.querySelector('[data-do=start]').click()
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    pending(now-8)
    window.requestAnimationFrame = original
  })
  assert.equal(await page.locator('.metres').innerText(), '0 m')
  await page.keyboard.press('Escape')
  await button(page, 'Restart').click()
  await button(page, 'Mute').click()
  await button(page, 'Sound on').press('Space')
  await button(page, 'Mute').waitFor()
  assert.equal(await page.locator('.drive [data-action]').count(), 0)
  await button(page, 'Pause').click()
  await button(page, 'Exit').press('Enter')
  assert.ok(await start.evaluate(node => node.matches(':focus')))
  await page.context().setOffline(false)
  assert.deepEqual(requests.slice(ready), [])
  await page.emulateMedia({ forcedColors: 'active' })
  await start.click()
  await button(page, 'Start turn-based race').click()
  await button(page, 'Exit').click()
  await page.emulateMedia({ forcedColors: 'none' })
  assert.ok(await page.evaluate(() => !sessionStorage.length && !localStorage.length))
}

async function hosted(page, files, settings) {
  const origin = 'https://lost.test'
  for (const name of ['404.html', 'lost.css', 'lost.js', 'alpine.js', 'models.js'])
    files.set('/' + name, await readFile('dist/release/site/' + name, 'utf8'))
  assert.doesNotMatch(files.get('/site.css'), /@import\b/)
  for (const file of ['/index.html', '/404.html']) {
    const html = files.get(file)
    const content = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)
    assert.ok(content && content.index < html.indexOf('<script'), file)
    const directives = content[1].split(';').map(s => s.trim())
    for (const policy of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"])
      assert.ok(directives.includes(policy), `${file} requires ${policy}`)
  }
  const calls = []
  let holdSheet
  let failure = 'settings'
  let blockSheet = true
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    assert.equal(url.origin, origin)
    const path = url.pathname
    if (path === '/settings.json') {
      calls.push(failure)
      if (failure === 'offline') return route.abort('internetdisconnected')
      if (failure === 'extra') return route.fulfill({ json: { ...settings, unexpected: 'private-marker' } })
      if (failure === 'type') return route.fulfill({ json: { ...settings, clientId: [settings.clientId] } })
      if (failure === 'path') return route.fulfill({ json: { ...settings, apiOrigin: settings.apiOrigin + '/api' } })
      if (failure === 'region') return route.fulfill({ json: { ...settings, userPoolId: 'ap-south-2_example' } })
      return route.fulfill({ json: failure === 'settings' ? { apiOrigin: 'invalid-private-setting' } : settings })
    }
    if (path === '/site.css' && holdSheet) await holdSheet
    if (blockSheet && failure === 'offline' && path === '/site.css') return route.abort('internetdisconnected')
    if (path === '/cold-pass/private-path') return route.fulfill({
      status: 404, body: files.get('/404.html'), contentType: 'text/html',
    })
    if (['/', '/callback', '/rooms/test'].includes(path))
      return route.fulfill({ body: files.get('/index.html'), contentType: 'text/html' })
    assert.ok(files.has(path), path)
    return route.fulfill({ body: files.get(path), contentType: path.endsWith('.js') ? 'text/javascript' :
      path.endsWith('.css') ? 'text/css' : path.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2' })
  })
  assert.equal((await page.goto(origin + unknown)).status(), 404)
  await button(page, 'Race the Alpine Express').tap()
  const original = page.viewportSize()
  await page.setViewportSize({ width: 844, height: 500 })
  const contrast = await new AxeBuilder({ page }).include('.boarding').withRules(['color-contrast']).analyze()
  assert.deepEqual(contrast.violations, [])
  await page.setViewportSize(original)
  await button(page, 'Start turn-based race').tap()
  await button(page, 'Right').tap()
  await text(page, 'Stop 2 of 6')
  await button(page, 'Pause').tap()
  await text(page, 'Game paused')
  await button(page, 'Resume').tap()
  await button(page, 'Left').tap()
  assert.ok(await page.evaluate(() => !document.getAnimations().length))
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  await button(page, 'Pause').tap()
  await button(page, 'Restart').tap()
  for (let i = 0; i < 6; i++) {
    const prompt = await page.locator('.paper').innerText()
    await button(page, prompt.includes('blocks the right') ? 'Left' : 'Right').tap()
  }
  await text(page, 'First to the station!')
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
  for (const name of ['New run', 'Change rider'])
    assert.equal(await button(page, name).getAttribute('data-action'), 'secondary')
  await evidence(page, 'express-ticket')
  await button(page, 'Retry').tap()
  for (let i = 0; i < 4 && await page.locator('.paper:not(.ticket)').count(); i++) {
    const prompt = await page.locator('.paper').innerText()
    await button(page, prompt.includes('blocks the right') ? 'Right' : prompt.includes('blocks the left') ? 'Left' : 'Centre').tap()
  }
  await text(page, 'Out of hearts')
  await button(page, 'Exit').tap()
  assert.deepEqual(calls, [])
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
  await page.getByRole('link', { name: 'Back to Home' }).tap()
  await text(page, 'Station settings unavailable')
  assert.doesNotMatch(await page.locator('body').innerText(), /private-|Race the Alpine Express/i)
  await evidence(page, 'station-settings')
  failure = 'offline'
  await page.goto(origin + '/rooms/test#token=private-fragment')
  await text(page, 'Check your connection')
  assert.equal(page.url(), origin + '/')
  assert.equal(await page.locator('[data-alpine-launch], dialog.alpine').count(), 0)
  failure = 'ok'
  await button(page, 'Try again').tap()
  await text(page, 'A little more sky')
  assert.deepEqual(calls, ['settings', 'offline', 'offline', 'offline', 'ok'])
  const connections = page.locator('meta[http-equiv="Content-Security-Policy"][content^="connect-src"]')
  assert.equal(await connections.getAttribute('content'),
    `connect-src 'self' ${settings.apiOrigin} ${settings.hostedOrigin} https://cognito-idp.ap-south-1.amazonaws.com`)
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.story')).display === 'grid')
  blockSheet = false
  for (failure of ['extra', 'type', 'path', 'region']) {
    await page.goto(origin)
    await text(page, 'Station settings unavailable')
    assert.doesNotMatch(await page.locator('body').innerText(), /private-marker/)
    assert.equal(await button(page, 'Sign in').count(), 0)
    assert.equal(await connections.count(), 0)
  }
  failure = 'offline'
  await page.goto(origin + '/rooms/test#token=private-fragment')
  await text(page, 'Check your connection')
  await evidence(page, 'station-offline')
  failure = 'ok'
  await page.goto(origin + '/callback?error=access_denied&state=cancel')
  await text(page, 'Sign in again')
  assert.equal(page.url(), origin + '/')
  assert.equal(await page.locator('[data-alpine-launch], dialog.alpine').count(), 0)
  failure = 'settings'
  await page.goto(origin + '/callback?code=private-query&state=private')
  await text(page, 'Station settings unavailable')
  assert.equal(page.url(), origin + '/')
  failure = 'ok'
  await button(page, 'Try again').tap()
  await text(page, 'A little more sky')
  assert.equal(await page.locator('link[rel=stylesheet]').count(), 1)

  // Settings can arrive before CSS on a cold return from managed login.
  const sheet = Promise.withResolvers()
  holdSheet = sheet.promise
  try {
    await page.goto(origin, { waitUntil: 'domcontentloaded' })
    await connections.waitFor({ state: 'attached' })
    const loader = page.locator('.opening .sleigh-spinner > svg:first-child')
    for (const width of [320, 1366]) {
      await page.setViewportSize({ width, height: 740 })
      const box = await loader.boundingBox()
      assert.ok(box && box.width >= 64 && box.width <= 128 && box.height === box.width)
      assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(19, 45, 89)')
      assert.equal(await page.locator('.story, .ticket-office').count(), 0)
    }
  } finally {
    sheet.resolve()
  }
  await text(page, 'A little more sky')
}

// Freeze game time while Playwright resizes and taps. Advance the sensor
// timeout explicitly, independent of how quickly the host renders WebGL.
async function tiltControls(page) {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'))
  await page.evaluate(() => {
    const active = new Set()
    const add = window.addEventListener, remove = window.removeEventListener
    window.addEventListener = function (name, listener, options) {
      if (name === 'deviceorientation') active.add(listener)
      return add.call(this, name, listener, options)
    }
    window.removeEventListener = function (name, listener, options) {
      if (name === 'deviceorientation') active.delete(listener)
      return remove.call(this, name, listener, options)
    }
    window.sensorCount = () => active.size
    window.requests = 0
    window.DeviceOrientationEvent.requestPermission = async () => {
      window.requests++
      return window.answer
    }
    window.answer = 'denied'
    window.lean = gamma => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 7, gamma }))
  })
  const tap = name => button(page, name).tap()
  const listeners = () => page.evaluate(() => sensorCount())
  await tap('Race the Alpine Express')
  assert.equal(await page.evaluate(() => window.requests), 0)
  assert.equal(await button(page, 'Buttons').getAttribute('aria-pressed'), 'true')
  await page.setViewportSize({ width: 568, height: 320 })
  await tap('Next rider')
  const sign = await page.locator('.title').boundingBox()
  const next = await button(page, 'Next rider').boundingBox()
  assert.ok(sign.y + sign.height <= next.y || next.x + next.width <= sign.x)
  assert.ok(await button(page, 'Buttons').evaluate(el => {
    const range = document.createRange()
    range.selectNodeContents(el.lastChild)
    return range.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth
  }))
  await page.setViewportSize({ width: 390, height: 844 })
  await tap('Tilt')
  await text(page, 'Motion access off. Buttons are ready.')
  assert.equal(await listeners(), 0)
  await page.evaluate(() => { window.answer = 'granted' })
  await tap('Tilt')
  assert.equal(await button(page, 'Tilt').getAttribute('aria-pressed'), 'true')
  await tap('Start race')
  assert.equal(await listeners(), 1)
  const centre = button(page, 'Recenter')
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(await centre.evaluate(el => el.scrollWidth <= el.clientWidth && el.offsetHeight <= 68))
  }
  await page.evaluate(() => { lean(5); lean(19) })
  const gauge = () => page.locator('.drive circle').getAttribute('cx')
  await page.clock.fastForward(120)
  assert.ok(+await gauge() > 60)
  await tap('Recenter')
  await page.evaluate(() => { lean(19); lean(18) })
  await page.clock.fastForward(120)
  assert.equal(await gauge(), '42')
  await page.evaluate(() => lean(2))
  await page.clock.fastForward(120)
  assert.ok(+await gauge() < 20)
  await tap('Pause')
  assert.equal(await listeners(), 0)
  await tap('Buttons')
  await tap('Resume')
  await button(page, 'Right').waitFor()
  assert.equal(await listeners(), 0)
  await tap('Pause')
  await page.evaluate(() => { delete window.DeviceOrientationEvent.requestPermission })
  await tap('Tilt')
  await tap('Resume')
  assert.equal(await listeners(), 1)
  // A phone may expose the API but never supply valid data.
  await page.evaluate(() => lean(null))
  await page.clock.fastForward(1900)
  await button(page, 'Left').waitFor()
  assert.equal(await listeners(), 0)
  // A neutral reading is valid. Invalid readings after calibration cannot
  // keep tilt alive indefinitely, even when the last steering target was zero.
  await tap('Pause')
  await tap('Tilt')
  await tap('Resume')
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => lean(5))
    await page.clock.fastForward(1000)
    assert.equal(await gauge(), '42')
  }
  await page.evaluate(() => lean(null))
  await page.clock.fastForward(1000)
  await button(page, 'Right').waitFor()
  assert.equal(await listeners(), 0)
  await tap('Pause')
  await tap('Tilt')
  await tap('Restart')
  assert.equal(await listeners(), 1)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await listeners(), 0)
  await tap('Exit')
  assert.equal(await listeners(), 0)
  await page.clock.resume()
}

export async function testRecoveryPages(browser, local, files, settings) {
  await routes(local)
  for (const touch of [false, true]) {
    const context = await browser.newContext(touch ? { hasTouch: true, reducedMotion: 'reduce',
      viewport: { width: 390, height: 820 } } : {})
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation',
      event => console.error('Blocked by document policy:', event.effectiveDirective)))
    const errors = []
    page.on('pageerror', error => errors.push([error.message,error.stack]))
    page.on('console', message => {
      if (message.type() !== 'error') return
      const { url } = message.location()
      if (url.includes('/cold-pass/') && message.text().includes('404')) return
      if (/\/(settings\.json|site\.css)$/.test(url) && message.text().includes('ERR_INTERNET_DISCONNECTED')) return
      errors.push(message.text())
    })
    if (touch) await hosted(page, files, settings)
    else await play(page, local)
    assert.deepEqual(errors, [])
    await context.close()
  }
  const phone = await browser.newPage({ hasTouch: true, viewport: {width: 390, height: 844} })
  const cdp = await phone.context().newCDPSession(phone)
  await phone.goto(local + unknown)
  await tiltControls(phone)
  await button(phone, 'Race the Alpine Express').tap()
  assert.equal(await button(phone, 'HD scenery').count(), 0)
  await button(phone, 'Start race').tap()
  assert.equal(await phone.locator('[data-do=panorama]').isVisible(), false)
  for (const width of [320, 390]) {
    await phone.setViewportSize({ width, height: 844 })
    assert.ok(await phone.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect()
      document.querySelector('.punch').textContent = '♥♥♥ ✚'
      document.querySelector('.count').textContent = '★ 18 / 18'
      document.querySelector('.metres').textContent = '390 m'
      document.querySelector('[data-do=mute]').textContent = 'Sound on'
      const bells = rect('.chimes'), sound = rect('[data-do=mute]')
      return bells.right <= sound.left || bells.top >= sound.bottom || bells.bottom <= sound.top
    }), 'The full ticket must leave sound controls clear')
  }
  const touches = []
  for (const name of ['Right', 'Jump']) {
    const {x, y, width, height} = await button(phone, name).boundingBox()
    assert.ok(width >= 44 && height >= 44)
    touches.push({ x: x + width/2, y: y + height/2, id: touches.length + 1 })
    await cdp.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints: touches })
  }
  await phone.waitForFunction(() => !document.querySelector('.metres').textContent.startsWith('0 '))
  await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]})
  await button(phone, 'Pause').tap()
  await button(phone, 'Exit').tap()
  // Drive the shipped module from the DOM with a controlled animation clock.
  // Seed 24 leaves the centre open at most gates. Jump each remaining crossing.
  const result = await phone.evaluate(async () => {
    let next
    const request = window.requestAnimationFrame
    window.requestAnimationFrame = callback => { next = callback; return 1 }
    const random = Math.random
    async function launch(seed) {
      Math.random = () => seed / 2 ** 32
      document.querySelector('[data-alpine-launch]').click()
      for (let i = 0; i < 200 && !document.querySelector('[data-do=start]'); i++)
        await new Promise(resolve => setTimeout(resolve, 10))
      Math.random = random
    }
    await launch(24)
    const click = id => document.querySelector('[data-do="' + id + '"]').click()
    click('start')
    click('mute')
    let now = performance.now(), previous = 0
    const cues = new Set()
    const advance = () => next(now += 125)
    for (let i = 0; i < 460 && !document.querySelector('.ticket'); i++) {
      const d = parseInt(document.querySelector('.metres').innerText)
      cues.add(document.querySelector('.cue').textContent)
      if ([49,93,113,153,209,226,273,293,326,346,392].some(n => previous < n && d >= n)) click('jump')
      previous = d
      advance()
    }
    const ticket = document.querySelector('.ticket h2').innerText
    click('watch')
    advance()
    const mode = document.querySelector('dialog').dataset.mode
    click('skip')
    click('start')
    for (let i = 0; i < 8; i++) advance()
    const progress = document.querySelector('.metres').innerText
    click('pause')
    click('exit')
    // Seed 1 has three centre hazards. Drive straight through all of them.
    await launch(1)
    click('start')
    click('mute')
    now = performance.now()
    const hearts = []
    for (let i = 0; i < 480 && !document.querySelector('.ticket'); i++) {
      const tally = document.querySelector('.punch').textContent
      if (hearts.at(-1) !== tally) hearts.push(tally)
      advance()
    }
    const loss = document.querySelector('.ticket h2').innerText
    click('start')
    hearts.push(document.querySelector('.punch').textContent)
    click('pause')
    click('exit')
    window.requestAnimationFrame = request
    return { ticket, mode, progress, cues: [...cues], hearts, loss }
  })
  assert.deepEqual(result.hearts, ['♥♥♥', '♥♥♡', '♥♡♡', '♥♥♥'])
  assert.equal(result.loss, 'Out of hearts')
  assert.ok(result.cues.includes('Log · left'))
  assert.ok(result.cues.includes('Jump now!'))
  assert.equal(result.mode, 'replay')
  assert.equal(result.ticket, 'First to the station!')
  assert.ok(parseInt(result.progress) > 0)

  await phone.evaluate(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await button(phone, 'Race the Alpine Express').tap()
  await button(phone, 'Start turn-based race').tap()
  await text(phone, 'Stop 1 of 6')
  await button(phone, 'Exit').tap()
  await phone.close()

  const retry = await browser.newPage()
  await retry.route('**/models.js', route => route.fulfill({ status: 404, body: '' }), { times: 1 })
  await retry.goto(local + unknown)
  await button(retry, 'Race the Alpine Express').click()
  await button(retry, 'Retry').click()
  await button(retry, 'Start race').waitFor()
  assert.equal(await retry.locator('dialog').count(), 1)
  await button(retry, 'Exit').click()
  await retry.close()

  const noScripts = await browser.newPage({ javaScriptEnabled: false })
  await noScripts.goto(local + unknown)
  assert.equal(await noScripts.getByRole('link', { name: 'Back to Home' }).getAttribute('href'), '/')
  assert.equal(await noScripts.getByRole('button').count(), 0)
  await noScripts.close()
}

export async function testRaceProfile(session) {
  const provider = { account: 9, failGameLoad: true }
  const page = await session(9, undefined, undefined, 'skip', provider)
  const requests = []
  page.on('request', r => requests.push(new URL(r.url()).pathname))
  await button(page, 'Profile').click()
  const launcher = button(page, 'Play Alpine Express')
  await launcher.waitFor()
  const url = page.url()
  assert.equal(await page.locator('canvas').count(), 0)
  assert.ok(!requests.some(path => path.startsWith('/lost.')))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // The script fails first, then the sheet. Both failures must remain in Profile.
  await launcher.click()
  await button(page, 'Back').click()
  provider.failNextSheet = true
  assert.equal(await page.getByRole('dialog').count(), 0)
  await launcher.click()
  await button(page, 'Retry').waitFor()
  assert.equal(await page.locator('canvas').count(), 0)
  requests.length = 0
  await button(page, 'Retry').click()
  await button(page, 'Start turn-based race').waitFor()
  assert.deepEqual(requests.filter(p => p.startsWith('/lost.')).sort(), ['/lost.css','/lost.js'])
  const before = requests.length
  await button(page, 'Start turn-based race').click()
  assert.deepEqual(requests.slice(before), [])
  // Axe injects a new document that re-fetches the app's CSS imports.
  await evidence(page, 'express-profile')
  assert.ok(requests.slice(before).every(path => /^\/(station|booking|coach|letters)\.css$/.test(path)))
  assert.ok(!requests.includes('/models.js'))
  const afterAudit = requests.length
  await button(page, 'Exit').press('Enter')
  assert.ok(await launcher.evaluate(node => node.matches(':focus')))
  assert.equal(page.url(), url)
  // The loading notice used to change the page height before mount saved scrollY.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.evaluate(() => { document.documentElement.style.zoom = '200%' })
  const offset = await launcher.evaluate(el => {
    el.scrollIntoView({ block: 'center' })
    return scrollY
  })
  await launcher.press('Enter')
  await button(page, 'Exit').press('Enter')
  assert.equal(await page.evaluate(() => scrollY), offset)
  assert.ok(await launcher.evaluate(node => node.matches(':focus')))
  await page.evaluate(() => { document.documentElement.style.zoom = '' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => {
    const active = new Set()
    const request = window.requestAnimationFrame
    const cancel = window.cancelAnimationFrame
    window.requestAnimationFrame = callback => {
      const id = request(now => { active.delete(id); callback(now) })
      active.add(id)
      return id
    }
    window.cancelAnimationFrame = id => { active.delete(id); cancel(id) }
    window.loops = active
  })
  for (let i = 0; i < 10; i++) {
    // Use native clicks to avoid Playwright scheduling its own stability frames.
    await launcher.press('Enter')
    await button(page, 'Start race').waitFor()
    const counts = await page.evaluate(() => {
      const action = id => document.querySelector('[data-do="' + id + '"]').click()
      action('start')
      const running = window.loops.size
      action('pause')
      action('exit')
      return [running, window.loops.size, document.querySelectorAll('dialog.alpine').length]
    })
    assert.deepEqual(counts, [1,0,0])
  }
  assert.deepEqual(requests.slice(afterAudit), ['/models.js'])
  assert.equal(page.url(), url)
  await page.context().close()
}
