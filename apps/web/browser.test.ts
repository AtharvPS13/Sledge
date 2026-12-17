import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import example from '../../packages/contracts/fixtures/serverOnly.json' with { type: 'json' }

test('keyboard open, hide, tab loss, restore and focus never auto-open', async t => {
  const bundle = await build({ entryPoints: ['controller.ts'], platform: 'browser', bundle: true,
    write: false, globalName: 'web', metafile: true })
  assert.ok(!Object.keys(bundle.metafile.inputs).some(p => /fixtures|services|matching/.test(p)))
  const browser = await chromium.launch()
  t.after(() => browser.close())
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    const errors: string[] = [], requests: string[] = []
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', e => errors.push(e.message))
    await page.clock.install()
    let revision = example.room.revision
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body:
        '<main><button disabled>Open privately</button><button>Hide</button><p></p></main>' })
      requests.push(path)
      const open = path.endsWith('/me/open')
      if (open) revision++
      await route.fulfill({ json: { data: open ? example.letter : { ...example.room, revision },
        revision, activeVersion: 1, serverTime: example.room.joinBy } })
    })
    await page.goto('https://web.example/')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    // Independent test controls until the D1 screens are connected in C8.
    await page.addScriptTag({ content: `
      const [openButton, hideButton] = document.querySelectorAll('button')
      let current
      const c = web.createController({
        origin: location.origin, accessToken: () => 'test',
        render(view) {
          current = view.room
          openButton.disabled = !current || Boolean(view.busy)
          document.querySelector('p').textContent = view.letter?.recipient.display ?? ''
        }
      })
      openButton.onclick = () => c.act({type:'open', revision:current.revision})
      hideButton.onclick = () => c.hide()
      web.bindLifecycle(c)
      c.enter('r_lantern', 'player')
    ` })
    const open = page.getByRole('button', { name: 'Open privately' })
    const name = page.getByText(example.letter.recipient.display)
    await page.waitForSelector('button:enabled:first-child')
    const tick = page.waitForResponse(response => response.url().endsWith('/status'))
    await page.clock.fastForward(17_000)
    await tick
    assert.deepEqual(requests, ['/v1/rooms/r_lantern', '/v1/rooms/r_lantern/status'])
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await name.waitFor({ timeout: 3000 })
    await page.getByRole('button', { name: 'Hide' }).press('Enter')
    await name.waitFor({ state: 'detached' })
    for (const [loss, resume] of [['blur', 'focus'], ['pagehide', 'pageshow']]) {
      await open.press('Enter')
      await name.waitFor({ timeout: 3000 })
      await page.evaluate(type => window.dispatchEvent(new Event(type)), loss)
      assert.equal(await page.locator('p').textContent(), '')
      const before = requests.length
      await page.clock.fastForward(60_000)
      assert.equal(requests.length, before)
      await page.evaluate(type => window.dispatchEvent(new Event(type)), resume)
      await page.waitForSelector('button:enabled:first-child')
      assert.ok(requests.length > before)
      assert.equal(await page.locator('p').textContent(), '')
    }
    assert.equal(requests.filter(p => p.endsWith('/me/open')).length, 3)
    assert.deepEqual(errors, [])
    await page.close()
  }
})
