import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { evidence } from './evidence.mjs'

const clock = p => p.locator('.station-print').getByRole('time')
const effects = p => p.getByRole('button', { name: 'Snow effects' })
const nav = (p, name) => p.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })
const movingSnow = p => p.locator('.snow:not([hidden])')

// The gable centre is (1176,474) in the original 1600 × 1000 station print.
async function aligned(p, width, height) {
  await p.setViewportSize({ width, height })
  await p.evaluate(() => document.fonts.ready)
  const print = await p.locator('.station-print').boundingBox()
  const b = await clock(p).boundingBox()
  assert.ok(b && b.width >= 48 && b.height >= 48, `clock diameter at ${width}`)
  assert.ok(Math.abs(b.x + b.width / 2 - print.x - print.width * 1176 / 1600) < 1)
  assert.ok(Math.abs(b.y + b.height / 2 - print.y - print.height * 474 / 1000) < 1)
  assert.ok(await clock(p).evaluate(el => {
    const b = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
  }), `unobstructed clock at ${width}×${height}`)
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}

async function performance(p, touch) {
  const cdp = await p.context().newCDPSession(p)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  if (touch) await clock(p).tap()
  else await clock(p).click()
  assert.equal(await clock(p).evaluate(el => el.tabIndex), -1)
  assert.equal(await p.locator('.station-print .santa-express').count(), 0)
  assert.equal(await p.locator('.station-print').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  const sample = await p.evaluate(async () => {
    const times = [], positions = new Set()
    const clock = document.querySelector('.station-clock')
    const board = document.querySelector('.departures')
    for (let i = 0; i < 30; i++) {
      times.push(await new Promise(requestAnimationFrame))
      const { x, y } = clock.getBoundingClientRect()
      positions.add([x, y, board.getBoundingClientRect().top].join(','))
    }
    const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
    return { width: innerWidth, frames: times.length, positions: positions.size, medianMs: Math.round(gaps[14]) }
  })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  await cdp.detach()
  assert.equal(sample.positions, 1)
  console.log('Station clock at 4× CPU slowdown', sample)
}

export async function touchClock(p) {
  await aligned(p, 390, 844)
  await performance(p, true)
  assert.equal(await effects(p).count(), 0)
  await p.mouse.move(100, 245)
  assert.equal(await movingSnow(p).count(), 0)
}

async function localTime(p) {
  // Only change time after the signed journey has finished. Nepal is UTC+05:45.
  await p.clock.install({ time: new Date('2025-12-24T18:14:00Z') })
  await p.clock.pauseAt(new Date('2025-12-24T18:14:59Z'))
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  async function check(value, hour, minute) {
    await p.locator(`.station-clock[datetime="${value}"]`).waitFor({ state: 'attached' })
    assert.equal(await p.locator('.hour-hand').getAttribute('transform'), `rotate(${hour})`)
    assert.equal(await p.locator('.minute-hand').getAttribute('transform'), `rotate(${minute})`)
    const local = await p.evaluate(value => {
      const [hour, minute] = value.split(':').map(Number)
      return new Date(2025, 11, 25, hour, minute).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    }, value)
    assert.equal(await clock(p).textContent(), `Station clock, ${local} local time`)
  }
  await check('23:59', 359.5, 354)
  await p.clock.fastForward(1010)
  await check('00:00', 0, 0)
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.clock.fastForward((11 * 60 + 37) * 60000)
  await check('00:00', 0, 0)
  await p.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await check('11:37', 348.5, 222)
}

export async function stationDetails(session) {
  const p = await session(6, undefined, undefined, 'skip', { timezoneId: 'Asia/Kathmandu' })
  assert.ok(await clock(p).isVisible(), 'The station clock should be visible')
  const calls = []
  p.on('request', req => { if (req.url().includes('/v1/')) calls.push(req.method()) })
  for (const [w, h] of [[320, 620], [390, 844], [768, 1024], [900, 1366], [1920, 720], [1440, 860]])
    await aligned(p, w, h)
  await p.evaluate(() => { document.documentElement.style.zoom = '200%' })
  await aligned(p, 1440, 860)
  await p.evaluate(() => { document.documentElement.style.zoom = '' })

  // Wind moves existing flakes even before the first pointer event.
  await movingSnow(p).waitFor()
  const still = await movingSnow(p).evaluate(canvas => canvas.toDataURL())
  await p.waitForFunction(image => document.querySelector('.snow').toDataURL() !== image, still)
  assert.equal(await effects(p).innerText(), '')
  await clock(p).hover()
  assert.equal((await clock(p).locator('span').boundingBox()).width, 1)
  await performance(p, false)
  assert.equal((await clock(p).locator('span').boundingBox()).width, 1)
  await evidence(p, 'station-clock')
  const svg = await p.locator('svg.platform').evaluate(el => new XMLSerializer().serializeToString(el))
  await writeFile('test-results/alpine/platform.svg', svg)
  const colour = (el) => [getComputedStyle(el).color, getComputedStyle(el).textDecorationLine]
  const link = nav(p, 'Create')
  await link.hover()
  await link.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)))
  const hover = await link.evaluate(colour)
  await p.mouse.move(1320, 210)
  await movingSnow(p).waitFor()
  assert.ok(await p.locator('.station-scene').evaluate(el => parseFloat(el.style.getPropertyValue('--look-x')) > 0))
  assert.ok(await p.evaluate(() => {
    const scene = document.elementFromPoint(1320, 210)
    return scene.matches('.station-scene') && getComputedStyle(scene).cursor === 'auto'
  }))
  await link.focus()
  await p.keyboard.press('Shift+Tab')
  await p.keyboard.press('Tab')
  await link.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)))
  assert.deepEqual(await link.evaluate(colour), hover)
  assert.equal(hover[1], 'underline')
  await p.locator('.departures h1').hover()
  assert.equal(await p.locator('.station-scene').evaluate(el => el.style.getPropertyValue('--look-x')), '')
  await p.locator('summary').filter({ hasText: 'Join by invitation' }).click()
  await p.getByLabel('Private invitation').hover()
  assert.equal(await p.locator('.station-scene').evaluate(el => el.style.getPropertyValue('--look-x')), '')
  await p.locator('summary').filter({ hasText: 'Join by invitation' }).click()
  await effects(p).press('Space')
  assert.equal(await effects(p).getAttribute('aria-pressed'), 'false')
  await p.mouse.move(1350, 350)
  assert.equal(await movingSnow(p).count(), 0)
  assert.deepEqual(calls, [])
  assert.ok(await p.evaluate(() => !localStorage.length && !sessionStorage.length))
  const animation = selector => p.locator(selector).first().evaluate(el => getComputedStyle(el).animationName)
  await nav(p, 'Profile').click()
  assert.equal(await p.locator('.station-scene, .snow').count(), 0)
  assert.equal(await animation('.bag-tag'), 'swing-tag')
  await nav(p, 'Letters').click()
  assert.equal(await animation('.airmail'), 'sort-letter')
  await nav(p, 'Create').click()
  await p.getByRole('button', { name: 'Review terms' }).click()
  assert.equal(await animation('.post-letter path'), 'post-letter')
  await p.getByRole('button', { name: 'Edit terms' }).click()
  assert.equal(await animation('.post-letter path'), 'none')
  await nav(p, 'Discover').click()
  const book = p.locator('summary:has(.turning-leaf)').first()
  await book.press('Enter')
  assert.equal(await animation('.turning-leaf'), 'turn-page')
  await p.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await animation('.turning-leaf'), 'none')
  await p.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'active' })
  assert.equal(await animation('.turning-leaf'), 'none')
  await p.emulateMedia({ forcedColors: 'none' })
  await nav(p, 'Home').click()
  assert.equal(await effects(p).getAttribute('aria-pressed'), 'false')
  await effects(p).click()
  await p.mouse.move(1280, 260)
  await movingSnow(p).waitFor()
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await movingSnow(p).count(), 0)
  await p.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await effects(p).count(), 0)
  assert.equal(await p.locator('.station-scene').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  await p.mouse.move(1310, 320)
  assert.equal(await movingSnow(p).count(), 0)
  const bars = () => p.evaluate(() => getComputedStyle(document.documentElement).scrollbarColor)
  assert.notEqual(await bars(), 'auto')
  await p.emulateMedia({ forcedColors: 'active', reducedMotion: 'no-preference' })
  assert.equal(await bars(), 'auto')
  assert.ok(await clock(p).isVisible())
  assert.ok((await clock(p).locator('span').boundingBox()).width > 1)
  await p.mouse.move(1210, 290)
  assert.equal(await movingSnow(p).count(), 0)
  await p.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
  await localTime(p)
  await p.context().close()
}
