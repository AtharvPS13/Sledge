import assert from 'node:assert/strict'
import AxeBuilder from '@axe-core/playwright'

export async function choose(page, label, option) {
  await page.getByRole('combobox', { name: label, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

// Only use on synthetic browser rehearsals with the release build or loopback pilot.
export async function evidence(page, name) {
  const original = page.viewportSize()
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 })
    await page.evaluate(() => document.fonts.ready)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} at ${width}`)
    if (width === 390 || width === 1440) {
      const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      assert.deepEqual(report.violations.map(v => [v.id, v.nodes.map(n => [
        n.target, ...n.any.filter(check => check.id === 'color-contrast').map(check => check.data?.contrastRatio),
      ])]), [], `${name} at ${width}`)
      const modal = await page.locator('dialog[open]').count()
      await page.screenshot({ path: `test-results/alpine/${name}-${width}.png`, fullPage: !modal, animations: 'disabled' })
    }
  }
  await page.evaluate(() => { document.documentElement.style.zoom = '200%' })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} zoom`)
  await page.evaluate(() => { document.documentElement.style.zoom = '' })
  await page.setViewportSize(original)
}
