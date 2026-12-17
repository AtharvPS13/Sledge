import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import example from '../../packages/contracts/fixtures/serverOnly.json' with { type: 'json' }
import picker from '../../packages/contracts/fixtures/wish.json' with { type: 'json' }
import anchored from '../../packages/contracts/fixtures/checking.json' with { type: 'json' }
import { createController, pollDelay, type View } from './controller.ts'

const { room, letter } = example
const base = 'https://api.example/v1/rooms/' + room.id
const envelope = (data: unknown, revision = room.revision, activeVersion: number | null = 1) =>
  ({ data, revision, activeVersion, serverTime: room.joinBy })
const opened = envelope(letter, 15)
const current = { ...room, revision: 15 }
const changed = { ...room, revision: 16, activeVersion: 2 }
const open = { type: 'open', revision: 14 } as const

function harness(t: TestContext) {
  const calls: Request[] = [], views: View[] = []
  const replies: unknown[] = []
  let token: string | undefined = 'first'
  const controller = createController({
    origin: 'https://api.example', accessToken: () => token, render: view => views.push(view),
    send: async req => {
      calls.push(req)
      const value = await replies.shift()
      return value instanceof Response ? value : Response.json(value)
    },
  })
  t.after(controller.dispose)
  return { controller, calls, views, replies, last: () => views.at(-1)!,
    token: (value?: string) => { token = value } }
}

test('polls only status, rechecks before opening and before rendering, clears on a new revision', async t => {
  const { controller: c, calls, replies, last } = harness(t)
  replies.push(envelope(room), envelope(room), envelope(room), opened, envelope(current, 15),
    envelope(current, 15), envelope(changed, 16, 2), envelope(changed, 16, 2))
  await c.enter(room.id, 'player')
  await c.poll()
  assert.equal(last().letter, undefined)
  await c.act(open)
  assert.deepEqual(last().letter, letter)
  await c.poll()
  assert.deepEqual(last().letter, letter)
  await c.poll()
  assert.equal(last().letter, undefined)
  assert.equal(last().room?.activeVersion, 2)
  assert.deepEqual(calls.map(r => r.url.slice(base.length)), ['', '/status', '/status', '/me/open', '', '/status', '/status', ''])
  assert.deepEqual(await calls[3].json(), { version: 1 })
  assert.equal(calls[3].headers.get('if-match'), '"14"')
  for (const request of calls) {
    assert.equal(request.headers.get('authorization'), 'Bearer first')
    assert.equal(request.redirect, 'error')
    assert.equal(request.cache, 'no-store')
    assert.equal(request.credentials, 'omit')
  }
})

for (const event of ['hide', 'account', 'role', 'sign-out', 'dispose', 'focus', 'revision']) {
  test('ignores an open that finishes after ' + event, async t => {
    const { controller: c, calls, views, replies, token } = harness(t)
    const late = Promise.withResolvers<unknown>()
    replies.push(envelope(room), envelope(room), late.promise)
    await c.enter(room.id, 'player')
    const opening = c.act(open)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.at(-1)?.url, base + '/me/open')
    replies.push(envelope(event === 'role' ? { ...room, role: 'playing-host', can: ['close'] } : room))
    if (event === 'hide') c.hide()
    if (event === 'dispose') c.dispose()
    if (event === 'sign-out') token()
    if (event === 'account') { token('second'); await c.enter(room.id, 'player') }
    if (event === 'role') await c.enter(room.id, 'host')
    if (event === 'focus') await c.refresh()
    if (event === 'revision') await c.revision(16)
    if (event !== 'sign-out') assert.ok(calls[2].signal.aborted)
    late.resolve(opened)
    await opening
    assert.ok(views.every(v => !v.letter))
    assert.equal(calls.filter(r => r.method === 'POST').length, 1)
    if (event === 'account') assert.equal(calls.at(-1)?.headers.get('authorization'), 'Bearer second')
    if (event === 'revision') assert.equal(views.at(-1)?.room, undefined)
  })
}

test('an unexpected version, seat change, extra data, or failed revalidation never reveals a recipient', async t => {
  for (const response of [
    envelope({ ...letter, version: 2 }, 15, 2), envelope({ ...letter, edges: [] }, 15),
    envelope({ ...letter, verification: 'included' }, 15), envelope(letter, 13), opened,
  ]) {
    const { controller: c, replies, views } = harness(t)
    replies.push(envelope(room), envelope(room), response,
      envelope({ ...current, self: { ...room.self, seat: 'other' } }, 15))
    await c.enter(room.id, 'player')
    await c.act(open)
    assert.ok(views.every(v => !v.letter))
    assert.ok(views.at(-1)?.error)
    c.dispose()
  }
})

test('preflight rejects changed revisions, and conflicts refetch without replaying the open', async t => {
  const { controller: c, calls, replies, last } = harness(t)
  const newer = envelope(changed, 16, 2)
  replies.push(envelope(room), newer, newer)
  await c.enter(room.id, 'player')
  await c.act(open)
  assert.ok(calls.every(r => r.method === 'GET'))
  assert.equal(last().room?.revision, 16)
  replies.push(newer, Response.json({ error: { code: 'STALE', action: 'refresh' }, requestId: 'x' }, { status: 409 }), newer)
  await c.act({ type: 'open', revision: 16 })
  assert.equal(last().error, 'STALE')
  assert.equal(calls.at(-1)?.url, base)
  assert.equal(calls.filter(r => r.method === 'POST').length, 1)
})

test('save, ready, freeze and draw send just the selected fields and explicit consent', async t => {
  const { controller: c, replies, calls, last } = harness(t)
  const draft = picker.room.ownDraft
  const start = { ...picker.room, can: ['ready', 'saveCard'] }
  const saved = { ...start, revision: 5 }
  const ready = { ...saved, revision: 6, self: { ...saved.self, ready: true } }
  const owner = { ...start, role: 'non-playing-host', self: { seat: null, ready: false, notice: null },
    roster: undefined, ownDraft: undefined, can: ['freeze'] }
  const frozen = { ...owner, phase: 'confirming', epoch: 1, revision: 5, can: ['draw'], summary: { active: 4, ready: 4 } }
  const pending = { ...frozen, phase: 'pending', revision: 6, can: [] }
  replies.push(...[start,start,saved,saved,ready,owner,owner,frozen,frozen,pending].map(r => envelope(r, r.revision, null)))
  await c.enter(start.id, 'player')
  await c.act({ type: 'saveCard', revision: 4, draft: { ...draft, ...{ giver: 'extra' } } })
  await c.act({ type: 'ready', revision: 5, consent: true })
  assert.equal(last().room?.self.ready, true)
  await c.enter(start.id, 'host')
  await c.act({ type: 'freeze', revision: 4 })
  await c.act({ type: 'draw', revision: 5 })
  assert.equal(last().room?.phase, 'pending')
  const writes = calls.filter(r => r.method !== 'GET')
  assert.deepEqual(writes.map(r => [r.method,r.url.split(start.id)[1],r.headers.get('if-match')]), [
    ['PUT','/me/card','"4"'], ['POST','/me/ready','"5"'], ['POST','/freeze','"4"'], ['POST','/draw','"5"'],
  ])
  assert.deepEqual(await Promise.all(writes.map(r => r.json())), [
    { ...draft, rosterEpoch: 0 }, { rosterEpoch: 0, consent: true }, { epoch: 0 }, { epoch: 1 },
  ])
  const keys = writes.map(r => r.headers.get('idempotency-key'))
  assert.equal(new Set(keys).size, 4)
  for (const key of keys) assert.match(key!, /^[a-f0-9-]{36}$/)
})

test('a playing host must switch to a separate player view before opening', async t => {
  const { controller: c, replies, calls, last } = harness(t)
  const host = { ...room, role: 'playing-host', can: ['close'], readiness: [] }
  replies.push(envelope(host), envelope(host), envelope(host), opened, envelope({ ...host, revision: 15 }, 15))
  await c.enter(room.id, 'host')
  await c.act(open)
  assert.equal(calls.length, 1)
  await c.enter(room.id, 'player')
  assert.equal(last().room?.role, 'participant')
  assert.ok(!('readiness' in last().room!))
  await c.act(open)
  assert.deepEqual(last().letter, letter)
})

test('focused polling uses jitter, bounded fast settlement polling and backoff', () => {
  for (const phase of ['pending','repairing'] as const) {
    const fast = pollDelay(phase, 59_999)
    assert.ok(fast >= 3000 && fast <= 5000)
    assert.equal(pollDelay(phase, 60_000), 30_000)
  }
  const normal = pollDelay('active', 0)
  assert.ok(normal >= 14000 && normal <= 16000)
})

test('a playing host loads only their own draft and retries a transient save with the same key', async t => {
  const { controller: c, calls, replies, last } = harness(t)
  const { roster, ownDraft, ...fields } = picker.room
  const host = { ...fields, role: 'playing-host', can: ['freeze'],
    readiness: roster.map(r => ({ ...r, ready: true })) }
  const first = envelope(host, 4, null)
  const own = { ...ownDraft, rosterEpoch: 0 }
  replies.push(first, own, first, Response.json({ error: { code: 'RETRY', action: 'retry' }, requestId: 'y' },
    { status: 503 }), envelope({ ...host, revision: 5 }, 5, null), own)
  await c.enter(host.id, 'player')
  const view = last().room
  assert.ok(view?.role === 'participant')
  assert.deepEqual(view.roster, roster)
  assert.deepEqual(view.ownDraft, ownDraft)
  await c.act({ type: 'saveCard', revision: 4, draft: ownDraft })
  assert.equal(last().room?.revision, 5)
  assert.equal(calls[3].headers.get('idempotency-key'), calls[4].headers.get('idempotency-key'))
  assert.equal(await calls[3].text(), await calls[4].text())
})

test('changing from player to host projection at the same version invalidates an in-flight open', async t => {
  const { controller: c, replies, calls, views } = harness(t)
  const host = { ...room, role: 'playing-host', can: ['close'] }
  replies.push(envelope(room), envelope(host), opened, envelope({ ...host, revision: 15 }, 15))
  await c.enter(room.id, 'player')
  await c.act(open)
  assert.ok(views.every(v => !v.letter))
  assert.ok(calls.every(r => r.method === 'GET'))
})

test('a pending proof stays checking and cannot authorize a purchase or show a server-only badge', async t => {
  const { controller: c, replies, last } = harness(t)
  const initial = envelope(anchored.room)
  replies.push(initial, initial, envelope({ ...anchored.letter, can: ['check', 'hide', 'bought'] }, 15),
    envelope({ ...anchored.room, revision: 15 }, 15))
  await c.enter(anchored.room.id, 'player')
  await c.act(open)
  assert.equal(last().letter?.verification, 'checking')
  assert.deepEqual(last().letter?.can, ['check', 'hide'])
})

test('a focus refresh cannot replace the player seat until the shell explicitly switches context', async t => {
  const { controller: c, replies, last } = harness(t)
  const different = envelope({ ...room, self: { ...room.self, seat: 'other' } })
  replies.push(envelope(room), different, different)
  await c.enter(room.id, 'player')
  c.suspend()
  await c.resume()
  assert.deepEqual(last(), { error: 'STALE' })
  await c.enter(room.id, 'player')
  assert.equal(last().room?.self.seat, 'other')
})
