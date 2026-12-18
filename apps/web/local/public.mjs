import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { start } from './server.ts'
const server = await start(0)
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
const errors = []
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const see = (p, text) => p.getByText(text, { exact: true }).first().waitFor()
async function player(i) {
  const page = await browser.newPage({ viewport: { width: i ? 375 : 1200, height: 850 } })
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => errors.push(e.name))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.type())
  })
  await page.goto(base + '/play/' + i)
  await page.getByRole('link', { name: 'Discover' }).click()
  return page
}
const local = { 'x-sledge-local': '1' }
async function api(i, body) {
  const headers = { ...local, 'content-type': 'application/json' }
  if (i !== null)
    headers.authorization =
      'Bearer ' + (await (await fetch(base + '/session/' + i, { method: 'POST', headers: local })).text())
  return fetch(base + '/v1/postcards', { method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body) })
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
  await guest.getByLabel('Interest').selectOption('Indie')
  await see(guest, 'No rooms found')
  await guest.getByLabel('Interest').selectOption('Books')
  await click(guest, 'The Midnight Readers')
  await guest.reload()
  await see(guest, '₹0 · In-app postcards only')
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
  await guest.reload()
  await guest.getByText('Safety and help', { exact: true }).click()
  const alias = (await current(2)).alias
  await guest.getByLabel('Room alias to report').selectOption(alias)
  await click(guest, 'Hide and block')
  await see(guest, 'Hidden')
  await click(guest, 'Report privately')
  await see(guest, 'Report recorded')
  const [incident] = (await current(13)).cases
  assert.equal(incident.alias, alias)
  assert.equal((await current(0)).cases, undefined)
  assert.ok(!JSON.stringify(incident).includes(pending))
  const decision = { caseId: incident.id, action: 'Suspend', reason: 'Safety' }
  assert.equal((await send(0, 'review', decision)).status, 403)
  assert.equal((await send(13, 'review', decision)).status, 200)
  assert.equal((await current(0)).status, 'Paused')
  assert.equal((await send(2, 'appeal', { caseId: incident.id })).status, 200)
  assert.equal((await send(13, 'review', { ...decision, action: 'Restore' })).status, 403)
  assert.equal((await send(14, 'review', { ...decision, action: 'Restore' })).status, 200)
  assert.equal((await current(0)).status, 'Full')
  assert.deepEqual(errors, [])
  console.log('Public directory passed')
} finally {
  await browser.close()
  server.close()
  await once(server, 'close')
}
