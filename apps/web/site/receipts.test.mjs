import assert from 'node:assert/strict'
import { evidence } from './evidence.mjs'
import { genesis } from '../../../services/publisher/message.ts'
// Public Devnet transaction bytes only. Keep RPC replay out of release assets.
import transactions from './receipts.test.json' with { type: 'json' }

export async function testReceipts(session) {
  const profile = await session(9, undefined, undefined, 'skip', { account: 9 })
  await profile.getByRole('button', { name: 'Profile', exact: true }).click()
  const link = profile.getByRole('link', { name: /sample draw receipts/ })
  const context = profile.context()
  const site = new URL(profile.url()).origin
  const requests = []
  let mode = 'valid'
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url())
    if (url.origin === site) {
      const name = url.pathname.slice(1)
      assert.match(name, /^(receipts\.html|receipts\.css|reader\.js|(?:barlow|dm-sans|libre-caslon)\.woff2)$/)
      return route.fulfill({ path: 'dist/release/site/' + name })
    }
    assert.equal(url.href, 'https://api.devnet.solana.com/')
    const headers = { 'access-control-allow-origin': site, 'access-control-allow-headers': '*' }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    for (const key of ['authorization', 'cookie', 'referer']) assert.equal(await req.headerValue(key), null)
    const { id, method, params } = req.postDataJSON()
    requests.push(method)
    let result
    if (method === 'getGenesisHash') result = mode === 'wrong' ? '1'.repeat(32) : genesis
    else if (method === 'getSignatureStatuses') {
      assert.ok(transactions[params[0][0]])
      result = { value: [mode === 'absent' ? null : { confirmationStatus: 'finalized', err: null }] }
    } else {
      assert.equal(method, 'getTransaction')
      assert.ok(transactions[params[0]])
      result = { version: 0, meta: { err: null }, transaction: [transactions[params[0]], 'base64'] }
    }
    await route.fulfill({ json: { id, jsonrpc: '2.0', result }, headers })
  })

  const opened = context.waitForEvent('page')
  await link.press('Enter')
  const page = await opened
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', log => { if (log.type() === 'error') errors.push(log.text()) })
  const button = page.getByRole('button', { name: 'Check on Devnet' })
  await button.waitFor()
  assert.equal(page.url(), site + '/receipts.html')
  assert.ok(await page.evaluate(() => !opener && !document.referrer && !sessionStorage.length))
  assert.deepEqual(requests, [])
  await button.press('Enter')
  await page.getByText(/Both receipts are final/).waitFor()
  const [draw, previous, repair] = await page.locator('code').allTextContents()
  assert.match(draw, /^v1 root = [a-f0-9]{64}$/)
  assert.equal(previous, draw.replace('v1 root', 'v2 previous'))
  assert.notEqual(repair, draw.replace('v1', 'v2'))
  await evidence(page, 'draw-receipts')
  for (mode of ['wrong', 'absent']) {
    await page.getByRole('button', { name: 'Check again' }).click()
    await page.getByText(mode === 'wrong' ? /failed the publisher/ : /Couldn’t verify/).waitFor()
    assert.equal(await page.locator('code:not(:empty)').count(), 0)
    assert.equal(await page.getByRole('link', { name: /Explorer/ }).count(), 2)
  }
  assert.deepEqual(errors, [])
  await context.close()
}
