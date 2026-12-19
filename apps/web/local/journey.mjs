import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { start } from './server.ts'
import { names } from './shared.ts'
import { choose, evidence } from '../site/evidence.mjs'

const server = await start(0)
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
const errors = []
let fullRoom = false
let capacity
let organised
const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()
const see = (page, text) => page.getByText(text, { exact: true }).first().waitFor()
async function saveAndReview(p) {
  await click(p, 'Save wishes')
  await see(p, 'Wishes saved')
  await click(p, 'Confirm I’m ready')
  await see(p, 'You’re ready')
}
try {
  const players = []
  for (const width of [1280, 375, 390, 760, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 850 } })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', (e) => errors.push(e.name))
    page.on('console', (m) => {
      if (m.type() === 'error') {
        if (fullRoom && m.location().url.endsWith('/join') &&
            m.text().startsWith('Failed to load resource: the server responded with a status of 404')) return
        errors.push(m.type())
      }
    })
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copied = text
          },
          readText: async () => window.copied,
        },
      }),
    )
    players.push(page)
  }
  const [host, ...guests] = players
  await host.goto(base)
  await see(host, 'Departures')
  await see(host, 'No exchanges yet')
  const playersMenu = host.getByRole('combobox', { name: 'Playing as' })
  const url = host.url()
  await host.setViewportSize({ width: 375, height: 420 })
  await host.evaluate(() => { document.documentElement.style.zoom = '200%' })
  await playersMenu.press('Enter')
  await host.keyboard.press('End')
  await host.getByRole('option', { name: names.at(-1) }).waitFor()
  assert.ok(await host.getByRole('listbox').evaluate(el => {
    const box = el.getBoundingClientRect(), last = el.lastElementChild.getBoundingClientRect()
    return box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight &&
      box.height > 64 && last.bottom <= box.bottom + 1
  }))
  await host.keyboard.press('Escape')
  assert.equal(host.url(), url)
  assert.equal(await playersMenu.textContent(), 'Host')
  await host.evaluate(() => { document.documentElement.style.zoom = '' })
  await host.setViewportSize({ width: 320, height: 720 })
  assert.ok(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(await host.getByRole('navigation').getByRole('link').allTextContents(),
    ['Home', 'Discover', 'Create', 'Letters', 'Profile'])
  await host.setViewportSize({ width: 1280, height: 850 })
  await host.getByRole('link', { name: 'Skip to main content' }).press('Enter')
  assert.equal(await host.locator('main:focus').count(), 1)
  await host.getByRole('link', { name: 'Profile' }).click()
  await click(host, 'Delete account')
  await click(host, 'Cancel')
  await host.getByRole('link', { name: 'Letters' }).click()
  await see(host, 'No private letters yet.')
  await host.getByRole('link', { name: 'Create', exact: true }).click()
  await host.keyboard.press('Tab')
  assert.ok(await host.locator(':focus').count())
  await host.getByLabel('Room name').fill('Winter club')
  await click(host, 'Review terms')
  await click(host, 'Create room')
  await see(host, '1 player')
  for (const [i, guest] of guests.entries()) {
    await choose(host, 'Invite a friend', names[i + 1])
    await click(host, 'Create invitation')
    await click(host, 'Copy invitation')
    const link = await host.evaluate(() => navigator.clipboard.readText())
    await guest.goto(link)
    await see(guest, 'Winter club')
    assert.equal(new URL(guest.url()).hash, '')
    await guest.getByRole('checkbox').check()
    await click(guest, 'Join room')
    await see(guest, 'Waiting for the host')
    await click(host, 'Refresh')
    await see(host, i + 2 + ' players')
  }
  await click(host, 'Lock guest list')
  await click(host, 'Close admissions')
  await click(host, 'Write my wishes')
  await see(host, 'Your wish list')
  for (const p of players) {
    if (p !== host) await p.reload()
    await p.getByLabel('Gift wish').fill('A book')
    await saveAndReview(p)
    if (p === host) assert.ok(await button(host, 'Draw names').isDisabled())
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await click(host, 'Refresh')
  await click(host, 'Draw names')
  await click(host, 'Confirm draw')
  for (const p of players) {
    if (p !== host) await p.reload()
    await click(p, 'Open my letter')
    await see(p, 'A book')
    await click(p, 'Hide letter')
    assert.equal(await p.getByText('A book').count(), 0)
  }
  const last = players.pop()
  await last.getByRole('link', { name: 'Letters' }).click()
  await last.getByRole('button', { name: /Winter club/ }).click()
  await button(last, 'Open my letter').waitFor()
  assert.equal(await last.getByText('A book').count(), 0)
  await click(last, 'Leave room')
  await click(last, 'Confirm withdrawal')
  await see(last, 'You left the room')
  for (const p of players) {
    await p.reload()
    await see(p, 'Draw 2')
    await click(p, 'Open my letter')
    await click(p, 'Confirm recipient')
    await button(p, 'Reserve gift').waitFor()
    assert.equal(await p.getByText(/You can order/).count(), 0)
    for (const action of ['Reserve gift', 'Mark bought', 'Mark sent'])
      await click(p, action)
    await see(p, 'Gift sent')
  }
  for (const p of players) {
    await p.reload()
    if (p === host) await click(p, 'Check delivery')
    if (p === players[1]) {
      await click(p, 'Report an issue')
      await choose(p, 'Report about', 'Incoming delivery')
      await click(p, 'Send report')
      await p.getByText(/Report received/).waitFor()
      assert.equal(await p.getByText('A book').count(), 0)
    }
    await click(p, 'Confirm delivery')
    await click(p, 'Yes, it’s here')
    await button(p, 'Confirm delivery').waitFor({ state: 'hidden' })
  }
  await host.reload()
  await see(host, 'Exchange complete')
  // A single person can also walk through the exchange without a clipboard or extra tabs.
  const solo = guests[0]
  const play = async (index) => {
    await choose(solo, 'Playing as', names[index])
    await solo.waitForURL('**/play/' + index + '/rooms/*')
    await see(solo, 'Winter gift club')
  }
  await solo.goto(base)
  await see(solo, 'Winter club')
  await choose(solo, 'Playing as', names[7])
  await see(solo, 'No exchanges yet')
  assert.equal(await solo.getByText('Winter club').count(), 0)
  await choose(solo, 'Playing as', names[0])
  await solo.getByRole('link', { name: 'Create', exact: true }).click()
  await click(solo, 'Review terms')
  await click(solo, 'Create room')
  await see(solo, '1 player')
  for (const name of ['Asha', 'Dev', 'Ira']) {
    await click(solo, 'Create invitation')
    await click(solo, 'Review as ' + name)
    await solo.getByRole('checkbox').check()
    await click(solo, 'Join room')
    await see(solo, 'Waiting for the host')
    await play(0)
  }
  await click(solo, 'Lock guest list')
  await click(solo, 'Close admissions')
  await click(solo, 'Write my wishes')
  for (let i = 0; i < 4; i++) {
    if (i) await play(i)
    await saveAndReview(solo)
  }
  await play(0)
  await click(solo, 'Edit wishes')
  await solo.getByLabel('Gift wish').fill('Ribbons')
  await saveAndReview(solo)
  await click(solo, 'Draw names')
  await click(solo, 'Confirm draw')
  await click(solo, 'Open my letter')
  await see(solo, 'Your private recipient')
  assert.ok(await solo.evaluate(() => {
    window.dispatchEvent(new Event('blur'))
    return !document.querySelector('[data-recipient]')
  }))
  await click(solo, 'Open my letter')
  await see(solo, 'Your private recipient')
  await play(1)
  await button(solo, 'Open my letter').waitFor()
  assert.equal(await solo.getByText('Your private recipient').count(), 0)
  await solo.goBack()
  await button(solo, 'Open my letter').waitFor()
  assert.equal(await solo.locator('[data-recipient]').count(), 0)
  await solo.goForward()
  await button(solo, 'Open my letter').waitFor()
  assert.equal(await solo.locator('[data-recipient]').count(), 0)
  await click(solo, 'Leave room')
  await click(solo, 'Confirm withdrawal')
  await see(solo, 'You left the room')
  await play(0)
  await see(solo, 'Shopping paused. A safe repair isn’t available.')
  // The twelfth invitation has no seat when the host also plays.
  // Each independent trip needs its own store: preview and join share a five-attempt limit.
  capacity = await start(0)
  await solo.goto('http://127.0.0.1:' + capacity.address().port)
  await solo.getByRole('link', { name: 'Create', exact: true }).click()
  await click(solo, 'Review terms')
  await click(solo, 'Create room')
  await see(solo, '1 player')
  await choose(solo, 'Invite a friend', names[12])
  await click(solo, 'Create invitation')
  await click(solo, 'Copy invitation')
  const spare = await solo.evaluate(() => navigator.clipboard.readText())
  await choose(solo, 'Invite a friend', names[1])
  for (const name of names.slice(1, 12)) {
    await click(solo, 'Create invitation')
    await click(solo, `Review as ${name}`)
    assert.equal(await solo.getByLabel('Display name').inputValue(), name)
    await solo.getByRole('checkbox').check()
    await click(solo, 'Join room')
    await see(solo, 'Waiting for the host')
    await play(0)
  }
  await see(solo, 'All seats are taken')
  assert.equal(await button(solo, 'Create invitation').count(), 0)
  assert.equal(await solo.getByRole('button', { name: /Revoke invitation/ }).count(), 1)
  await solo.goto(spare)
  await solo.getByRole('checkbox').check()
  fullRoom = true
  const unavailable = solo.waitForResponse(r => r.url().endsWith('/join') && !r.ok())
  await click(solo, 'Join room')
  const status = (await unavailable).status()
  await see(solo, 'Invitation unavailable')
  assert.equal(await solo.getByLabel('Display name').count(), 0)
  assert.equal(status, 404)
  organised = await start(0)
  await solo.goto('http://127.0.0.1:' + organised.address().port)
  await solo.getByRole('link', { name: 'Create', exact: true }).click()
  await solo.getByLabel('Organise without taking part').check()
  await choose(solo, 'Gift type', 'Handmade')
  await click(solo, 'Review terms')
  await click(solo, 'Create room')
  await see(solo, '0 players')
  for (const name of names.slice(1, 6)) {
    await click(solo, 'Create invitation')
    await click(solo, 'Review as ' + name)
    await solo.getByRole('checkbox').check()
    await click(solo, 'Join room')
    await see(solo, 'Waiting for the host')
    await play(0)
  }
  await click(solo, 'Lock guest list')
  await click(solo, 'Close admissions')
  await see(solo, '0 of 5 ready')
  assert.equal(await button(solo, 'Write my wishes').count(), 0)
  await play(1)
  await saveAndReview(solo)
  await play(2)
  await solo.getByLabel('Gift wish').fill('Gingerbread')
  await solo.getByText('Private exclusions', { exact: true }).click()
  await solo.getByLabel(names[5], { exact: true }).check()
  await click(solo, 'Save wishes')
  await see(solo, 'Wishes saved')
  await host.goto(solo.url().replace('/play/2/', '/play/5/'))
  await click(host, 'Leave room')
  await click(host, 'Confirm withdrawal')
  await see(host, 'You left the room')
  await click(solo, 'Confirm I’m ready')
  await see(solo, 'The guest list changed. Everyone must review it and confirm again.')
  await see(solo, '0 of 4 ready')
  assert.equal(await solo.getByText(names[5], { exact: true }).count(), 0)
  assert.equal(await solo.getByLabel('Gift wish').inputValue(), 'Gingerbread')
  assert.equal(await solo.locator('input:checked').count(), 0)
  await saveAndReview(solo)
  for (const i of [1, 3, 4]) {
    await play(i)
    await saveAndReview(solo)
  }
  await play(0)
  await see(solo, '4 of 4 ready')
  await click(solo, 'Draw names')
  await click(solo, 'Confirm draw')
  await see(solo, 'Draw complete. Only players can open letters.')
  assert.equal(await button(solo, 'Open my letter').count(), 0)
  assert.equal(await button(solo, 'Check delivery').count(), 0)
  const parcelWrites = []
  solo.on('request', request => {
    if (request.method() === 'POST' && request.url().includes('/v1/rooms/'))
      parcelWrites.push([request.url().split('/').pop(), request.postDataJSON()])
  })
  await play(1)
  await click(solo, 'Open my letter')
  await click(solo, 'Confirm recipient')
  await click(solo, 'Reserve gift')
  await see(solo, 'Reserved. You can make and send your gift now.')
  await evidence(solo, 'handmade')
  await click(solo, 'Mark sent')
  await see(solo, 'Gift sent')
  assert.deepEqual(parcelWrites.map(([type]) => type), ['open','ack','reserve','sent'])
  assert.equal(await button(solo, 'Close exchange').count(), 0)
  await play(0)
  await click(solo, 'Close exchange')
  await solo.getByRole('dialog', { name: 'Close this exchange early?' }).waitFor()
  await solo.keyboard.press('Escape')
  assert.equal(await solo.locator(':focus').innerText(), 'Close exchange')
  await click(solo, 'Close exchange')
  await click(solo, 'Close as incomplete')
  assert.ok(await solo.getByRole('checkbox').evaluate(el => el.matches(':invalid')))
  await solo.getByRole('checkbox').check()
  await solo.evaluate(() => window.dispatchEvent(new Event('blur')))
  await solo.getByRole('dialog').waitFor({ state: 'detached' })
  await click(solo, 'Close exchange')
  assert.ok(!await solo.getByRole('checkbox').isChecked())
  assert.equal(parcelWrites.length, 4)
  await solo.getByRole('checkbox').check()
  await evidence(solo, 'close-early')
  await click(solo, 'Close as incomplete')
  await see(solo, 'Exchange closed early')
  assert.equal(await solo.locator('.christmas-morning').count(), 0)
  assert.deepEqual(parcelWrites.slice(4), [['close', { reason: 'incomplete', confirmIncomplete: true }]])
  await evidence(solo, 'closed-early')
  await play(1)
  await see(solo, 'Exchange closed early')
  assert.equal(await solo.locator('[data-recipient],.christmas-morning').count(), 0)
  await click(solo, 'Back to departures')
  await see(solo, 'Guest · Closed early')
  assert.deepEqual(errors, [])
  console.log('Five isolated players, repair, delivery and close passed')
} finally {
  await browser.close()
  capacity?.close()
  organised?.close()
  server.close()
  await once(server, 'close')
}
