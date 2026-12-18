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
  assert.deepEqual(errors, [])
  console.log('Public directory passed')
} finally {
  await browser.close()
  server.close()
  await once(server, 'close')
}
