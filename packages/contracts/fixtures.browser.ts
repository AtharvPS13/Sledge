import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { chromium } from 'playwright'
import { view } from './fixtures.ts'

test('each view renders alone offline and clears on keyboard dismissal', async t => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const errors: string[] = []
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({ offline: true, viewport: { width, height: 800 } })
    page.on('request', () => errors.push('unexpected request'))
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    for (const file of readdirSync('fixtures')) {
      const data = view.parse(JSON.parse(readFileSync('fixtures/' + file, 'utf8')))
      // Test-only rendering sink. D1 owns the presentation gallery.
      await page.setContent('<main><h1></h1><p></p><button>Clear view</button></main>')
      await page.evaluate(({ screen, notice, letter, verification }) => {
        document.querySelector('h1')!.textContent = screen
        document.querySelector('p')!.textContent = [
          notice, letter?.kind, verification,
          ...(letter?.kind === 'open' ? [letter.verification, letter.recipient.display, ...letter.recipient.wish] : []),
        ].join(' ')
        document.querySelector('button')!.onclick = () => document.querySelector('main')!.replaceChildren()
      }, data)
      assert.equal(await page.getByRole('heading').innerText(), data.screen)
      const content = await page.locator('p').innerText()
      assert.ok(content.includes(data.notice), file)
      if (data.letter?.kind === 'open') assert.ok(content.includes(data.letter.recipient.display))
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BUTTON')
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('main').textContent(), '')
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
})
