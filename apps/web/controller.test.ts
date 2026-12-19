import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import example from '../../packages/contracts/fixtures/serverOnly.json' with { type: 'json' }
import picker from '../../packages/contracts/fixtures/wish.json' with { type: 'json' }
import anchored from '../../packages/contracts/fixtures/checking.json' with { type: 'json' }
import { createController, pollDelay, type View } from './controller.ts'
import { encodeRecord } from '../../packages/verification/index.ts'
import { handle, vector } from '../../packages/verification/vectors.ts'

const { room, letter } = example
const base = 'https://api.example/v1/rooms/' + room.id
const envelope = (data: unknown, revision = room.revision, activeVersion: number | null = 1) =>
  ({ data, revision, activeVersion, serverTime: room.joinBy })
const opened = envelope(letter, 15)
const current = { ...room, revision: 15 }
const changed = { ...room, revision: 16, activeVersion: 2 }
const open = { type: 'open', revision: 14 } as const

function harness(t: TestContext, proof?: Parameters<typeof createController>[0]['proof']) {
  const calls: Request[] = [], views: View[] = []
  const replies: unknown[] = []
  let token: string | undefined = 'first'
  const controller = createController({
    origin: 'https://api.example', accessToken: () => token, render: view => views.push(view), proof,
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

test('a changed roster cancels confirmation; an infeasible draw refreshes without replay', async t => {
  const { controller: c, calls, replies, last } = harness(t)
  const first = { ...picker.room, phase: 'confirming', can: ['ready'] }
  const revised = { ...first, epoch: 1, revision: 5 }
  const next = envelope(revised, 5, null)
  replies.push(envelope(first, 4, null), next, next)
  await c.enter(first.id, 'player')
  await c.act({ type: 'ready', revision: 4, consent: true })
  assert.equal(last().error, 'STALE')
  assert.equal(last().rosterChanged, true)
  assert.equal(calls.filter(r => r.method !== 'GET').length, 0)
  const host = envelope({ ...revised, role: 'non-playing-host', roster: undefined, ownDraft: undefined,
    self: { seat: null, ready: false, notice: null }, can: ['draw'], summary: { active: 4, ready: 4 } }, 5, null)
  replies.push(host, host, Response.json({ error: { code: 'INFEASIBLE', action: 'edit' }, requestId: 'x' },
    { status: 422 }), host)
  await c.enter(first.id, 'host')
  await c.act({ type: 'draw', revision: 5 })
  assert.equal(last().room?.phase, 'confirming')
  assert.equal(last().error, 'INFEASIBLE')
  assert.equal(calls.filter(r => r.method === 'POST').length, 1)
  replies.push(host, Response.json({ error: { code: 'RETRY', action: 'retry' }, requestId: 'y' },
    { status: 503 }))
  await c.act({ type: 'draw', revision: 5 })
  assert.equal(last().error, 'RETRY')
  assert.equal(calls.filter(r => r.method === 'POST').length, 2)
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

test('a receipt binding cannot change during the final room read or a later refresh', async t => {
  for (const changed of [
    { ...anchored.room, pins: { ...anchored.room.pins, publisher: '3'.repeat(43) } },
    { ...room, id: anchored.room.id },
  ]) {
    const { controller: c, replies, views, last } = harness(t)
    const initial = envelope(anchored.room)
    const replacement = envelope({ ...changed, revision: 15 }, 15)
    replies.push(initial, initial, envelope(anchored.letter, 15), replacement, replacement)
    await c.enter(anchored.room.id, 'player')
    await c.act(open)
    assert.equal(last().verification, 'mismatch')
    await c.refresh()
    assert.equal(last().verification, 'mismatch')
    assert.ok(views.every(v => !v.letter && v.room?.mode !== 'server-only'))
  }
})

test('the final read must still allow opening, including after a delayed reply', async t => {
  for (const next of [{ ...current, can: ['report'] }, { ...current, phase: 'hold', can: ['report'] }, changed]) {
    const { controller: c, replies, views, last } = harness(t)
    const late = Promise.withResolvers<unknown>()
    replies.push(envelope(room), envelope(room), opened, late.promise)
    await c.enter(room.id, 'player')
    const pending = c.act(open)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(last().busy, 'open')
    late.resolve(envelope(next, next.revision, next.activeVersion))
    await pending
    assert.ok(views.every(v => !v.letter))
    assert.equal(last().error, 'STALE')
  }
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

const at = (revision: number) => envelope({ ...room, revision, can: ['open','report','leave'] }, revision)
const edge = { assignmentId: letter.assignmentId, version: 1 }
const acknowledged = { ...letter, progress: 'acknowledged', needsAck: false, can: ['reserve', 'hide'] }
const reserved = { ...acknowledged, progress: 'reserved', can: ['bought', 'hide'] }

async function privateView(t: TestContext, initial = acknowledged) {
  const h = harness(t)
  h.replies.push(at(14), at(14), envelope(initial, 15), at(15))
  await h.controller.enter(room.id, 'player')
  await h.controller.act(open)
  return h
}

test('ack, reserve, bought and sent use the current private edge and wait for a durable reply', async t => {
  const { controller: c, replies, calls, last } = await privateView(t, letter)
  const steps = [
    ['ack', acknowledged], ['reserve', reserved],
    ['bought', { ...reserved, progress: 'bought', can: ['hide','sent'] }],
    ['sent', { ...reserved, progress: 'sent', can: ['hide'] }],
  ] as const
  let revision = 15
  for (const [type, result] of steps) {
    const response = Promise.withResolvers<unknown>()
    replies.push(at(revision), response.promise, at(revision + 1))
    const write = c.act({ type, revision, ...edge })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(last().letter, undefined)
    assert.equal(last().busy, type)
    assert.ok(!last().canOrder)
    const req = calls.at(-1)!
    assert.equal(req.url, base + '/me/' + type)
    assert.equal(req.headers.get('if-match'), '"' + revision + '"')
    assert.deepEqual(await req.json(), edge)
    response.resolve(envelope(result, ++revision))
    await write
    assert.deepEqual(last().letter, result)
    assert.equal(!!last().canOrder, type === 'reserve')
  }
})

test('a lost reserve refreshes status without retrying or re-opening, then an explicit open can confirm the lock', async t => {
  const { controller: c, replies, calls, last } = await privateView(t)
  replies.push(at(15), new Response('truncated'), at(16))
  await c.act({ type: 'reserve', revision: 15, ...edge })
  assert.equal(last().error, 'RETRY')
  assert.equal(last().letter, undefined)
  assert.equal(last().room?.revision, 16)
  assert.equal(calls.at(-1)?.url, base)
  await c.act({ type: 'bought', revision: 16, ...edge })
  assert.equal(calls.filter(r => r.method === 'POST').length, 2)
  replies.push(at(16), envelope(reserved, 17), at(17))
  await c.act({ type: 'open', revision: 16 })
  assert.deepEqual(last().letter, reserved)
  assert.equal(last().canOrder, true)
})

test('an unreadable success or conflicting reservation seals the letter and reads once without another write', async t => {
  for (const reply of [{}, Response.json({ error: { code: 'STALE', action: 'refresh' }, requestId: 'stale' }, { status: 409 })]) {
    const { controller: c, calls, replies, last } = await privateView(t)
    replies.push(at(15), reply, at(16))
    await c.act({ type: 'reserve', revision: 15, ...edge })
    assert.equal(last().room?.revision, 16)
    assert.ok(last().error && !last().canOrder && !last().letter)
    assert.equal(calls.at(-1)?.url, base)
    assert.equal(calls.filter(r => r.url.endsWith('/reserve')).length, 1)
  }
})

test('inconsistent spending or send permissions never bypass acknowledgement, reservation or purchase', async t => {
  for (const data of [
    { ...reserved, needsAck: true },
    { ...acknowledged, can: ['bought', 'sent'] },
    { ...reserved, can: ['sent'] },
    { ...reserved, progress: 'sent', can: ['sent', 'bought'] },
  ]) {
    const { controller: c, calls, last } = await privateView(t, data)
    assert.ok(!last().canOrder)
    assert.ok(!last().letter?.can.some(a => a === 'bought' || a === 'sent'))
    const count = calls.length
    for (const type of ['bought', 'sent'] as const) await c.act({ type, revision: 15, ...edge })
    assert.equal(calls.length, count)
  }
})

test('a handmade reservation can be sent directly only when the current opened letter allows it', async t => {
  const { controller: c, calls, replies, last } = harness(t)
  const at = (revision: number) => envelope({ ...room, revision, giftMode: 'handmade' }, revision)
  const dispatch = { ...reserved, can: ['hide', 'bought', 'sent'] }
  replies.push(at(14), at(14), envelope(dispatch, 15), at(15), at(15),
    envelope({ ...dispatch, progress: 'sent', can: ['hide'] }, 16), at(16))
  await c.enter(room.id, 'player')
  await c.act(open)
  assert.deepEqual(last().letter, dispatch)
  await c.act({ type: 'sent', revision: 15, ...edge })
  await c.act({ type: 'sent', revision: 16, ...edge })
  assert.deepEqual(calls.filter(r => r.method === 'POST').map(r => r.url), [base + '/me/open', base + '/me/sent'])
  assert.equal(last().letter?.progress, 'sent')
  assert.ok(!last().canOrder)
})

test('only an authorized host can explicitly close an unfinished exchange; never replay an uncertain close', async t => {
  const { controller: c, replies, calls, last } = harness(t)
  const host = { ...room, role: 'playing-host', can: ['close', 'report'] }
  const close = { type: 'close', revision: 14, confirmIncomplete: true } as const
  replies.push(at(14), envelope(host), envelope(host), new Response('truncated'),
    envelope({ ...host, revision: 15, phase: 'closed', can: ['report'], closeReason: 'incomplete' }, 15))
  await c.enter(room.id, 'player')
  await c.act(close)
  assert.equal(calls.length, 1)
  await c.enter(room.id, 'player')
  assert.ok(last().canClose)
  assert.equal(last().room?.role, 'participant')
  await c.act({ ...close, confirmIncomplete: false })
  assert.equal(calls.length, 2)
  await c.act(close)
  assert.equal(last().room?.closeReason, 'incomplete')
  assert.ok(!last().canClose && !last().letter)
  await c.act({ ...close, revision: 15 })
  const writes = calls.filter(r => r.method === 'POST')
  assert.equal(writes.length, 1)
  assert.equal(writes[0].url, base + '/close')
  assert.deepEqual(await writes[0].json(), { reason: 'incomplete', confirmIncomplete: true })
})

test('a fresh host status can withdraw the permission to close without changing the version', async t => {
  const { controller: c, replies, calls, last } = harness(t)
  const host = { ...room, role: 'non-playing-host', self: { ...room.self, seat: null }, can: ['close', 'report'] }
  const stale = envelope({ ...host, can: ['report'] })
  replies.push(envelope(host), stale, stale)
  await c.enter(room.id, 'host')
  await c.act({ type: 'close', revision: 14, confirmIncomplete: true })
  assert.ok(!last().canClose)
  assert.equal(last().error, 'STALE')
  assert.ok(calls.every(r => r.method === 'GET'))
})

for (const code of ['STALE','LOCKED','PAUSED','KEY_REUSED']) {
  test('409 ' + code + ' after an exit removes purchase actions and refreshes the hold', async t => {
    const { controller: c, replies, calls, last } = await privateView(t)
    const hold = { ...current, phase: 'hold', revision: 16, can: ['leave','report'] }
    replies.push(at(15), Response.json({ error: { code, action: 'refresh' }, requestId: 'x' },
      { status: 409 }), envelope(hold, 16))
    await c.act({ type: 'reserve', revision: 15, ...edge })
    assert.equal(last().error, code)
    assert.equal(last().room?.phase, 'hold')
    assert.equal(last().letter, undefined)
    await c.act({ type: 'reserve', revision: 16, ...edge })
    assert.equal(calls.filter(r => r.url.endsWith('/reserve')).length, 1)
  })
}

test('old version or assignment and a late successful reserve after hide cannot grant purchase controls', async t => {
  const { controller: c, replies, calls, last } = await privateView(t)
  await c.act({ type: 'reserve', revision: 15, ...edge, version: 2 })
  await c.act({ type: 'reserve', revision: 15, ...edge, assignmentId: 'different' })
  assert.equal(calls.length, 4)
  const late = Promise.withResolvers<unknown>()
  replies.push(at(15), late.promise)
  const write = c.act({ type: 'reserve', revision: 15, ...edge })
  await new Promise(resolve => setImmediate(resolve))
  c.hide()
  late.resolve(envelope(reserved, 16))
  await write
  assert.equal(last().letter, undefined)
  assert.equal(calls.at(-1)?.url, base + '/me/reserve')
})

test('received uses only a receiver-owned incoming reference and supports auto-close', async t => {
  const { controller: c, replies, calls, last } = harness(t)
  const incoming = { version: 1, incomingRef: 'incoming' }
  const offered = envelope({ ...room, incoming, can: ['received'] })
  replies.push(envelope(room), offered, offered, envelope({ ...current, phase: 'closed', can: [] }, 15))
  await c.enter(room.id, 'player')
  await c.act({ type: 'received', revision: 14, ...incoming })
  assert.equal(calls.length, 1)
  await c.refresh()
  await c.act({ type: 'received', revision: 14, ...incoming, incomingRef: 'other' })
  await c.act({ type: 'received', revision: 14, ...incoming })
  assert.deepEqual(await calls.at(-1)!.json(), incoming)
  assert.equal(calls.at(-1)?.url, base + '/me/received')
  assert.equal(last().room?.phase, 'closed')
  assert.equal(last().room?.closeReason, undefined)
})

test('a missing incoming permission or replaced reference prevents a stale delivery confirmation', async t => {
  const incoming = { version: 1, incomingRef: 'incoming' }
  for (const data of [{ ...room, incoming }, { ...room, incoming: { ...incoming, incomingRef: 'new' }, can: ['received'] }]) {
    const { controller: c, replies, calls, last } = harness(t)
    replies.push(envelope({ ...room, incoming, can: ['received'] }), envelope(data), envelope(data))
    await c.enter(room.id, 'player')
    await c.act({ type: 'received', revision: 14, ...incoming })
    assert.equal(last().error, 'STALE')
    assert.ok(!last().delivery)
    assert.ok(calls.every(r => r.method === 'GET'))
  }
})

test('a lost receipt reads the room once and never claims individual or group success on its own', async t => {
  const incoming = { version: 1, incomingRef: 'incoming' }
  const offered = envelope({ ...room, incoming, can: ['received'] })
  for (const reply of [{}, new Response('unreadable'), envelope({ ...room, phase: 'closed', can: [], closeReason: 'complete' })]) {
    const { controller: c, replies, calls, last } = harness(t)
    replies.push(offered, offered, reply, at(15))
    await c.enter(room.id, 'player')
    await c.act({ type: 'received', revision: 14, ...incoming })
    assert.equal(last().room?.phase, 'active')
    assert.equal(last().failedAction, 'received')
    assert.ok(!last().delivery && !last().letter)
    assert.equal(calls.filter(r => r.method === 'POST').length, 1)
    assert.equal(calls.at(-1)?.url, base)
  }
})

test('playing host explicitly requests their own incoming reference in player mode', async t => {
  const { controller: c, replies, last, calls } = harness(t)
  const host = envelope({ ...room, role: 'playing-host', can: ['report','leave'] })
  const incoming = { version: 1, incomingRef: 'mine' }
  replies.push(host, host, incoming, host, envelope({ ...current, role: 'playing-host', can: ['report'] }, 15))
  await c.enter(room.id, 'player')
  await c.act({ type: 'checkIncoming', revision: 14 })
  const player = last().room
  assert.ok(player?.role === 'participant')
  assert.deepEqual(player.incoming, incoming)
  await c.act({ type: 'received', revision: 14, ...incoming })
  assert.equal(calls[2].url, base + '/me/incoming')
  assert.deepEqual(await calls.at(-1)!.json(), incoming)
  assert.equal(last().delivery, 'confirmed')
  await c.act({ type: 'received', revision: 15, ...incoming })
  assert.equal(calls.length, 5)
  replies.push(envelope({ ...current, role: 'playing-host', can: ['report'] }, 15))
  await c.refresh()
  assert.equal(last().delivery, 'confirmed')
  c.suspend()
  assert.equal(last().delivery, undefined)
})

test('withdrawal needs a purchase answer and consent, checks current permission and cannot run twice', async t => {
  const leave = { type: 'leave', revision: 15, confirm: true, untrackedPurchase: false } as const
  const { controller: c, replies, calls, last } = await privateView(t, reserved)
  await c.act({ ...leave, confirm: false })
  await c.act({ ...leave, untrackedPurchase: undefined! })
  await c.act({ ...leave, revision: 14 })
  assert.equal(calls.length, 4)
  const denied = envelope({ ...current, can: ['report'] }, 15)
  replies.push(denied, denied)
  await c.act(leave)
  assert.equal(last().error, 'STALE')
  assert.ok(!last().letter && !last().canOrder)
  assert.ok(!calls.some(r => r.url.endsWith('/me/leave')))
  replies.push(at(15), at(15), { withdrawn: true, hold: false })
  await c.refresh()
  const writing = c.act(leave)
  assert.equal(last().busy, 'leave')
  assert.ok(!last().letter && !last().canOrder)
  await c.act(leave)
  await writing
  assert.deepEqual(last(), { withdrawn: 'left' })
  await c.act(leave)
  await c.poll()
  const exits = calls.filter(r => r.url.endsWith('/me/leave'))
  assert.equal(exits.length, 1)
  assert.deepEqual(await exits[0].json(), { confirm: true, untrackedPurchase: false })
})

test('lost or invalid leave replies remove the old room without claiming withdrawal or replaying it', async t => {
  for (const response of [new Response('unreadable'), { withdrawn: true },
    Response.json({ operationId: 'different', phase: 'repairing', pollAfterMs: 1000 }, { status: 202 }),
    Response.json({ error: { code: 'RETRY', action: 'retry' }, requestId: 'x' }, { status: 503 })]) {
    const { controller: c, replies, calls, last } = await privateView(t, reserved)
    replies.push(at(15), response)
    await c.act({ type: 'leave', revision: 15, confirm: true, untrackedPurchase: false })
    assert.deepEqual(last(), { exitUnconfirmed: true })
    await c.refresh()
    await c.poll()
    assert.equal(calls.length, 6)
    assert.equal(calls.at(-1)?.url, base + '/me/leave')
  }
})

test('a pending repair, hold or replacement draw hides the old recipient before fetching any details', async t => {
  for (const phase of ['repairing','pending','hold','active']) {
    const { controller: c, replies, calls, last } = await privateView(t, reserved)
    const version = phase === 'active' ? 2 : 1
    const replacement = envelope({ ...room, activeVersion: version, phase, revision: 16,
      can: phase === 'active' ? ['open', 'report', 'leave'] : ['report', 'leave'] }, 16, version)
    const gate = Promise.withResolvers<unknown>()
    replies.push(replacement, gate.promise)
    const checking = c.poll()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(last().busy, 'refresh')
    assert.ok(!last().letter && !last().canOrder)
    gate.resolve(replacement)
    await checking
    assert.equal(last().room?.phase, phase)
    assert.ok(!last().letter && !last().canOrder)
    await c.act({ type: 'bought', revision: 16, ...edge })
    assert.equal(calls.length, 6)
  }
})

for (const status of [200, 202]) {
  test('confirmed exit ' + status + ' removes room access even while repair is pending', async t => {
    const { controller: c, replies, calls, last } = await privateView(t, reserved)
    const action = { type: 'leave', confirm: true, untrackedPurchase: true, revision: 15 } as const
    const reply = Promise.withResolvers<unknown>()
    replies.push(at(15), reply.promise)
    const leaving = c.act(action)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.at(-1)?.url, base + '/me/leave')
    const operationId = calls.at(-1)!.headers.get('idempotency-key')
    reply.resolve(status === 200 ? { withdrawn: true, hold: true } :
      Response.json({ operationId, phase: 'repairing', pollAfterMs: 1000 }, { status }))
    await leaving
    assert.deepEqual(await calls.at(-1)!.json(), { confirm: true, untrackedPurchase: true })
    assert.deepEqual(last(), { withdrawn: status === 200 ? 'hold' : 'pending' })
    await c.refresh()
    assert.equal(calls.length, 6)
  })
}

test('reports use the visible reference and keep only a safe case ID after refresh', async t => {
  const { controller: c, replies, calls, last } = await privateView(t)
  replies.push(at(15), Response.json({ caseId: 'case_1' }, { status: 201 }), at(16))
  await c.act({ type: 'report', revision: 15, target: 'letter', reason: 'privacy-concern' })
  assert.deepEqual(await calls.at(-2)!.json(), { reason: 'privacy-concern', contentRef: edge.assignmentId })
  assert.equal(calls.at(-2)?.url, base + '/reports')
  assert.equal(last().caseId, 'case_1')
  assert.equal(last().letter, undefined)
})

test('account deletion requires explicit confirmation, a purchase answer and the same fresh session', async t => {
  const { controller: c, replies, calls, last, token } = harness(t)
  const confirm = { confirm: true, untrackedPurchase: false } as const
  const old = c.prepareDeletion()
  token('fresh')
  await old(confirm)
  assert.equal(calls.length, 0)
  const remove = c.prepareDeletion()
  await remove({ ...confirm, confirm: false })
  assert.equal(calls.length, 0)
  replies.push(Response.json({ disabled: true, cleanupPending: true }, { status: 202 }))
  await remove(confirm)
  assert.equal(calls[0].url, 'https://api.example/v1/me')
  assert.equal(calls[0].method, 'DELETE')
  assert.deepEqual(await calls[0].json(), confirm)
  assert.equal(calls[0].headers.get('authorization'), 'Bearer fresh')
  assert.deepEqual(last(), { cleanupPending: true })
  await remove(confirm)
  assert.equal(calls.length, 1)
})

test('no incoming delivery is not a room revocation for a playing host', async t => {
  const { controller: c, replies, last } = harness(t)
  const host = envelope({ ...room, role: 'playing-host', can: ['leave','report'] })
  replies.push(host, host, Response.json({ error: { code: 'UNAVAILABLE', action: 'refresh' },
    requestId: 'none' }, { status: 404 }), host)
  await c.enter(room.id, 'player')
  await c.act({ type: 'checkIncoming', revision: 14 })
  assert.equal(last().room?.role, 'participant')
  assert.ok(!last().room?.can.some(a => a === 'received'))
})

test('report case survives a failed room refresh without re-submission', async t => {
  const { controller: c, replies, calls, last } = await privateView(t)
  replies.push(at(15), Response.json({ caseId: 'case_2' }, { status: 201 }), new Response('offline'))
  await c.act({ type: 'report', revision: 15, target: 'room', reason: 'other' })
  assert.equal(last().caseId, 'case_2')
  assert.equal(last().letter, undefined)
  replies.push(at(16))
  await c.refresh()
  assert.equal(last().caseId, 'case_2')
  assert.equal(last().room?.revision, 16)
  c.suspend()
  assert.equal(last().caseId, undefined)
  assert.equal(calls.filter(r => r.url.endsWith('/reports')).length, 1)
})

test('a stale reservation reply for another assignment never enables orders', async t => {
  const { controller: c, replies, last } = await privateView(t)
  replies.push(at(15), envelope({ ...reserved, assignmentId: 'swapped' }, 16), at(16))
  await c.act({ type: 'reserve', revision: 15, ...edge })
  assert.equal(last().letter, undefined)
  assert.ok(!last().canOrder)
})

test('a stale session cannot report a successful deletion or retain private controls', async t => {
  const { controller: c, replies, views, last } = await privateView(t)
  const remove = c.prepareDeletion()
  assert.deepEqual(last(), {})
  replies.push(Response.json({ error: { code: 'UNAUTHENTICATED', action: 'signIn' },
    requestId: 'fresh-login' }, { status: 401 }))
  await remove({ confirm: true, untrackedPurchase: true })
  assert.deepEqual(last(), { error: 'UNAUTHENTICATED' })
  assert.ok(views.every(v => !v.cleanupPending))
})

for (const scenario of ['included', 'needsAck', 'historical', 'wrong seat', 'wrong publisher',
  'offline', 'timeout', 'late', 'changed', 'reserved', 'reserved without permission', 'serverOnly']) {
  test('receipt check • ' + scenario, async t => {
    const { job, witnesses } = vector(t, 1)
    const w = witnesses[0], signature = '1'.repeat(64)
    const pins = { ...anchored.room.pins, handle, network: 'devnet', program: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' } as const
    const memo = { ...pins, record: encodeRecord(job), signature, success: true, finalized: true }
    const wait = Promise.withResolvers<typeof memo>()
    const reads: string[] = []
    const { controller: c, calls, replies, last, views } = harness(t, () => ({
      pins: scenario === 'wrong publisher' ? { ...pins, publisher: '3'.repeat(43) } : pins,
      roster: witnesses.map(row => row.giver),
      readMemo: async sig => {
        reads.push(sig)
        if (scenario === 'offline') throw Error('offline')
        if (scenario === 'timeout' || scenario === 'late') return wait.promise
        return memo
      },
    }))
    const version = scenario === 'historical' ? 2 : 1
    const active = scenario === 'serverOnly' ? room : { ...anchored.room, pins, activeVersion: version,
      self: { ...room.self, seat: scenario === 'wrong seat' ? witnesses[1].giver : w.giver } }
    const opened = scenario === 'serverOnly' ? letter : { ...anchored.letter, version,
      recipient: { ...letter.recipient, seat: w.receiver }, needsAck: scenario === 'needsAck',
      progress: scenario.startsWith('reserved') ? 'reserved' : scenario === 'needsAck' ? 'opened' : 'acknowledged',
      can: scenario === 'reserved without permission' ? ['hide', 'check'] : ['hide', 'check', 'bought'] }
    const initial = envelope(active, 14, version)
    const now = envelope({ ...active, revision: 15 }, 15, version)
    replies.push(initial, initial, envelope(opened, 15, version), now)
    await c.enter(active.id, 'player')
    await c.act(open)
    assert.ok(!last().letter?.can.includes('reserve'))
    replies.push(now, envelope({ ...w, signature }, 15), scenario === 'changed' ?
      envelope({ ...active, activeVersion: 2, revision: 16 }, 16, 2) : now)
    const check = c.act({ type: 'check', version, assignmentId: opened.assignmentId, revision: 15 })
    if (scenario === 'late') {
      await new Promise(resolve => setTimeout(resolve, 30))
      c.hide()
      wait.resolve(memo)
    }
    await check
    assert.equal(views.some(v => v.canOrder), scenario === 'reserved')
    assert.equal(last().letter?.can.includes('reserve') ?? false, scenario === 'included')
    if (scenario === 'serverOnly') {
      assert.equal(calls.length, 4)
      assert.equal(last().letter?.verification, 'serverOnly')
    } else if (['included', 'reserved', 'reserved without permission', 'needsAck'].includes(scenario)) {
      assert.equal(last().letter?.verification, 'included')
      assert.equal(last().letter?.can.includes('bought'), scenario === 'reserved')
      assert.equal(last().letter?.can.includes('ack'), scenario === 'needsAck')
      assert.deepEqual(reads, [signature])
    } else if (['offline', 'timeout'].includes(scenario)) {
      assert.equal(last().letter?.verification, 'unavailable')
      assert.equal(!!last().checkTimedOut, scenario === 'timeout')
      assert.deepEqual(last().letter?.can, ['hide', 'check'])
    } else {
      assert.equal(last().letter, undefined)
      if (scenario !== 'late') assert.equal(last().verification,
        scenario === 'historical' || scenario === 'changed' ? 'historical' : 'mismatch')
    }
  })
}
