import assert from 'node:assert/strict'
import { evidence } from './evidence.mjs'

async function checkForcedColours(page, control) {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  assert.ok(await control.evaluate(el => {
    const style = getComputedStyle(el)
    return matchMedia('(forced-colors: active)').matches && style.forcedColorAdjust === 'auto' &&
      style.visibility === 'visible' && (!el.matches(':focus-visible') || style.outlineStyle !== 'none')
  }))
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
}

export async function testLiveries(session) {
  const provider = { account: 9 }
  const page = await session(9, undefined, undefined, 'skip', provider)
  const button = name => page.getByRole('button', { name, exact: true })
  const choice = name => page.getByRole('radio', { name, exact: true })
  const original = choice('First Light')
  const morning = choice('Snowlight')
  const evening = choice('Pine and cranberry')
  const reset = button('Reset colours')
  const paper = () => page.locator('.account-page').evaluate(el => getComputedStyle(el).backgroundColor)
  const header = () => page.locator('.rail-header').evaluate(el => getComputedStyle(el).backgroundColor)
  const requests = []
  const track = req => requests.push(req.method())
  const board = () => page.locator('.departures').evaluate(el => {
    const style = getComputedStyle(el)
    return [style.backgroundColor, style.color]
  })
  const firstLight = ['rgb(236, 245, 255)', 'rgb(20, 46, 89)']
  assert.deepEqual(await board(), firstLight)
  await button('Profile').click()
  await page.getByRole('group', { name: 'Station colours' }).waitFor()
  const initial = await paper()
  const base = await header()
  const routes = await page.getByRole('navigation').innerText()
  const colours = new Set([base])
  assert.ok(await original.isChecked())
  assert.ok(await reset.isDisabled())
  assert.equal(await reset.getAttribute('data-action'), 'secondary')
  assert.equal(await reset.evaluate(el => getComputedStyle(el, '::after').display), 'none')
  assert.equal(await page.locator('.liveries svg').count(), 3)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await evidence(page, 'livery-first-light')
  await checkForcedColours(page, reset)

  for (const [radio, name] of [[morning, 'snowlight'], [evening, 'pine']]) {
    page.on('request', track)
    await original.focus()
    await original.press(name === 'snowlight' ? 'ArrowRight' : 'ArrowLeft')
    assert.ok(await radio.isChecked())
    assert.notEqual(await reset.evaluate(el => getComputedStyle(el, '::after').display), 'none')
    assert.ok(await radio.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'))
    assert.notEqual(await paper(), initial)
    const colour = await header()
    assert.ok(!colours.has(colour))
    colours.add(colour)
    assert.equal(await page.getByRole('navigation').innerText(), routes)
    assert.equal(await page.getByRole('dialog').count(), 0)
    assert.equal(await page.locator('.liveries').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
    assert.ok(await page.evaluate(() => !localStorage.length && !sessionStorage.length))
    await checkForcedColours(page, radio)
    assert.deepEqual(requests, [])
    page.off('request', track)
    await evidence(page, 'livery-' + name)

    // Palette changes must leave the draft, validation, warning and permission checks intact.
    await button('Create').click()
    assert.equal(await header(), colour)
    assert.equal(await page.getByLabel('Room name').inputValue(), 'Winter gift club')
    await page.getByLabel('Room name').fill('')
    await button('Review terms').click()
    await page.getByText('Enter a name for the exchange.').waitFor()
    await checkForcedColours(page, page.getByRole('alert'))
    await evidence(page, 'livery-' + name + '-error')
    await button('Profile').click()
    await page.getByRole('dialog', { name: 'Leave this draft?' }).waitFor()
    await checkForcedColours(page, button('Discard draft'))
    await evidence(page, 'livery-' + name + '-warning')
    await button('Discard draft').click()
    assert.ok(await radio.isChecked())
    await reset.press('Enter')
    assert.ok(await original.isChecked())
    assert.ok(await original.evaluate(el => el.matches(':focus-visible')))
    assert.equal(await header(), base)
    assert.equal(await paper(), initial)
  }

  await evening.check()
  provider.account = 10
  await button('Switch account').click()
  await button('Skip for now').click()
  await button('Profile').click()
  assert.ok(await original.isChecked())
  assert.equal(await header(), base)
  assert.doesNotMatch(await page.locator('main').innerText(), /r•••/)
  await morning.check()
  await page.reload()
  await button('Sign in').click()
  await button('Skip for now').click()
  await button('Profile').click()
  assert.ok(await original.isChecked())
  assert.equal(await header(), base)
  await button('Home').click()
  assert.deepEqual(await board(), firstLight)
  await page.context().close()
}
