import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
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
  const start = button(page, 'Play parcel run')
  await start.waitFor()
  assert.equal(await home.getAttribute('href'), '/')
  assert.ok(requests.every(([url, referrer]) => !referrer && url.startsWith(local + '/') &&
    !/session|settings|v1|private-|app\.tsx/.test(url)))
  assert.doesNotMatch(await page.locator('body').innerText(), /private-|token|code=/)
  assert.equal(await page.getByRole('group', { name: 'Move the sledge' }).count(), 0)
  await page.keyboard.press('Tab')
  assert.ok(await home.evaluate(node => node.matches(':focus')))
  await page.keyboard.press('Tab')
  assert.ok(await start.evaluate(node => node.matches(':focus')))
  await evidence(page, 'lost-luggage')
  const art = await page.locator('.pass').evaluate(svg => {
    const copy = svg.cloneNode(true)
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.querySelector('.markers').setAttribute('font-size', '30')
    return copy.outerHTML
  })
  await writeFile('test-results/alpine/parcel-run.svg', art)
  const before = requests.length
  await start.press('Enter')
  const stay = button(page, 'Stay')
  assert.ok(await stay.evaluate(node => node.matches(':focus')))
  const status = page.getByRole('status')
  assert.match(await status.innerText(), /Parcel 1 of 6/)
  await page.keyboard.press('ArrowLeft')
  assert.match(await status.innerText(), /Sledge 2/)
  await page.keyboard.press('Escape')
  await text(page, 'Game paused')
  const paused = await status.innerText()
  await page.keyboard.press('ArrowRight')
  assert.equal(await status.innerText(), paused)
  await button(page, 'Resume').press('Enter')
  await page.keyboard.press('ArrowRight')
  assert.match(await status.innerText(), /Sledge 3/)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await text(page, 'Game paused')
  await button(page, 'Restart').click()
  await evidence(page, 'parcel-run')
  // Each turn moves the package one step. All six are reachable from the previous stop.
  for (let i = 0; i < 18; i++) {
    const [, target, sledge] = (await status.innerText()).match(/Drop (\d) · Sledge (\d)/)
    await page.keyboard.press(target < sledge ? 'ArrowLeft' : target > sledge ? 'ArrowRight' : 'ArrowDown')
    if (i === 2) {
      assert.match(await status.innerText(), /Caught!/)
      assert.ok(await page.locator('#cargo').isVisible())
    }
  }
  await text(page, '6 of 6 parcels caught')
  assert.ok(await button(page, 'Restart').evaluate(node => node.matches(':focus')))
  await evidence(page, 'parcels-caught')
  await button(page, 'Restart').press('Enter')
  for (let i = 0; i < 18; i++) {
    await stay.press('Enter')
    if (i === 2) assert.match(await status.innerText(), /Missed/)
  }
  await text(page, '0 of 6 parcels caught')
  await button(page, 'Exit game').press('Enter')
  assert.ok(await start.evaluate(node => node.matches(':focus')))
  assert.equal(requests.length, before)
  assert.ok(await page.evaluate(() => !sessionStorage.length && !localStorage.length))
}

async function hosted(page, files, settings) {
  const origin = 'https://lost.test'
  for (const name of ['404.html', 'lost.css', 'lost.js'])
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
  let failure = 'settings'
  let blockSheet = true
  await page.route('**/*', route => {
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
  await button(page, 'Play parcel run').tap()
  await button(page, 'Right').tap()
  assert.match(await page.getByRole('status').innerText(), /Sledge 4/)
  await button(page, 'Pause').tap()
  await text(page, 'Game paused')
  await button(page, 'Resume').tap()
  await button(page, 'Left').tap()
  assert.ok(await page.evaluate(() => !document.getAnimations().length))
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  assert.ok(await button(page, 'Stay').isVisible())
  await button(page, 'Exit game').tap()
  assert.deepEqual(calls, [])
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
  await page.getByRole('link', { name: 'Back to Home' }).tap()
  await text(page, 'Station settings unavailable')
  assert.doesNotMatch(await page.locator('body').innerText(), /private-|Parcel run/i)
  await evidence(page, 'station-settings')
  failure = 'offline'
  await page.goto(origin + '/rooms/test#token=private-fragment')
  await text(page, 'Check your connection')
  assert.equal(page.url(), origin + '/')
  assert.equal(await page.locator('#parcel-run').count(), 0)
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
  assert.equal(await page.locator('#parcel-run').count(), 0)
  failure = 'settings'
  await page.goto(origin + '/callback?code=private-query&state=private')
  await text(page, 'Station settings unavailable')
  assert.equal(page.url(), origin + '/')
  failure = 'ok'
  await button(page, 'Try again').tap()
  await text(page, 'A little more sky')
  assert.equal(await page.locator('link[rel=stylesheet]').count(), 1)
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
    page.on('pageerror', error => errors.push(error.name))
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
  const noScripts = await browser.newPage({ javaScriptEnabled: false })
  await noScripts.goto(local + unknown)
  assert.equal(await noScripts.getByRole('link', { name: 'Back to Home' }).getAttribute('href'), '/')
  assert.equal(await noScripts.getByRole('button').count(), 0)
  await noScripts.close()
}
