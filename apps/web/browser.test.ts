import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import example from '../../packages/contracts/fixtures/serverOnly.json' with { type: 'json' }
import anchored from '../../packages/contracts/fixtures/checking.json' with { type: 'json' }
import { encodeRecord } from '../../packages/verification/index.ts'
import { handle, vector } from '../../packages/verification/vectors.ts'

test('only verified current private evidence enables the keyboard reservation control', async t => {
  const { job, witnesses } = vector(t, 1)
  const w = witnesses[0], signature = '1'.repeat(64)
  const pins = { ...anchored.room.pins, handle }
  const room = { ...anchored.room, pins, self: { ...anchored.room.self, seat: w.giver } }
  const letter = { ...anchored.letter, recipient: { ...anchored.letter.recipient, seat: w.receiver },
    progress: 'acknowledged', needsAck: false, can: ['hide','check'] }
  const bundle = await build({ entryPoints: ['controller.ts'], platform: 'browser', bundle: true,
    write: false, globalName: 'web' })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    let revision = room.revision
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html',
        body: '<button disabled>Open</button><button disabled>Check</button><button disabled>Protect</button>' })
      if (path.endsWith('/open')) revision++
      const data = path.endsWith('/open') ? letter : path.endsWith('/receipt') ? { ...w, signature } : { ...room, revision }
      await route.fulfill({ json: { data, revision, activeVersion: 1, serverTime: room.joinBy } })
    })
    await page.goto('https://web.example/')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const trusted = { pins, roster: witnesses.map(row => row.giver),
      memo: { ...pins, signature, record: encodeRecord(job), finalized: true, success: true } }
    await page.addScriptTag({ content: `
      const [reveal, check, protect] = document.querySelectorAll('button')
      const trust = ${JSON.stringify(trusted)}
      let current
      const c = web.createController({origin: location.origin, accessToken: () => 'synthetic',
        proof: () => ({ ...trust, readMemo: async () => trust.memo }),
        render(view) {
          current = view
          reveal.disabled = !view.room
          check.disabled = !view.letter
          protect.disabled = !view.letter?.can.includes('reserve')
        }
      })
      reveal.onclick = () => c.act({type:'open',revision:current.room.revision})
      check.onclick = () => c.act({type:'check',revision:current.room.revision,
        assignmentId:current.letter.assignmentId,version:current.letter.version})
      c.enter('${room.id}', 'player')
    ` })
    await page.waitForSelector('button:first-child:enabled')
    await page.getByText('Open').press('Enter')
    await page.waitForSelector('button:nth-child(2):enabled')
    assert.ok(await page.getByText('Protect').isDisabled())
    await page.getByText('Check').press('Enter')
    await page.waitForSelector('button:last-of-type:enabled', { timeout: 4000 })
    assert.deepEqual(errors, [])
    await page.close()
  }
})

test('keyboard reveal stays private across focus changes and a purchase conflict clears controls', async t => {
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
    let held = false
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body:
        '<main><button disabled>Open privately</button><button>Hide</button><button hidden>Confirm letter</button><button hidden>Protect gift</button><p></p><output></output></main>' })
      requests.push(path)
      const open = path.endsWith('/me/open')
      if (path.endsWith('/me/ack')) return route.fulfill({ json: {
        revision: ++revision, activeVersion: 1, serverTime: example.room.joinBy,
        data: { ...example.letter, progress: 'acknowledged', needsAck: false, can: ['hide','reserve'] },
      } })
      if (path.endsWith('/me/reserve')) {
        held = true
        revision++
        return route.fulfill({ status: 409, json: {
          error: { code: 'PAUSED', action: 'refresh' }, requestId: 'conflict',
        } })
      }
      if (open) revision++
      const room = held ? { ...example.room, phase: 'hold', can: ['report'] } : example.room
      await route.fulfill({ json: { data: open ? example.letter : { ...room, revision },
        revision, activeVersion: 1, serverTime: example.room.joinBy } })
    })
    await page.goto('https://web.example/')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    // Independent test controls until the D1 screens are connected in C8.
    await page.addScriptTag({ content: `
      const [openButton, hideButton, ack, reserve] = document.querySelectorAll('button')
      let current, letter
      const c = web.createController({
        origin: location.origin, accessToken: () => 'test',
        render(view) {
          current = view.room
          letter = view.letter
          openButton.disabled = !current?.can.includes('open') || Boolean(view.busy)
          ack.hidden = !letter?.can.includes('ack')
          reserve.hidden = !letter?.can.includes('reserve')
          document.querySelector('output').textContent = current?.phase ?? ''
          document.querySelector('p').textContent = view.letter?.recipient.display ?? ''
        }
      })
      openButton.onclick = () => c.act({type:'open', revision:current.revision})
      hideButton.onclick = () => c.hide()
      const advance = type => c.act({type, revision:current.revision, version:letter.version, assignmentId:letter.assignmentId})
      ack.onclick = () => advance('ack')
      reserve.onclick = () => advance('reserve')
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
    await open.press('Enter')
    await page.getByRole('button', { name: 'Confirm letter' }).press('Enter', { timeout: 3000 })
    await page.getByRole('button', { name: 'Protect gift' }).press('Enter', { timeout: 3000 })
    await page.getByText('hold', { exact: true }).waitFor({ timeout: 3000 })
    assert.equal(await page.locator('p').textContent(), '')
    assert.equal(await page.getByRole('button', { name: 'Protect gift' }).count(), 0)
    assert.ok(errors.every(message => /^Failed to load resource: .*409/.test(message)))
    await page.close()
  }
})
