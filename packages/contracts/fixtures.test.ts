import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { createDriver, view, type View } from './fixtures.ts'

const read = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))
const names = [
  'empty', 'wrongInbox', 'ready9of10', 'forced', 'sealing1', '8open5', '2locked8', 'left4',
  'settling2', '8stale1', '8open7', 'unchangedLocked2', 'badProof', 'rpcDown', 'hold',
  'closed', 'preview', 'blocked', 'sealed', 'checking', 'serverOnly', 'wish', 'incoming', 'expired',
]

test('each §11.3 example stands alone, covering all letter and verification tags', () => {
  assert.deepEqual(readdirSync('fixtures').sort(), names.map(n => n + '.json').sort())
  const kinds = new Set<string>(), results = new Set<string>()
  const roles = new Set<string>(), phases = new Set<string>()
  for (const name of names) {
    const raw = read(name)
    const { letter, verification, room } = view.parse(raw)
    if (room) {
      roles.add(room.role)
      phases.add(room.phase)
    }
    if (letter) kinds.add(letter.kind)
    if (letter?.kind === 'open') results.add(letter.verification)
    if (verification) results.add(verification)
    assert.doesNotMatch(JSON.stringify(raw), /@|token|password|credential|edges|witness|siblings/i)
  }
  assert.deepEqual([...kinds].sort(), ['gone', 'open', 'paused', 'sealed', 'stale'])
  assert.deepEqual([...roles].sort(), ['non-playing-host', 'participant', 'playing-host'])
  assert.deepEqual([...phases].sort(), ['active', 'closed', 'confirming', 'expired', 'hold', 'open', 'pending', 'repairing'])
  assert.deepEqual([...results].sort(), ['checking', 'historical', 'included', 'mismatch', 'serverOnly', 'unavailable'])
})

test('only the picker carries peer aliases and delivery never identifies the sender', () => {
  const picker = read('wish'), incoming = read('incoming')
  assert.ok(picker.room.roster.length)
  assert.deepEqual(picker.room.ownDraft.avoidSeatIds, [picker.room.roster[0].seat])
  assert.equal(incoming.room.incoming.version, incoming.room.activeVersion)
  assert.deepEqual(incoming.room.can, ['received'])
  assert.doesNotMatch(JSON.stringify(incoming), /giver|sender|recipient|assignmentId|roster/)
  assert.equal(view.safeParse({ ...picker, screen: 'waiting' }).success, false)
  assert.equal(view.safeParse({ ...incoming, letter: read('8open7').letter }).success, false)
})

test('the changed recipient and retained lock agree with the rehearsal across versions', () => {
  assert.deepEqual(read('ready9of10').room.summary, { active: 10, ready: 9 })
  const first = read('8open5'), next = read('8open7')
  assert.equal(first.room.self.seat, next.room.self.seat)
  assert.deepEqual([first.letter.version, next.letter.version], [1, 2])
  assert.notEqual(first.letter.recipient.seat, next.letter.recipient.seat)
  assert.equal(next.letter.needsAck, true)
  const locked = read('2locked8'), retained = read('unchangedLocked2')
  assert.equal(locked.letter.recipient.seat, first.room.self.seat)
  assert.deepEqual(locked.letter.recipient, retained.letter.recipient)
  assert.equal(locked.letter.progress, 'reserved')
  assert.equal(retained.letter.progress, 'reserved')
  assert.equal(retained.letter.needsAck, true)
  for (const name of ['rpcDown', 'checking', '8open7', 'unchangedLocked2']) {
    assert.ok(!read(name).letter.can.some((a: string) => ['reserve', 'bought', 'sent'].includes(a)))
  }
})

test('reject extra fields, complete draws, stale versions and private data outside an open view', () => {
  const open = read('8open5')
  for (const bad of [
    { ...open, edges: [] }, { ...open, room: { ...open.room, token: 'secret' } },
    { ...open, letter: { ...open.letter, version: 2 } }, [open, read('2locked8')],
    { ...open, letter: { ...open.letter, recipient: [open.letter.recipient] } },
    { ...open, room: read('ready9of10').room },
  ]) assert.equal(view.safeParse(bad).success, false)
  for (const name of ['ready9of10', 'forced', 'sealing1', 'left4', 'settling2', '8stale1',
    'badProof', 'hold', 'closed', 'preview', 'blocked', 'sealed', 'expired', 'wrongInbox', 'empty']) {
    const safe = read(name)
    assert.doesNotMatch(JSON.stringify(safe), /recipient|assignmentId|wish|ownDraft|roster/)
    assert.equal(view.safeParse({ ...safe, letter: open.letter }).success, false, name)
  }
})

test('aborted failures stay silent, current failures reach the gallery', async () => {
  const pending = Promise.withResolvers<never>()
  const driver = createDriver(() => {}, () => pending.promise)
  const late = driver.onIntent('open')
  driver.show(read('empty'))
  pending.reject(new Error('offline'))
  await late
  await assert.rejects(driver.onIntent('retry'), /offline/)
})

test('a late open cannot overwrite a revision, session change, hide or newer request', async () => {
  for (const replacement of ['8open7', 'settling2', 'empty', 'sealed', '8stale1']) {
    const rendered: View[] = []
    const pending = Promise.withResolvers<unknown>()
    let aborted = false
    const driver = createDriver(v => rendered.push(v), (action, signal) => {
      if (action === 'retry') return read(replacement)
      assert.equal(action, 'open')
      signal.onabort = () => { aborted = true }
      return pending.promise
    })
    driver.show(read('sealed'))
    const late = driver.onIntent('open')
    if (replacement === '8stale1') await driver.onIntent('retry')
    else driver.show(read(replacement))
    assert.ok(aborted)
    pending.resolve(read('8open5'))
    await late
    assert.deepEqual(rendered, [read('sealed'), read(replacement)])
  }
})
