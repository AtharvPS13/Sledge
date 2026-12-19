import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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
  const start = button(page, 'Ride with Santa')
  await start.waitFor()
  assert.equal(await home.getAttribute('href'), '/')
  assert.ok(requests.every(([url, referrer]) => !referrer && url.startsWith(local + '/') &&
    !/session|settings|v1|private-|app\.tsx/.test(url)))
  assert.doesNotMatch(await page.locator('body').innerText(), /private-|token|code=/)
  assert.equal(await page.getByRole('group', { name: 'Ride controls' }).count(), 0)
  await page.keyboard.press('Tab')
  assert.ok(await home.evaluate(node => node.matches(':focus')))
  await page.keyboard.press('Tab')
  assert.ok(await start.evaluate(node => node.matches(':focus')))
  await evidence(page, 'lost-luggage')
  const before = requests.length
  await start.press('Enter')
  const jump = button(page, 'Jump')
  assert.ok(await jump.evaluate(node => node.matches(':focus')))
  const santa = page.locator('#sledge')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => document.querySelector('#sledge').classList.contains('airborne'))
  await page.keyboard.press('Escape')
  await text(page, 'Game paused')
  const position = await santa.getAttribute('transform')
  await page.keyboard.press('ArrowUp')
  assert.equal(await santa.getAttribute('transform'), position)
  await button(page, 'Resume').press('Enter')
  await page.waitForFunction(() => !document.querySelector('#sledge').classList.contains('airborne'))
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await text(page, 'Game paused')
  await evidence(page, 'santa-run')
  // A browser frame can be timestamped just before the input that requested it.
  const restart = await page.evaluate(() => {
    const request = window.requestAnimationFrame
    let step
    window.requestAnimationFrame = callback => { step = callback; return 0 }
    try {
      const earlier = performance.now() - 8
      document.getElementById('restart').click()
      document.getElementById('jump').click()
      step(earlier)
      const distance = document.getElementById('distance').textContent
      step(performance.now() + 16)
      document.getElementById('pause').click()
      return [distance, document.getElementById('sledge').classList.contains('airborne')]
    } finally { window.requestAnimationFrame = request }
  })
  assert.deepEqual(restart, ['0 m', true])
  await button(page, 'Restart').click()
  await page.waitForFunction(() => document.querySelector('#score').textContent !== '0 / 18', null, { timeout: 7000 })
  const score = await page.locator('#score').textContent()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await text(page, 'Game paused')
  assert.ok(parseInt(await page.locator('#score').textContent()) >= parseInt(score))
  await button(page, 'Resume').click()
  await button(page, 'Restart').click()
  for (let i = 0; i < 6; i++) {
    await button(page, i % 2 ? 'Jump' : 'Glide').press('Enter')
  }
  await text(page, '18 / 18')
  assert.equal(await page.getByRole('progressbar').getAttribute('value'), '404')
  assert.ok(await button(page, 'Restart').evaluate(node => node.matches(':focus')))
  await evidence(page, 'summit-finish')
  await button(page, 'Restart').press('Enter')
  await text(page, '0 / 18')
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
  await button(page, 'Ride with Santa').tap()
  await button(page, 'Jump').tap()
  await text(page, '0 / 18')
  await button(page, 'Pause').tap()
  await text(page, 'Game paused')
  await button(page, 'Resume').tap()
  await button(page, 'Jump').tap()
  await text(page, '3 / 18')
  assert.ok(await page.evaluate(() => !document.getAnimations().length))
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  assert.ok(await button(page, 'Glide').isVisible())
  await button(page, 'Exit game').tap()
  assert.deepEqual(calls, [])
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
  await page.getByRole('link', { name: 'Back to Home' }).tap()
  await text(page, 'Station settings unavailable')
  assert.doesNotMatch(await page.locator('body').innerText(), /private-|Ride with Santa/i)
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
