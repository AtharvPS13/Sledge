import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { connect } from 'node:net'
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

async function leaveRoom(p, ordered, review = false) {
  const writes = []
  const record = r => {
    if (r.url().endsWith('/me/leave') && r.method() === 'POST') writes.push(r.postDataJSON())
  }
  p.on('request', record)
  const open = button(p, 'Leave room')
  const dialog = p.getByRole('dialog', { name: 'Leave this room?' })
  await open.press('Enter')
  await dialog.waitFor()
  await see(p, 'Your account and other exchanges will stay available.')
  assert.equal(await p.locator('[data-recipient], .parcel-dispatch').count(), 0)
  assert.equal(await dialog.locator(':checked').count(), 0)
  if (review) {
    await click(p, 'Confirm withdrawal')
    assert.ok(await dialog.getByRole('radio').first().evaluate(el => el.matches(':invalid')))
    await dialog.getByLabel('Yes, I have').check()
    await p.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
    assert.equal(await p.locator(':focus').innerText(), 'Leave room')
    await open.click()
    assert.equal(await dialog.locator(':checked').count(), 0)
    await dialog.getByLabel('Yes, I have').check()
    await p.evaluate(() => window.dispatchEvent(new Event('blur')))
    await dialog.waitFor({ state: 'detached' })
    await open.click()
    assert.equal(await dialog.locator(':checked').count(), 0)
    await evidence(p, 'withdrawal')
  }
  await dialog.getByLabel(ordered ? 'Yes, I have' : 'No, I haven’t').check()
  assert.deepEqual(writes, [])
  await button(p, 'Confirm withdrawal').press('Enter')
  await see(p, 'You left the room')
  assert.equal(await p.locator(':focus').innerText(), 'You left the room')
  assert.deepEqual(writes, [{ confirm: true, untrackedPurchase: ordered }])
  p.off('request', record)
  assert.equal(await p.getByRole('button', { name: /Open my letter|Confirm withdrawal|Reserve gift|Refresh|Leave room/ }).count(), 0)
  assert.doesNotMatch(await p.locator('main').textContent(), /A book|Ribbons|Gingerbread|assignmentId|incomingRef/)
}

async function assertHeld(p) {
  await see(p, 'Shopping paused')
  await see(p, 'Keep existing reservations. Don’t buy, send or order another gift.')
  assert.equal(await p.getByRole('button', { name: /Open my letter|Reserve gift|Mark sent|Confirm delivery|Draw names/ }).count(), 0)
  assert.equal(await p.locator('[data-recipient],.christmas-morning').count(), 0)
  assert.doesNotMatch(await p.locator('main').textContent(), /exclusion|untracked|too few|infeasible|Gingerbread|A book|Ribbons|\b(Asha|Dev|Ira|Kabir)\b/i)
  await button(p, 'Report an issue').waitFor()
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
  const home = await host.goto(base)
  assert.match(home.headers()['content-security-policy'], /form-action 'none'/)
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
  await click(host, 'Make a passenger pass')
  await host.getByRole('radio', { name: 'Fox in a scarf' }).check()
  await host.getByRole('radio', { name: 'Marigold' }).check()
  await host.getByLabel('Passenger name').fill('Juniper Finch')
  await evidence(host, 'local-pass-editor')
  await click(host, 'Save pass')
  await host.getByRole('img', { name: 'Fox in a scarf with a marigold scarf' }).waitFor()
  await evidence(host, 'local-pass')
  await click(host, 'Delete account')
  await click(host, 'Cancel')
  await host.getByRole('link', { name: 'Letters' }).click()
  await see(host, 'No private letters yet.')
  await button(host, 'Passenger pass: Juniper Finch').press('Enter')
  assert.equal(await host.getByLabel('Passenger name').inputValue(), 'Juniper Finch')
  await host.keyboard.press('Escape')
  await host.reload()
  await see(host, 'No private letters yet.')
  await button(host, 'Passenger pass: Juniper Finch').waitFor()
  await host.getByRole('link', { name: 'Create', exact: true }).click()
  await host.keyboard.press('Tab')
  assert.ok(await host.locator(':focus').count())
  await host.getByLabel('Room name').fill('<Winter>')
  await button(host, 'Review terms').press('Enter')
  await see(host, 'Remove angle brackets and hidden formatting from the room name.')
  assert.equal(await host.locator(':focus').getAttribute('name'), 'title')
  assert.equal(await host.getByLabel('Room name').getAttribute('aria-invalid'), 'true')
  assert.equal(await button(host, 'Create room').count(), 0)
  await evidence(host, 'room-name-error')
  await host.getByLabel('Room name').fill('Winter club')
  assert.equal(await host.locator('#booking-error').count(), 0)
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
    if (i === 0) {
      const name = guest.getByLabel('Display name')
      await name.fill('Mira()')
      await button(guest, 'Join room').press('Enter')
      await see(guest, 'Use letters, numbers or emoji. Leave out links and contact details.')
      assert.ok(await name.evaluate(el => el === document.activeElement && el.getAttribute('aria-invalid') === 'true'))
      await evidence(guest, 'display-name-error')
      await name.fill(names[i + 1])
      assert.ok(await guest.getByRole('checkbox').isChecked())
    }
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
  // Reserve before another player leaves. Deliberately keep both protected endpoints in the draw.
  await host.reload()
  await click(host, 'Open my letter')
  const protectedName = await host.locator('[data-recipient]').innerText()
  await click(host, 'Confirm recipient')
  await click(host, 'Reserve gift')
  await see(host, 'Reserved. You can order this gift now.')
  const [last] = players.splice(protectedName === names[4] ? 3 : 4, 1)
  await last.getByRole('link', { name: 'Letters' }).click()
  await last.getByRole('button', { name: /Winter club/ }).click()
  await button(last, 'Open my letter').waitFor()
  assert.equal(await last.getByText('A book').count(), 0)
  await click(last, 'Open my letter')
  await see(last, 'A book')
  await leaveRoom(last, false, true)
  await see(last, 'The remaining draw is under review. Stop shopping.')
  await evidence(last, 'withdrawn')
  await click(last, 'Back to departures')
  await see(last, 'No exchanges yet')
  await click(host, 'Refresh')
  await see(host, 'Draw 2')
  assert.equal(await host.locator('[data-recipient],.parcel-dispatch').count(), 0)
  const notices = new Set()
  for (const p of players) {
    await p.reload()
    await see(p, 'Draw 2')
    const change = await p.locator('.repair-notice strong').innerText()
    if (!notices.has(change)) await evidence(p, change === 'Your recipient changed' ? 'recipient-changed' : 'recipient-same')
    notices.add(change)
    await click(p, 'Open my letter')
    if (p === host) {
      assert.equal(change, 'Your recipient stayed the same')
      assert.equal(await host.locator('[data-recipient]').innerText(), protectedName)
      assert.equal(await button(p, 'Mark bought').count(), 0)
    }
    await click(p, 'Confirm recipient')
    if (p !== host) {
      await button(p, 'Reserve gift').waitFor()
      assert.equal(await p.getByText(/You can order/).count(), 0)
      await click(p, 'Reserve gift')
    }
    await see(p, 'Reserved. You can order this gift now.')
    assert.equal(await button(p, 'Reserve gift').count(), 0)
    assert.equal(await p.locator('.repair-notice').count(), 0)
    await click(p, 'Mark bought')
    await click(p, 'Mark sent')
    await see(p, 'Gift sent')
  }
  assert.deepEqual(notices, new Set(['Your recipient stayed the same','Your recipient changed']))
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
  async function holdScenario(kind) {
    const isolated = await start(0)
    // Chromium can open a connection without ever sending an HTTP request.
    const preconnect = connect(isolated.address().port, '127.0.0.1')
    try {
      await once(preconnect, 'connect')
      await solo.goto('http://127.0.0.1:' + isolated.address().port)
      await solo.getByRole('link', { name: 'Create', exact: true }).click()
      await click(solo, 'Review terms')
      await click(solo, 'Create room')
      await see(solo, '1 player')
      const size = kind === 'impossible' ? 6 : 5
      for (const name of names.slice(1, size)) {
        await click(solo, 'Create invitation')
        await click(solo, 'Review as ' + name)
        await solo.getByRole('checkbox').check()
        await click(solo, 'Join room')
        await see(solo, 'Waiting for the host')
        await play(0)
      }
      if (kind === 'host') {
        await click(solo, 'Leave room')
        await see(solo, 'Leaving as host closes this room for everyone and cancels all invitations.')
        await click(solo, 'Stay')
        await leaveRoom(solo, false)
        await play(1)
        await see(solo, 'The room closed before the draw. No gifts were assigned.')
        assert.equal(await solo.locator('.christmas-morning').count(), 0)
        return
      }
      await click(solo, 'Lock guest list')
      await click(solo, 'Close admissions')
      await click(solo, 'Write my wishes')
      if (kind === 'impossible') {
        // Three mutually excluded players can draw any of three others. Losing one leaves only two recipients.
        await solo.getByText('Private exclusions', { exact: true }).click()
        for (const name of names.slice(1, 3)) await solo.getByLabel(name, { exact: true }).check()
      }
      await saveAndReview(solo)
      for (let i = 1; i < size; i++) {
        await play(i)
        if (kind === 'impossible' && i === 1) {
          await solo.getByText('Private exclusions', { exact: true }).click()
          await solo.getByLabel(names[2], { exact: true }).check()
        }
        await saveAndReview(solo)
      }
      await play(0)
      await click(solo, 'Draw names')
      await click(solo, 'Confirm draw')
      await button(solo, 'Open my letter').waitFor()
      let departing = 4
      if (kind === 'protected') {
        await click(solo, 'Open my letter')
        departing = names.indexOf(await solo.locator('[data-recipient]').innerText())
        assert.ok(departing > 0 && departing <= 4)
        await click(solo, 'Confirm recipient')
        await click(solo, 'Reserve gift')
        await see(solo, 'Reserved. You can order this gift now.')
      }
      await play(departing)
      await leaveRoom(solo, kind === 'external')
      await see(solo, kind === 'impossible' ? 'The remaining draw is under review. Stop shopping.' :
        'Shopping is paused for the group.')
      await play(0)
      await assertHeld(solo)
      await click(solo, 'Refresh')
      await assertHeld(solo)
      await click(solo, 'Close exchange')
      await solo.getByRole('checkbox').check()
      await click(solo, 'Close as incomplete')
      await see(solo, 'Exchange closed early')
      assert.equal(await solo.locator('.christmas-morning').count(), 0)
    } finally {
      const closed = once(isolated, 'close', { signal: AbortSignal.timeout(5000) })
      isolated.close()
      isolated.closeAllConnections()
      await assert.doesNotReject(closed.finally(() => preconnect.destroy()), `Closing the ${kind} fixture`)
    }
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
  await leaveRoom(solo, false)
  await play(0)
  await assertHeld(solo)
  await evidence(solo, 'hold')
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
  await leaveRoom(host, false)
  await see(host, 'Your room access has ended.')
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
  for (const kind of ['host', 'protected', 'external', 'impossible']) await holdScenario(kind)
  assert.deepEqual(errors, [])
  console.log('Five isolated players, repair, delivery and close passed')
} finally {
  await browser.close()
  capacity?.close()
  organised?.close()
  server.close()
  await once(server, 'close')
}
