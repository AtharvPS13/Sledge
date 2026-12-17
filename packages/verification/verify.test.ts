import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { encodeRecord } from './index.ts'
import { bytes, handle, id, vector, zero } from './vectors.ts'
import { verifyReceipt, type Binding, type FinalizedMemo } from './verify.ts'

const network = {
  network: 'devnet', genesis: '1'.repeat(32), publisher: '1'.repeat(31) + '2',
  program: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
} as const

function cases(t: TestContext) {
  const tests: { label: string, value: unknown, expected: Binding, memo: FinalizedMemo | 'mismatch' | null,
    result: string }[] = []
  const draws = [vector(t, 1), vector(t, 2)]
  for (const { job, witnesses } of draws) {
    const signature = '1'.repeat(63) + job.version
    const memo = { ...network, signature, record: encodeRecord(job), finalized: true, success: true }
    const roster = witnesses.map(w => w.giver).reverse()
    for (const w of witnesses) {
      const value = { ...w, signature }
      const expected = { pins: { ...network, handle }, mode: w.mode, self: w.giver,
        recipient: w.receiver, version: job.version, currentVersion: job.version, roster,
        previousRoot: job.previousRoot }
      function add(label: string, result: string, patch = {}) {
        tests.push({ label: job.version + '/' + w.index + ' ' + label, result, value, expected, memo, ...patch })
      }
      add('original', 'included')
      const receiver = id(bytes(w.receiver)[15] + 1)
      add('altered recipient', 'mismatch', { value: { ...value, receiver } })
      add('altered opening and display', 'mismatch',
        { value: { ...value, receiver }, expected: { ...expected, recipient: receiver } })
      add('sibling order', 'mismatch', { value: { ...value, siblings: w.siblings.toReversed() } })
      add('direction', 'mismatch', { value: { ...value, index: w.index ^ 1 } })
      if (job.version === 1) {
        add('historical', 'historical', { expected: { ...expected, currentVersion: 2 } })
        add('old proof against revised root', 'mismatch',
          { memo: { ...memo, record: encodeRecord({ ...job, root: draws[1].job.root }) } })
      }
      if (w.index !== 0) continue
      for (const [field, change] of Object.entries({
        format: 'OTHER', mode: 'server-only', handle: id(50), version: 3, giver: id(7),
        salt: zero, siblings: [...w.siblings, zero], index: roster.length, root: zero,
        previousRoot: w.version === 1 ? w.root : zero, signature: '1'.repeat(63) + '3', extra: true,
      })) add('receipt ' + field, 'mismatch', { value: { ...value, [field]: change } })
      for (const [field, change] of Object.entries({
        self: id(2), recipient: id(7), roster: roster.slice(0, -1), mode: 'server-only',
        version: 3, currentVersion: 0, previousRoot: w.root, root: zero,
        pins: { ...expected.pins, handle: id(7) },
      })) add('binding ' + field, 'mismatch', { expected: { ...expected, [field]: change } })
      for (const [field, change] of Object.entries({
        network: 'mainnet', genesis: '2'.repeat(32), publisher: '3'.repeat(32), program: '4'.repeat(32),
        signature: '1'.repeat(63) + '3', record: memo.record + ' ', success: false,
      })) add('observation ' + field, 'mismatch', { memo: { ...memo, [field]: change } })
      add('duplicate roster', 'mismatch', { expected: { ...expected, roster: [...roster, w.giver] } })
      add('unavailable', 'unavailable', { memo: null })
      add('invalid transaction', 'mismatch', { memo: 'mismatch' })
      add('pending', 'unavailable', { memo: { ...memo, finalized: false } })
    }
  }
  return tests
}

test('Node Web Crypto checks both draws, mutations and historical evidence', async t => {
  for (const { label, value, expected, memo, result } of cases(t)) {
    const actual = await verifyReceipt(value, expected, async () => memo)
    assert.equal(actual, result, label)
  }
})

test('only the signature crosses the reader boundary and outages cannot authorize', async t => {
  const { value, expected, memo } = cases(t)[0]
  const calls: unknown[][] = []
  const actual = await verifyReceipt(value, expected, async (...args) => {
    calls.push(args)
    throw new Error('offline')
  })
  assert.ok(memo && memo !== 'mismatch')
  assert.deepEqual(calls, [[memo.signature]])
  assert.equal(actual, 'unavailable')
  await verifyReceipt({ ...value as object, salt: zero }, expected, async (...args) => {
    calls.push(args)
    return memo
  })
  assert.equal(calls.length, 1)
})

declare const Sledge: { verifyReceipt: typeof verifyReceipt }

test('Chromium runs the same corpus in a secure context without external requests', async t => {
  const items = cases(t)
  const bundle = await build({ entryPoints: ['verify.ts'], bundle: true, platform: 'browser',
    globalName: 'Sledge', write: false })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const unexpected: string[] = []
  page.on('pageerror', () => unexpected.push('page error'))
  page.on('console', () => unexpected.push('console output'))
  await page.route('**/*', route => {
    if (route.request().url() === 'https://localhost/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    unexpected.push('request')
    return route.abort()
  })
  await page.goto('https://localhost/')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const results = await page.evaluate(async entries => {
    return Promise.all(entries.map(({ value, expected, memo }) =>
      Sledge.verifyReceipt(value, expected, async () => memo)))
  }, items)
  items.forEach(({ label, result }, i) => assert.equal(results[i], result, label))
  assert.deepEqual(unexpected, [])
})

test('local verifier reads private input on stdin and prints only the verdict', t => {
  const dir = mkdtempSync(join(tmpdir(), 'sledge-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const binding = join(dir, 'binding.json')
  const evidence = join(dir, 'memo.json')
  const { value, expected, memo } = cases(t)[0]
  writeFileSync(binding, JSON.stringify(expected))
  writeFileSync(evidence, JSON.stringify(memo))
  for (const input of [JSON.stringify(value), 'invalid private input']) {
    const child = spawnSync(process.execPath, ['local.ts', binding, evidence], { input, encoding: 'utf8' })
    assert.equal(child.stderr, '')
    assert.equal(child.stdout, input.startsWith('{') ? 'included\n' : 'mismatch\n')
    assert.equal(child.status, input.startsWith('{') ? 0 : 1)
  }
})
