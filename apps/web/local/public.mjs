import assert from 'node:assert/strict'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { connect } from 'node:net'
import { chromium } from 'playwright'
import { start } from './server.ts'
import { names, pilotNames } from './shared.ts'
import { choose, evidence } from '../site/evidence.mjs'
const reviewers = pilotNames.slice(names.length)
const server = await start(0, { reviewers })
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
const errors = []
const expectedStatus = new WeakMap()
const refresh = async page => {
  await click(page, 'Refresh')
  await page.getByRole('button', { name: 'Refresh', exact: true, disabled: false }).waitFor()
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const see = (p, text) => p.getByText(text, { exact: true }).first().waitFor()
async function print(page, design, selector = `[data-postcard="${design}"] > svg`) {
  const svg = await page.locator(selector).evaluate(node => {
    const copy = node.cloneNode(true)
    for (const group of copy.querySelectorAll('g[data-layer]')) group.id = group.dataset.layer
    return copy.outerHTML
  })
  await writeFile(`test-results/alpine/${design}.svg`, svg)
}
const player = i => playerOn(base, i)
async function playerOn(originUrl, i, width = i ? 375 : 1200) {
  const context = await browser.newContext({ viewport: { width, height: 850 } })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => errors.push(e.name))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const status = expectedStatus.get(page)
    if (status && m.location().url === originUrl + '/v1/postcards' &&
        m.text().startsWith('Failed to load resource: the server responded with a status of ' + status)) {
      expectedStatus.delete(page)
      return
    }
    errors.push(m.type())
  })
  await page.goto(originUrl + '/play/' + i)
  await page.getByRole('link', { name: 'Discover' }).click()
  return page
}
const local = { 'x-sledge-local': '1' }
const api = (i, body) => apiOn(base, i, body)
async function apiOn(originUrl, i, body) {
  const headers = { ...local, 'content-type': 'application/json' }
  if (i !== null)
    headers.authorization =
      'Bearer ' + (await (await fetch(originUrl + '/session/' + i, { method: 'POST', headers: local })).text())
  return fetch(originUrl + '/v1/postcards', { method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body) })
}
// Intercept a real signed reply and hide the view before the browser can read it.
async function delayedConceal(page, button, event) {
  await page.route('**/v1/postcards', async route => {
    const response = await route.fetch()
    assert.equal(response.status(), 200)
    await page.evaluate(name => window.dispatchEvent(new Event(name)), event)
    await route.fulfill({ response })
  }, { times: 1 })
  const completed = page.waitForResponse('**/v1/postcards')
  await click(page, button)
  await (await completed).finished()
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))))
}
try {
  const response = await api(null)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), [])
  const host = await player(0)
  await see(host, 'No rooms found')
  await click(host, 'List a postcard room')
  await see(host, 'Unlist room')
  const [card] = await (await api(null)).json()
  assert.deepEqual(Object.keys(card).sort(), ['count', 'deadline', 'id', 'revision', 'status', 'theme'])
  assert.equal((await api(1, { type: 'unlist', id: card.id, revision: card.revision })).status, 403)
  assert.equal((await api(0, { type: 'list', theme: 'Books', title: 'private', budget: 100 })).status, 400)
  const guest = await player(1)
  await guest.getByRole('link', { name: 'Postcard inbox' }).press('Enter')
  await see(guest, 'No postcards yet.')
  await guest.getByRole('link', { name: 'All rooms' }).click()
  await choose(guest, 'Interest', 'Indie')
  await see(guest, 'No rooms found')
  await choose(guest, 'Interest', 'Books')
  await click(guest, 'The Midnight Readers')
  await guest.reload()
  await see(guest, '₹0 · In-app postcards only')
  await see(guest, 'Your room alias is assigned when you request a seat.')
  await evidence(guest, 'postcard-request')
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click(host, 'Unlist room')
  await see(host, 'No rooms found')
  assert.deepEqual(await (await api(null)).json(), [])
  await guest.reload()
  await see(guest, 'Room unavailable')
  await click(host, 'List a postcard room')
  await see(host, 'Unlist room')
  await click(host, 'The Midnight Readers')
  await guest.goto(host.url().replace('/play/0', '/play/1'))
  await guest.getByRole('checkbox').check()
  await click(guest, 'Request seat')
  await see(guest, 'Pending')
  assert.equal(await guest.getByRole('button', { name: 'Request seat' }).count(), 0)
  await click(guest, 'Cancel request')
  await see(guest, 'Withdrawn')
  await guest.getByRole('checkbox').check()
  await click(guest, 'Request seat')
  await see(guest, 'Pending')
  const current = async (i) => (await (await api(i)).json())[0]
  const send = async (i, type, fields = {}) => {
    const { id, revision } = await current(i)
    return api(i, { type, id, revision, ...fields })
  }
  assert.equal((await current(1)).count, 1)
  assert.equal((await current(2)).requests, undefined)
  assert.equal((await send(2, 'request', { consent: false })).status, 400)
  const pending = (await current(0)).requests[0]
  assert.ok(!JSON.stringify(pending).includes('Asha'))
  assert.equal((await send(2, 'approve', { alias: pending })).status, 403)
  await host.reload()
  await see(host, 'Seat requests')
  // Remove one independent reviewer while a request is pending.
  const backup = reviewers.pop()
  await host.reload()
  await see(host, 'Books · Paused · 1/12')
  assert.ok(await host.getByRole('button', { name: 'Approve ' + pending }).isDisabled())
  assert.equal((await send(0, 'approve', { alias: pending })).status, 409)
  assert.equal((await send(2, 'request', { consent: true })).status, 409)
  const applicant = await player(2)
  await click(applicant, 'The Midnight Readers')
  await see(applicant, 'Admissions paused. Rooms need two independent stewards. Refresh to check again.')
  assert.equal(await applicant.getByRole('button', { name: 'Request seat' }).count(), 0)
  assert.equal(await applicant.getByText('Safety and help').count(), 0)
  await evidence(applicant, 'admissions-paused')
  reviewers.push(backup)
  await host.reload()
  await click(host, 'Approve ' + pending)
  await see(host, 'Books · Open · 2/12')
  await guest.reload()
  await see(guest, 'Approved')
  assert.equal((await send(0, 'approve', { alias: pending })).status, 409)
  assert.equal((await current(0)).count, 2)
  for (let i = 2; i <= 12; i++) {
    assert.equal((await send(i, 'request', { consent: true })).status, 200)
    if (i <= 10) assert.equal((await send(0, 'approve', { alias: (await current(i)).alias })).status, 200)
  }
  const { id, revision, requests } = await current(0)
  const race = await Promise.all(requests.map((alias) => api(0, { type: 'approve', id, revision, alias })))
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409])
  assert.equal((await current(1)).status, 'Full')
  assert.equal((await send(0, 'decline', { alias: (await current(0)).requests[0] })).status, 200)
  const steward = await player(13)
  await click(steward, 'The Midnight Readers')
  await see(steward, 'No cases to review.')
  assert.equal(await steward.getByRole('button', { name: /Approve|Lock postcard|Request seat|Record decision/ }).count(), 0)
  assert.equal(await steward.getByRole('link', { name: 'Postcard inbox' }).count(), 0)
  await evidence(steward, 'steward-empty')
  await print(steward, 'lantern', '.steward-lantern')
  await guest.reload()
  const safety = guest.getByRole('button', { name: 'Safety and help' })
  await safety.press('Enter')
  await guest.getByRole('dialog', { name: 'Safety and help' }).waitFor()
  await click(guest, 'Report privately')
  assert.ok(await guest.getByRole('combobox', { name: 'Room alias to report' }).evaluate(el =>
    el.matches(':focus') && el.getAttribute('aria-invalid') === 'true'))
  const alias = (await current(2)).alias
  await choose(guest, 'Room alias to report', alias)
  await click(guest, 'Hide and block')
  assert.ok(await guest.evaluate(() => {
    window.dispatchEvent(new Event('blur'))
    return !document.querySelector('dialog')
  }))
  await safety.press('Enter')
  await see(guest, 'Choose a player')
  await choose(guest, 'Room alias to report', alias)
  await choose(guest, 'Category', 'Privacy')
  await evidence(guest, 'postcard-safety')
  await click(guest, 'Hide and block')
  await see(guest, 'This block also applies to future postcard rooms.')
  await click(guest, 'Go back')
  assert.equal((await current(1)).peers.find(p => p.alias === alias).hidden, false)
  await click(guest, 'Hide and block')
  await click(guest, 'Confirm block')
  await see(guest, 'Hidden')
  assert.equal((await current(13)).cases.length, 0)
  assert.equal((await current(1)).peers.find(p => p.alias === alias).hidden, true)
  await click(guest, 'Report privately')
  await see(guest, 'Report recorded')
  assert.equal(await guest.getByRole('button', { name: 'Report privately' }).count(), 0)
  assert.equal((await current(0)).status, 'Full')
  await guest.keyboard.press('Escape')
  await guest.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(await guest.locator(':focus').innerText(), 'Safety and help')
  assert.equal(await guest.getByText(alias, { exact: true }).count(), 0)
  const [incident] = (await current(13)).cases
  assert.equal(incident.alias, alias)
  assert.equal(incident.category, 'Privacy')
  assert.deepEqual(Object.keys(incident).sort(), ['alias', 'appealed', 'canReview', 'category', 'id'])
  assert.ok(!JSON.stringify(incident).includes(pending))
  await click(steward, 'Refresh')
  await see(steward, alias)
  assert.ok(!(await steward.locator('main').textContent()).includes(pending))
  assert.ok(!(await steward.locator('main').innerHTML()).includes(incident.id))
  assert.equal(await steward.locator('[data-assignment]').count(), 0)
  await steward.keyboard.press('Escape')
  await see(steward, 'Case details hidden.')
  assert.ok(!(await steward.locator('main').textContent()).includes(alias))
  await click(steward, 'Review cases')
  await choose(steward, 'Decision', 'Suspend')
  await click(steward, 'Record decision')
  assert.ok(await steward.getByRole('combobox', { name: 'Reason' }).evaluate(el =>
    el.matches(':focus') && el.getAttribute('aria-invalid') === 'true'))
  assert.equal((await current(0)).status, 'Full')
  await choose(steward, 'Reason', 'Safety')
  assert.deepEqual(await steward.getByRole('button', { name: 'Record decision' })
    .evaluate(el => Object.fromEntries(new FormData(el.form))), { action: 'Suspend', reason: 'Safety' })
  await evidence(steward, 'steward-decision')
  for (const i of [0, 1, 2, 3]) {
    const card = await current(i)
    assert.equal(card.cases, undefined)
    assert.ok(!JSON.stringify(card).includes(incident.id))
  }
  const decision = { caseId: incident.id, action: 'Suspend', reason: 'Safety' }
  assert.equal((await send(0, 'review', decision)).status, 403)
  assert.equal((await send(1, 'review', decision)).status, 403)
  assert.equal((await send(13, 'review', { ...decision, reason: '' })).status, 400)
  await steward.getByRole('button', { name: 'Record decision' }).press('Enter')
  await see(steward, 'Decision recorded: Suspend')
  assert.equal((await current(0)).status, 'Paused')
  await host.reload()
  await see(host, 'Books · Paused · 12/12')
  assert.equal(await host.getByRole('button', { name: /Appeal decision|Record decision|Lock postcard roster/ }).count(), 0)
  assert.doesNotMatch(await host.locator('main').textContent(), /Privacy|Suspend|Quarantine|steward decision/)
  assert.equal((await send(1, 'appeal', { caseId: incident.id })).status, 403)
  await applicant.reload()
  await see(applicant, 'Appeal decision')
  assert.ok(!(await applicant.locator('main').textContent()).includes(pending))
  await evidence(applicant, 'postcard-appeal')
  await click(applicant, 'Appeal decision')
  await see(applicant, 'Appeal sent for independent review.')
  assert.equal(await applicant.getByRole('button', { name: 'Appeal decision' }).count(), 0)
  assert.equal((await send(13, 'review', { ...decision, action: 'Restore' })).status, 403)
  await click(steward, 'Refresh')
  await see(steward, 'Independent appeal')
  await see(steward, 'Another steward must decide this appeal.')
  assert.equal(await steward.getByRole('button', { name: 'Record decision' }).count(), 0)
  await evidence(steward, 'steward-conflict')
  const secondSteward = await player(14)
  await click(secondSteward, 'The Midnight Readers')
  await see(secondSteward, 'Independent appeal')
  await choose(secondSteward, 'Decision', 'Restore')
  await choose(secondSteward, 'Reason', 'Appeal upheld')
  await evidence(secondSteward, 'steward-restore')
  await click(secondSteward, 'Record decision')
  await see(secondSteward, 'Decision recorded: Restore')
  assert.equal((await current(0)).status, 'Full')
  assert.equal((await current(1)).peers.find(p => p.alias === alias).hidden, true)
  assert.equal((await current(2)).appeals.length, 0)
  assert.ok(await secondSteward.evaluate(alias => {
    window.dispatchEvent(new Event('blur'))
    return !document.querySelector('main').textContent.includes(alias)
  }, alias))
  await choose(secondSteward, 'Playing as', 'Host')
  await see(secondSteward, 'Lock postcard roster')
  assert.equal(await secondSteward.getByText('Independent appeal').count(), 0)
  assert.equal(await secondSteward.getByRole('combobox', { name: 'Reason' }).count(), 0)
  await host.reload()
  await click(host, 'Lock postcard roster')
  await host.getByRole('dialog', { name: 'Close postcard requests?' }).waitFor()
  await evidence(host, 'postcard-lock')
  await host.keyboard.press('Escape')
  assert.equal(await host.locator(':focus').innerText(), 'Lock postcard roster')
  assert.equal((await current(0)).status, 'Full')
  await click(host, 'Lock postcard roster')
  await click(host, 'Close requests')
  await see(host, 'Choose a postcard style')
  await host.getByRole('img', { name: /Stars ·/ }).waitFor()
  await evidence(host, 'postcard-stars')
  await print(host, 'Stars')
  await host.getByRole('combobox', { name: 'Preferred illustration' }).press('End')
  await host.keyboard.press('Enter')
  await host.getByRole('img', { name: /Moon ·/ }).waitFor()
  await host.getByText('Private exclusions', { exact: true }).press('Enter')
  const excluded = (await current(3)).alias
  await host.getByLabel(excluded, { exact: true }).check()
  await evidence(host, 'postcard-style')
  await print(host, 'Moon')
  await host.getByText('Private exclusions', { exact: true }).click()
  const active = []
  for (let i = 0; i <= 12; i++) if ((await current(i)).state === 'Approved') active.push(i)
  assert.equal(active.length, 12)
  for (const i of active) {
    if (!i) {
      await click(host, 'Confirm preference')
      await see(host, 'Ready')
      assert.deepEqual((await current(0)).avoid, [excluded])
      assert.equal((await current(0)).preference, 'Moon')
      assert.equal((await current(1)).preference, undefined)
      const draw = host.getByRole('button', { name: 'Draw postcard names' })
      assert.ok(await draw.isDisabled())
      assert.equal(await draw.evaluate(el => getComputedStyle(el).textShadow), 'none')
      assert.ok(!await host.getByText(excluded, { exact: true }).isVisible())
      await evidence(host, 'postcard-ready')
      await click(host, 'Edit preference')
      await host.getByText('Private exclusions', { exact: true }).press('Enter')
      assert.ok(await host.getByLabel(excluded, { exact: true }).isChecked())
      await choose(host, 'Preferred illustration', 'Pines')
      await click(host, 'Cancel changes')
      assert.ok(!await host.locator('[data-postcard]').count())
      assert.equal((await current(0)).preference, 'Moon')
    } else assert.equal((await send(i, 'ready', { preference: 'Stars', avoid: [] })).status, 200)
  }
  await host.reload()
  await click(host, 'Draw postcard names')
  await see(host, 'Open assignment')
  assert.equal(await host.getByRole('button', { name: 'Open assignment' }).getAttribute('data-action'), 'primary')
  await click(host, 'Open assignment')
  const original = await host.locator('[data-assignment] h3').innerText()
  assert.notEqual(original, 'For ' + excluded)
  await host.keyboard.press('Escape')
  await see(host, 'Open assignment')
  assert.equal(await host.locator('[data-assignment]').count(), 0)
  assert.equal(await host.locator(':focus').innerText(), 'Open assignment')
  const departing = active.pop()
  assert.equal((await send(departing, 'leave')).status, 200)
  assert.equal((await current(departing)).state, 'Withdrawn')
  assert.equal((await send(departing, 'reveal')).status, 403)
  assert.equal((await current(0)).version, 2)
  const gift = { art: 'Stars', greeting: 'Warm wishes' }
  assert.equal((await send(0, 'send', { ...gift, version: 1 })).status, 409)
  assert.equal((await send(0, 'send', { ...gift, greeting: 'https://example.test', version: 2 })).status, 400)
  assert.equal((await send(1, 'reserve')).status, 400)
  await host.reload()
  await see(host, 'The draw changed. Open your current assignment before sending.')
  await see(host, 'Draw 2')
  await host.emulateMedia({ reducedMotion: 'reduce' })
  // Even a successful response must stay sealed if the visitor left while it was in flight.
  await host.route('**/v1/postcards', async route => {
    const response = await route.fetch()
    assert.ok((await response.json())[0].recipient)
    await host.evaluate(() => window.dispatchEvent(new Event('blur')))
    await route.fulfill({ response })
  }, { times: 1 })
  const delayed = host.waitForResponse('**/v1/postcards')
  await click(host, 'Open assignment')
  await delayed
  await host.getByRole('button', { name: 'Open assignment', disabled: false }).waitFor()
  assert.equal(await host.locator('[data-assignment]').count(), 0)
  await click(host, 'Open assignment')
  await see(host, 'Hide assignment')
  await host.evaluate(() => window.dispatchEvent(new Event('blur')))
  await see(host, 'Open assignment')
  assert.equal(await host.locator('[data-assignment]').count(), 0)
  await click(host, 'Open assignment')
  await choose(host, 'Illustration', 'Pines')
  await choose(host, 'Greeting', 'Happy holidays')
  await host.getByRole('img', { name: /Pines ·/ }).waitFor()
  await see(host, 'Happy holidays')
  assert.equal(await host.locator('[data-assignment] input,[data-assignment] textarea,[data-assignment] a').count(), 0)
  await evidence(host, 'postcard-send')
  await print(host, 'Pines')
  const posting = await current(0)
  const posted = []
  host.on('request', req => {
    if (req.url().endsWith('/v1/postcards') && req.method() === 'POST') posted.push(req.postDataJSON())
  })
  await click(host, 'Send postcard')
  await see(host, 'Postcard sent')
  assert.equal(await host.locator('[data-assignment]').count(), 0)
  assert.equal(posted.length, 1)
  assert.deepEqual(posted[0], { type: 'send', id, revision: posting.revision,
    art: 'Pines', greeting: 'Happy holidays', version: 2 })
  await evidence(host, 'postcard-sent')
  assert.equal((await send(0, 'send', { ...gift, version: 2 })).status, 409)
  for (const i of active.slice(1)) {
    const view = await current(i)
    assert.equal(view.recipient, undefined)
    const [opened] = await (await send(i, 'reveal')).json()
    assert.notEqual(opened.recipient, view.alias)
    if (i === 1) assert.notEqual(opened.recipient, alias)
    if (i === 2) assert.notEqual(opened.recipient, pending)
    assert.equal((await send(i, 'send', { ...gift, version: 2 })).status, 200)
  }
  for (const i of active) {
    const [inbox] = await (await send(i, 'inbox')).json()
    assert.deepEqual(Object.keys(inbox.postcard).sort(), ['art', 'greeting'])
    if (i === 1) {
      await guest.getByRole('link', { name: 'Postcard inbox' }).click()
      await guest.getByRole('heading', { name: 'Postcard inbox' }).waitFor()
      await see(guest, 'Ready to read')
      await evidence(guest, 'postcard-inbox')
      await click(guest, 'The Midnight Readers')
      await click(guest, 'Read postcard')
      await see(guest, 'From your Santa')
      await see(guest, inbox.postcard.greeting)
      await evidence(guest, 'postcard-read')
      await click(guest, 'Hide postcard')
      await see(guest, 'Read postcard')
      assert.equal(await guest.getByText(inbox.postcard.greeting, { exact: true }).count(), 0)
      await click(guest, 'Read postcard')
      await see(guest, 'From your Santa')
      await choose(guest, 'Playing as', 'Steward')
      await guest.waitForURL('**/play/13?discover*')
      await see(guest, 'Steward desk')
      await see(guest, 'Case details hidden.')
      assert.equal(await guest.getByRole('button', { name: 'Record decision' }).count(), 0)
      assert.equal(await guest.locator('[data-postcard], [data-assignment]').count(), 0)
      await choose(guest, 'Playing as', 'Asha')
      await see(guest, 'Read postcard')
      assert.equal(await guest.locator('[data-postcard]').count(), 0)
      await click(guest, 'Read postcard')
      await click(guest, 'Acknowledge postcard')
      await see(guest, 'Postcard received')
      assert.equal(await guest.locator('[data-postcard]').count(), 0)
      await guest.getByRole('link', { name: 'Postcard inbox' }).click()
      await see(guest, 'Received')
    } else assert.equal((await send(i, 'receive', { version: 2 })).status, 200)
  }
  assert.equal((await current(0)).status, 'Complete')
  await host.reload()
  await see(host, 'Exchange complete')
  await host.getByRole('link', { name: 'Postcard inbox' }).click()
  await see(host, 'Received')
  await click(host, 'The Midnight Readers')
  await see(host, 'Exchange complete')
  assert.equal(await host.locator(':focus').innerText(), 'Room details')
  await evidence(host, 'postcard-complete')
  const second = (await (await api(0, { type: 'list', theme: 'Indie' })).json()).find(
    (r) => r.theme === 'Indie',
  )
  const getRoom = async (i) => (await (await api(i)).json()).find((r) => r.id === second.id)
  async function act(i, type, extra = {}) {
    const { id, revision } = await getRoom(i)
    return api(i, { type, id, revision, ...extra })
  }
  assert.equal((await act(1, 'request', { consent: true })).status, 200)
  assert.equal((await act(0, 'approve', { alias: (await getRoom(1)).alias })).status, 200)
  assert.equal((await act(2, 'request', { consent: true })).status, 403)
  for (const i of [3, 4]) {
    assert.equal((await act(i, 'request', { consent: true })).status, 200)
    assert.equal((await act(0, 'approve', { alias: (await getRoom(i)).alias })).status, 200)
  }
  assert.equal((await act(0, 'lock')).status, 200)
  for (const i of [0, 1, 3, 4])
    assert.equal((await act(i, 'ready', { preference: 'Moon', avoid: [] })).status, 200)
  assert.equal((await act(0, 'draw')).status, 200)
  const opened = (await (await act(1, 'reveal')).json()).find((r) => r.id === second.id)
  assert.equal((await act(1, 'block', { alias: opened.recipient })).status, 200)
  assert.equal((await getRoom(0)).status, 'Paused')
  await guest.goto(base + '/play/1?discover#' + second.id)
  await see(guest, 'Exchange on hold. Sending is disabled.')
  assert.equal(await guest.getByRole('button', { name: /Send postcard|Open assignment/ }).count(), 0)
  await guest.getByText('Safety and help', { exact: true }).press('Enter')
  await see(guest, 'Report privately')
  await guest.keyboard.press('Escape')
  await guest.getByRole('dialog').waitFor({ state: 'detached' })
  await evidence(guest, 'postcard-paused')
  assert.equal((await act(1, 'send', { ...gift, version: 1 })).status, 409)

  // Existing preset reports are visible only inside the selected reviewer view.
  const { id: group } = (await (await api(0, { type: 'list', theme: 'Handmade' })).json()).find(r => r.theme === 'Handmade')
  const room = async i => (await (await api(i)).json()).find(r => r.id === group)
  async function request(i, type, extra) {
    assert.equal((await api(i, { type, ...extra, id: group, revision: (await room(i)).revision })).status, 200)
  }
  await request(3, 'request', { consent: true })
  await request(0, 'approve', { alias: (await room(3)).alias })
  for (const i of [0, 3]) await request(i, 'promptConsent', { policyVersion: 1, accepted: true })
  await request(3, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Books' })
  const [{ contentId }] = (await room(0)).prompts
  await request(0, 'reportPrompt', { contentId, category: 'Other' })
  await request(0, 'promptConsent', { policyVersion: 1, accepted: false })
  const [item] = (await room(13)).cases
  assert.equal(item.prompt.contentId, contentId)
  await steward.goto(base + '/play/13?discover')
  await see(steward, 'Christmas Without Money')
  assert.ok(!(await steward.locator('main').innerHTML()).includes(contentId))
  await click(steward, 'Christmas Without Money')
  const evidenceBox = steward.getByTestId(`case-prompt-evidence-${item.id}`)
  await evidenceBox.waitFor()
  assert.match(await evidenceBox.innerText(), /BooksOrCocoa · Books/)
  assert.ok((await evidenceBox.innerText()).includes(contentId))
  await click(steward, 'Hide cases')
  await see(steward, 'Case details hidden.')
  assert.ok(!(await steward.locator('main').innerHTML()).includes(contentId))
  await click(steward, 'Refresh')
  await steward.getByRole('button', { name: 'Refresh', disabled: false }).waitFor()
  assert.ok(!(await steward.locator('main').innerHTML()).includes(contentId))
  await delayedConceal(steward, 'Review cases', 'blur')
  await see(steward, 'Case details hidden.')
  assert.ok(!(await steward.locator('main').innerHTML()).includes(contentId))
  await click(steward, 'Review cases')
  await evidenceBox.waitFor()
  await steward.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await evidenceBox.count(), 0)
  assert.ok(!(await steward.locator('main').innerHTML()).includes(contentId))
  await delayedConceal(steward, 'Review cases', 'pagehide')
  assert.ok(!(await steward.locator('body').innerHTML()).includes(contentId))
  await steward.reload()
  await see(steward, 'Case details hidden.')
  assert.equal(await evidenceBox.count(), 0)
  await request(3, 'report', { alias: (await room(0)).alias, category: 'Privacy' })
  await click(steward, 'Review cases')
  const first = steward.getByRole('button', { name: 'View case 1' })
  await first.waitFor()
  assert.equal(await first.getAttribute('data-action'), 'secondary')
  assert.ok(!(await steward.locator('main').innerHTML()).includes(contentId))
  assert.equal(await steward.getByRole('button', { name: 'Record decision' }).count(), 0)
  await evidence(steward, 'steward-queue')
  await first.press('Enter')
  await evidenceBox.waitFor()
  assert.ok(!(await steward.locator('.case-file').textContent()).includes((await room(0)).alias))
  await choose(steward, 'Decision', 'Quarantine')
  await click(steward, 'Back to reports')
  assert.ok(await first.evaluate(el => el.matches(':focus')))
  await click(steward, 'View case 2')
  assert.equal(await steward.getByRole('button', { name: 'Record decision' }).count(), 1)
  assert.ok(!(await steward.locator('main').innerHTML()).includes(contentId))
  await see(steward, 'Choose a decision')
  await steward.keyboard.press('Escape')
  await see(steward, 'Case details hidden.')
  await click(steward, 'Review cases')
  await first.waitFor()
  assert.equal(await steward.locator('.case-file').count(), 0)
  await host.goto(base + '/play/0?discover#' + group)
  await see(host, 'Approved')
  assert.ok(!(await host.locator('main').innerHTML()).includes(contentId))
  assert.equal(await host.getByRole('button', { name: 'Record decision' }).count(), 0)
  await promptJourney()
  assert.deepEqual(errors, [])
  console.log('Public directory passed')
} finally {
  await browser.close()
  server.close()
  await once(server, 'close')
}

// Isolate the C11 pilot from the first journey’s personal blocks and reviewer history.
async function promptJourney() {
  const promptReviewers = pilotNames.slice(names.length)
  const promptServer = await start(0, { reviewers: promptReviewers })
  const promptBase = 'http://127.0.0.1:' + promptServer.address().port
  const pApi = (i, body) => apiOn(promptBase, i, body)
  const pCurrent = async (i) => (await (await pApi(i)).json())[0]
  const pSend = async (i, type, fields = {}) => {
    const { id: rid, revision: rev } = await pCurrent(i)
    return pApi(i, { type, id: rid, revision: rev, ...fields })
  }

  // A browser may connect without ever sending an HTTP request.
  const accepted = once(promptServer, 'connection')
  const preconnect = connect(promptServer.address().port, '127.0.0.1')
  let closeError
  try {
    await once(preconnect, 'connect')
    const [peer] = await accepted
    const hostP = await playerOn(promptBase, 0, 1440)
    await choose(hostP, 'Room theme', 'Christmas Without Money')
    await click(hostP, 'List a postcard room')
    await see(hostP, 'Christmas Without Money')
    await click(hostP, 'Christmas Without Money')

    // Request seats for 1 (Author), 2 (Reader), 3 (Unapproved), 4 (Peer4), 5 (Peer5). Approve 1, 2, 4, 5 only.
    for (const i of [1, 2, 3, 4, 5]) {
      assert.equal((await pSend(i, 'request', { consent: true })).status, 200)
      if (i !== 3) assert.equal((await pSend(0, 'approve', { alias: (await pCurrent(i)).alias })).status, 200)
    }

    // 1. Seat approval is separate from prompt consent.
    assert.equal((await pCurrent(1)).prompts, undefined)
    assert.equal((await pCurrent(2)).prompts, undefined)

    const authorP = await playerOn(promptBase, 1, 1440)
    await click(authorP, 'Christmas Without Money')
    await see(authorP, 'Prompt board unavailable')
    const authorConsent = authorP.getByRole('checkbox', { name: /Opt in to preset room prompts/i })
    assert.equal(await authorConsent.isChecked(), false)
    const post = authorP.getByRole('button', { name: 'Post preset answer' })
    assert.ok(await post.isDisabled())
    assert.equal(await post.getAttribute('data-action'), 'primary')
    // Zero free-text, upload, email, tel, or URL controls anywhere in prompt UI
    assert.equal(
      await authorP.locator('textarea, input[type="text"], input[type="file"], input[type="email"], input[type="tel"], input[type="url"]').count(),
      0,
    )
    await evidence(authorP, 'c11-missing-board')

    const readerP = await playerOn(promptBase, 2, 390)
    await click(readerP, 'Christmas Without Money')
    await see(readerP, 'Prompt board unavailable')

    // 2. Neutral denial (403) for unapproved seat attempting promptConsent / prompt.
    assert.equal((await pSend(3, 'promptConsent', { policyVersion: 1, accepted: true })).status, 403)
    assert.equal((await pSend(3, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Books' })).status, 403)
    const unapprovedP = await playerOn(promptBase, 3, 390)
    await click(unapprovedP, 'Christmas Without Money')
    await see(unapprovedP, 'Pending')
    assert.equal(await unapprovedP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).count(), 0)

    // 3. Author opts in via UI and posts Books (including keyboard interaction).
    await authorConsent.focus()
    await authorP.keyboard.press('Space')
    await see(authorP, 'No preset answers yet')
    assert.deepEqual((await pCurrent(1)).prompts, [])

    const booksRadio = authorP.getByRole('radio', { name: 'Books' })
    await booksRadio.focus()
    await authorP.keyboard.press('Space')
    assert.equal(await booksRadio.isChecked(), true)
    assert.match(await post.evaluate(el => getComputedStyle(el).backgroundImage), /radial-gradient/)
    const pending = Promise.withResolvers()
    await authorP.route('**/v1/postcards', async route => {
      await pending.promise
      await route.continue()
    }, { times: 1 })
    await post.focus()
    await authorP.keyboard.press('Enter')
    try {
      await authorP.getByText('Updating…', { exact: true }).waitFor()
      assert.ok(await post.isDisabled())
      assert.deepEqual(await post.evaluate(el => {
        const css = getComputedStyle(el)
        return [css.backgroundImage, css.textShadow, css.opacity]
      }), ['none', 'none', '1'])
    } finally {
      pending.resolve()
    }
    const authorAlias = (await pCurrent(1)).alias
    await authorP.locator('[data-testid^="prompt-entry-"]').first().waitFor()
    const [firstPost] = (await pCurrent(1)).prompts
    assert.equal(firstPost.promptId, 'BooksOrCocoa')
    assert.equal(firstPost.choice, 'Books')
    assert.equal(firstPost.alias, authorAlias)
    assert.equal(await authorP.locator('.paper').evaluate((el) => /\bAsha\b/i.test(el.textContent ?? '')), false)
    assert.equal(await authorP.getByRole('button', { name: `Hide answer from ${authorAlias}` }).count(), 0)
    const transition = await post.evaluate(el => getComputedStyle(el).transitionProperty)
    assert.doesNotMatch(transition, /all|color|opacity/, 'busy colors must change together')
    await evidence(authorP, 'c11-active-board')

    // 4. Immediate second post from Author returns 429 cooldown without wiping cards.
    expectedStatus.set(authorP, 429)
    await authorP.getByRole('radio', { name: 'Cocoa' }).check()
    await click(authorP, 'Post preset answer')
    await authorP.getByText(/Cooldown \(429\)/i).waitFor()
    expectedStatus.delete(authorP)
    await see(authorP, 'Christmas Without Money')
    assert.equal(await authorP.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).count(), 1)
    assert.ok(await post.isDisabled())

    // 5. Stale revision on prompt mutation returns 409 and prompts refresh cleanly in UI.
    // readerP was loaded before Author opted in and posted, so its revision is stale.
    expectedStatus.set(readerP, 409)
    await readerP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
    await readerP.getByText(/Stale revision/i).first().waitFor()
    assert.equal(await readerP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).isChecked(), false)
    expectedStatus.delete(readerP)
    await see(readerP, 'Christmas Without Money')
    assert.equal(await readerP.getByRole('button', { name: 'Refresh room' }).getAttribute('data-action'), 'secondary')
    await click(readerP, 'Refresh room')
    await see(readerP, 'Prompt board unavailable')

    // 6. Reader opts in, sees Author's Books entry (alias only), hides it, and reports hidden item by contentId.
    await readerP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
    const entryCard = readerP.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`)
    await entryCard.waitFor()
    assert.ok((await entryCard.textContent())?.includes(authorAlias))
    assert.ok((await entryCard.textContent())?.includes('Books'))
    assert.equal(await readerP.locator('.paper').evaluate((el) => /\bAsha\b/i.test(el.textContent ?? '')), false)

    assert.equal(await entryCard.locator('button[data-action]').count(), 0)
    await click(readerP, `Hide answer from ${authorAlias}`)
    await readerP.getByText('Hidden response').waitFor()
    const hiddenText = await entryCard.textContent()
    assert.ok(hiddenText?.includes(firstPost.contentId))
    assert.ok(!hiddenText?.includes('Books'))
    assert.ok(!hiddenText?.includes(authorAlias))
    assert.equal(await entryCard.locator('button').count(), 1)

    const reportBtn = readerP.getByRole('button', { name: `Report hidden answer ${firstPost.contentId}` })
    await reportBtn.focus()
    await readerP.keyboard.press('Enter')
    const reportDialog = readerP.getByRole('dialog')
    await reportDialog.waitFor()
    assert.equal(await reportDialog.locator('textarea, input[type="text"], input[type="file"], input[type="url"]').count(), 0)
    assert.ok(!(await reportDialog.textContent())?.includes(authorAlias))
    await evidence(readerP, 'c11-report-dialog')

    // Empty submit focuses first category radio and shows inline alert.
    await click(readerP, 'Send private report')
    await reportDialog.getByRole('alert').waitFor()
    assert.equal(await reportDialog.getByRole('radio', { name: 'Harassment' }).evaluate((el) => el.matches(':focus')), true)
    await reportDialog.getByRole('radio', { name: 'Privacy' }).check()
    await click(readerP, 'Send private report')
    await see(readerP, 'Private report received')
    await click(readerP, 'Done')
    assert.equal(await reportDialog.count(), 0)
    // Duplicate report returns 409 STALE.
    assert.equal((await pSend(2, 'reportPrompt', { contentId: firstPost.contentId, category: 'Privacy' })).status, 409)

    // 7. Steward sees prompt case with preset evidence and ZERO reporter identity; Host cannot read/review (403).
    const stewardCases = (await pCurrent(13)).cases
    assert.equal(stewardCases.length, 1)
    assert.deepEqual(stewardCases[0].prompt, {
      contentId: firstPost.contentId,
      promptId: 'BooksOrCocoa',
      choice: 'Books',
    })
    const readerAlias = (await pCurrent(2)).alias
    assert.equal(JSON.stringify(stewardCases).includes('Dev'), false)
    assert.equal(JSON.stringify(stewardCases).includes(readerAlias), false)
    assert.equal((await pCurrent(0)).cases, undefined)
    assert.equal(
      (await pSend(0, 'review', { caseId: stewardCases[0].id, action: 'Suspend', reason: 'Safety' })).status,
      403,
    )

    const stewardP = await playerOn(promptBase, 13, 1200)
    await click(stewardP, 'Christmas Without Money')
    const evidenceBox = stewardP.getByTestId(`case-prompt-evidence-${stewardCases[0].id}`)
    await evidenceBox.waitFor()
    const evidenceText = await evidenceBox.textContent()
    assert.ok(evidenceText?.includes('BooksOrCocoa'))
    assert.ok(evidenceText?.includes('Books'))
    assert.ok(evidenceText?.includes(firstPost.contentId))
    assert.equal(await stewardP.locator('.paper').evaluate((el) => /\bDev\b/i.test(el.textContent ?? '')), false)
    assert.equal(await stewardP.locator('.paper').evaluate((el, a) => (el.textContent ?? '').includes(a), readerAlias), false)
    await stewardP.evaluate(() => window.dispatchEvent(new Event('blur')))
    assert.equal(await evidenceBox.count(), 0)
    await delayedConceal(stewardP, 'Review cases', 'blur')
    assert.ok(!(await stewardP.locator('main').innerHTML()).includes(firstPost.contentId))
    await click(stewardP, 'Review cases')
    await evidenceBox.waitFor()

    // 8. Steward suspends, Author appeals, Steward forbidden (403) on appeal, Backup restores.
    await choose(stewardP, 'Decision', 'Suspend')
    await choose(stewardP, 'Reason', 'Safety')
    await click(stewardP, 'Record decision')
    await see(stewardP, 'Decision recorded: Suspend')
    await refresh(authorP)
    await see(authorP, 'Board paused')
    await click(authorP, 'Appeal decision')
    await see(authorP, 'Appeal sent for independent review.')
    assert.equal(
      (await pSend(13, 'review', { caseId: stewardCases[0].id, action: 'Restore', reason: 'Appeal upheld' })).status,
      403,
    )
    await refresh(stewardP)
    await see(stewardP, 'Independent appeal')
    assert.equal(await stewardP.getByRole('button', { name: 'Record decision' }).count(), 0)

    const backupP = await playerOn(promptBase, 14, 1200)
    await click(backupP, 'Christmas Without Money')
    await choose(backupP, 'Decision', 'Restore')
    await choose(backupP, 'Reason', 'Appeal upheld')
    await click(backupP, 'Record decision')
    await see(backupP, 'Decision recorded: Restore')
    await refresh(authorP)
    await authorP.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).waitFor()

    // 9. Loss of reviewer coverage pauses the board and blocks prompt writes (PAUSED); restoring coverage restores board.
    assert.equal((await pSend(4, 'promptConsent', { policyVersion: 1, accepted: true })).status, 200)
    const peer4P = await playerOn(promptBase, 4, 390)
    await click(peer4P, 'Christmas Without Money')
    await peer4P.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).waitFor()

    const absent = promptReviewers.pop()
    assert.equal((await pCurrent(4)).status, 'Paused')
    assert.equal((await pCurrent(4)).prompts, undefined)
    assert.equal((await pSend(4, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Cocoa' })).status, 409)
    // This tab still has the old board. A PAUSED write must fetch the new state.
    expectedStatus.set(peer4P, 409)
    await peer4P.getByRole('radio', { name: 'Cocoa' }).check()
    await click(peer4P, 'Post preset answer')
    await see(peer4P, 'Board paused')
    expectedStatus.delete(peer4P)
    assert.equal(await peer4P.getByTestId('prompt-entry-' + firstPost.contentId).count(), 0)

    promptReviewers.push(absent)
    await refresh(peer4P)
    await peer4P.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).waitFor()

    // 10. Author opts out -> prior answers disappear even if Author later opts back in.
    await refresh(authorP)
    await authorP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
    await see(authorP, 'Prompt board unavailable')
    await refresh(peer4P)
    await see(peer4P, 'No preset answers yet')
    assert.equal(await peer4P.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).count(), 0)

    await authorP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
    await see(authorP, 'No preset answers yet')
    assert.deepEqual((await pCurrent(4)).prompts, [])

    // 11. Blur and account switch clear private prompt UI state.
    assert.equal((await pSend(4, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Cocoa' })).status, 200)
    const [peerPost] = (await pCurrent(4)).prompts
    await refresh(readerP)
    await readerP.locator(`[data-testid="prompt-entry-${peerPost.contentId}"]`).waitFor()
    await readerP.getByRole('radio', { name: 'Books' }).check()
    await click(readerP, `Report answer from ${peerPost.alias}`)
    await readerP.getByRole('dialog').waitFor()
    await readerP.evaluate(() => window.dispatchEvent(new Event('blur')))
    assert.equal(await readerP.getByRole('dialog').count(), 0)
    assert.equal(await readerP.locator('.prompt-board').count(), 0)
    await delayedConceal(readerP, 'Show prompts', 'pagehide')
    assert.equal(await readerP.locator('.prompt-board').count(), 0)
    assert.ok(!(await readerP.locator('body').innerHTML()).includes(peerPost.contentId))
    await readerP.reload()
    await readerP.getByTestId('prompt-entry-' + peerPost.contentId).waitFor()
    assert.equal(await readerP.getByRole('radio', { name: 'Books' }).isChecked(), false)
    await readerP.getByRole('radio', { name: 'Books' }).check()
    await choose(readerP, 'Playing as', names[4])
    await readerP.waitForURL('**/play/4?discover#' + (await pCurrent(4)).id)
    await readerP.locator(`[data-testid="prompt-entry-${peerPost.contentId}"]`).waitFor()
    assert.equal(await readerP.getByRole('radio', { name: 'Books' }).isChecked(), false)
    assert.equal(await readerP.locator('.paper').evaluate((el, a) => (el.textContent ?? '').includes(a), readerAlias), false)
    // Switch readerP context back to Reader (2) for block & post-draw checks.
    await choose(readerP, 'Playing as', names[2])
    await readerP.waitForURL('**/play/2?discover#' + (await pCurrent(2)).id)

    await readerP.getByTestId('prompt-entry-' + peerPost.contentId).waitFor()
    await readerP.getByRole('radio', { name: 'Cocoa' }).check()
    await delayedConceal(readerP, 'Post preset answer', 'blur')
    assert.equal(await readerP.locator('.prompt-board').count(), 0)
    assert.ok(!(await readerP.locator('main').innerHTML()).includes(peerPost.contentId))

    // 12. Personal block suppresses prompt visibility in both directions.
    const readerPost = (await pCurrent(2)).prompts.find((item) => item.alias === readerAlias)
    assert.ok(readerPost)
    assert.equal((await pSend(4, 'block', { alias: readerAlias })).status, 200)
    assert.equal((await pCurrent(4)).prompts.some((item) => item.contentId === readerPost.contentId), false)
    assert.equal((await pCurrent(2)).prompts.some((item) => item.contentId === peerPost.contentId), false)
    await refresh(peer4P)
    await see(peer4P, 'Personal block active')
    assert.equal(await peer4P.locator(`[data-testid="prompt-entry-${readerPost.contentId}"]`).count(), 0)

    // 13. After draw, prompt board is removed; postcard flow completes.
    assert.equal((await pSend(0, 'lock')).status, 200)
    for (const i of [0, 1, 2, 4, 5])
      assert.equal((await pSend(i, 'ready', { preference: 'Stars', avoid: [] })).status, 200)
    assert.equal((await pSend(0, 'draw')).status, 200)
    assert.equal((await pCurrent(1)).prompts, undefined)
    await refresh(authorP)
    await see(authorP, 'Open assignment')
    assert.equal(await authorP.locator('.prompt-board').count(), 0)
    assert.equal(await authorP.locator('[data-testid^="prompt-entry-"]').count(), 0)
    assert.equal(await authorP.getByRole('button', { name: 'Post preset answer' }).count(), 0)
    await evidence(authorP, 'c11-post-draw')

    // One approved postcard reaches the correct inbox, repeat send fails (409), and acknowledgement succeeds.
    await click(authorP, 'Open assignment')
    const recipientAlias = (await (await pSend(1, 'reveal')).json())[0].recipient
    assert.notEqual(recipientAlias, authorAlias)
    await see(authorP, 'Hide assignment')
    await click(authorP, 'Send postcard')
    await see(authorP, 'Postcard sent')
    assert.equal((await pSend(1, 'send', { art: 'Stars', greeting: 'Warm wishes', version: 1 })).status, 409)
    let targetIdx
    for (const i of [0, 2, 4, 5]) if ((await pCurrent(i)).alias === recipientAlias) targetIdx = i
    assert.ok(targetIdx !== undefined)
    const targetP = await playerOn(promptBase, targetIdx, 390)
    await targetP.getByRole('link', { name: 'Postcard inbox' }).click()
    await click(targetP, 'Christmas Without Money')
    await click(targetP, 'Read postcard')
    await see(targetP, 'From your Santa')
    await click(targetP, 'Acknowledge postcard')
    await see(targetP, 'Postcard received')

    assert.equal(preconnect.readyState, 'open', 'The idle client closed before teardown')
    assert.equal(peer.readyState, 'open', 'The server lost the idle connection before teardown')
    assert.equal(peer.bytesRead + peer.bytesWritten, 0, 'The preconnect must stay unused')
  } finally {
    const closed = once(promptServer, 'close', { signal: AbortSignal.timeout(5000) })
    promptServer.close()
    promptServer.closeAllConnections()
    await closed.catch(error => { closeError = error })
    preconnect.destroy()
  }
  // Only report a shutdown failure if the journey itself succeeded.
  if (closeError) throw new Error('Closing the postcard fixture', { cause: closeError })
}
