import assert from 'node:assert/strict'
import { test } from 'node:test'
import fixture from '../../packages/contracts/fixtures/wish.json' with { type: 'json' }
import { createEntryController, type EntryView } from './entry.ts'
import type { CreateRoomTerms } from '../../packages/contracts/index.ts'

const app = 'https://web.example', api = 'https://api.example'
const token = 'A'.repeat(43)
const digest = 'B'.repeat(42) + 'A'
const { pins: _pins, ...player } = fixture.room
const room = { ...player, mode: 'server-only', revision: 5 }
const offer = { id: room.id, title: room.title, budgetINR: room.budgetINR, joinBy: room.joinBy,
  sendBy: room.sendBy, openAt: room.openAt, giftMode: room.giftMode, mode: room.mode, termsDigest: digest, revision: 4 }
const host = { ...room, role: 'playing-host', can: ['createInvite', 'revokeInvite'],
  unusedInvites: [{ id: 'inv1', expiresAt: room.joinBy }] }
delete (host as Partial<typeof room>).roster
delete (host as Partial<typeof room>).ownDraft
const envelope = <T extends { revision: number }>(data: T) => ({ data, revision: data.revision,
  activeVersion: null, serverTime: room.joinBy })
const link = app + '/rooms/' + room.id + '#token=' + token
const problem = (code: string, status: number, action = 'refresh') =>
  Response.json({ error: { code, action }, requestId: 'fixture' }, { status })
const terms = (): CreateRoomTerms => ({ title: 'Gift circle', budgetINR: 0, plays: true, giftMode: 'either',
  settlement: 'server-only', joinBy: new Date(Date.now() + 86_400_000).toISOString(),
  sendBy: new Date(Date.now() + 2 * 86_400_000).toISOString(), openAt: new Date(Date.now() + 3 * 86_400_000).toISOString() })

function harness(initial: string | undefined = 'first') {
  let bearer: string | undefined = initial
  const calls: Request[] = [], views: EntryView[] = [], replies: (Response | Promise<Response> | Error)[] = [], paths: string[] = []
  const c = createEntryController({ appOrigin: app, apiOrigin: api,
    auth: { accessToken: () => bearer, start: async () => {
      assert.ok(paths.length > 0)
      return new URL('https://auth.example/oauth2/authorize?state=opaque')
    } },
    render: v => views.push(v), send: async req => {
      calls.push(req.clone())
      const response = await replies.shift()
      if (response instanceof Error || !response) throw response ?? Error('unexpected request')
      return response
    } })
  return { c, calls, views, replies, paths, last: () => views.at(-1),
    capture: (value = link) => c.captureInvite(new URL(value), path => paths.push(path)),
    switch: (value?: string) => { bearer = value } }
}

test('fragment is scrubbed before provider start; no secret in the render, route, or provider URL', async () => {
  const h = harness(undefined)
  h.switch(undefined)
  assert.equal(h.capture(), true)
  assert.deepEqual(h.paths, ['/rooms/' + room.id])
  assert.equal(h.last()?.error?.code, 'UNAUTHENTICATED')
  const provider = await h.c.signIn()
  assert.equal(provider?.origin, 'https://auth.example')
  assert.ok(!provider?.href.includes(token))
  assert.equal(h.calls.length, 0)
  assert.ok(!JSON.stringify(h.views).includes(token))
  h.switch('signed-in')
  await h.c.preview() // full page redirect requires reopening original invitation.
  assert.equal(h.calls.length, 0)
  h.capture()
  h.replies.push(Response.json(offer))
  await h.c.preview()
  assert.deepEqual(await h.calls[0].json(), { token })
  assert.equal(h.last()?.offer?.termsDigest, digest)
  assert.ok(!JSON.stringify(h.views).includes(token))
})

test('rejects foreign origin, query token, invalid and duplicate fragments without API requests', async () => {
  const h = harness()
  for (const invalid of [link.replace(app, 'https://evil.example'), link + '&token=' + token,
    app + '/rooms/' + room.id + '?token=' + token, link.replace(token, 'short'), app + '/other#token=' + token]) {
    assert.equal(h.capture(invalid), false)
    await h.c.preview()
    assert.equal(h.last()?.error?.code, 'INVALID')
  }
  assert.equal(h.calls.length, 0)
  assert.ok(h.paths.every(path => !path.includes(token)))
})

test('only a server-verified offer can be accepted; send exact terms and reuse same key after lost response', async () => {
  const h = harness()
  h.capture()
  await h.c.accept('A friend', true)
  assert.equal(h.calls.length, 0)
  h.replies.push(Response.json(offer))
  await h.c.preview()
  await h.c.accept('A friend', false)
  assert.equal(h.calls.length, 1)
  h.replies.push(Error('lost response'))
  await Promise.all([h.c.accept(' A friend ', true), h.c.accept(' A friend ', true)])
  assert.equal(h.last()?.retryPending, true)
  assert.equal(h.calls.length, 2)
  h.replies.push(Response.json(envelope(room)))
  await h.c.retry()
  assert.equal(h.calls.length, 3)
  assert.equal(h.calls[1].headers.get('idempotency-key'), h.calls[2].headers.get('idempotency-key'))
  assert.equal(h.calls[1].headers.get('if-match'), '"4"')
  assert.deepEqual(await h.calls[1].json(), { token, alias: 'A friend', termsDigest: digest, consent: true })
  assert.deepEqual(await h.calls[2].json(), { token, alias: 'A friend', termsDigest: digest, consent: true })
  assert.equal(h.last()?.room?.role, 'participant')
  await h.c.accept('A friend', true)
  assert.equal(h.calls.length, 3)
  for (const req of h.calls) {
    assert.equal(new URL(req.url).origin, api)
    assert.ok(!req.url.includes(token))
    assert.equal(req.cache, 'no-store'); assert.equal(req.credentials, 'omit')
    assert.equal(req.redirect, 'error'); assert.equal(req.referrerPolicy, 'no-referrer')
  }
})

test('unavailable forwarded, expired and consumed invitations never expose an offer or permit join', async () => {
  for (const [code, status] of [['UNAVAILABLE', 404], ['EXPIRED', 410], ['UNAUTHENTICATED', 401]] as const) {
    const h = harness()
    h.capture()
    h.replies.push(problem(code, status))
    await h.c.preview()
    assert.equal(h.last()?.error?.code, code)
    assert.equal(h.last()?.offer, undefined)
    await h.c.accept('Alias', true)
    assert.equal(h.calls.length, 1)
  }
})

test('stale terms require a new preview and deliberate acceptance; extra response fields fail closed', async () => {
  const h = harness()
  h.capture()
  h.replies.push(Response.json({ ...offer, forbiddenEmail: 'never-render' }))
  await h.c.preview()
  assert.equal(h.last()?.offer, undefined)
  h.replies.push(Response.json(offer))
  await h.c.preview()
  h.replies.push(problem('STALE', 409))
  await h.c.accept('Alias', true)
  assert.equal(h.last()?.offer, undefined)
  await h.c.accept('Alias', true)
  assert.equal(h.calls.length, 3)
  h.replies.push(Response.json({ ...offer, revision: 5 }))
  await h.c.preview()
  assert.equal(h.last()?.offer?.revision, 5)
  assert.ok(!JSON.stringify(h.views).includes('never-render'))
})

test('late replies after reset and account switch cannot expose an offer, or reuse old acceptance', async () => {
  for (const change of ['reset', 'switch', 'dispose']) {
    const h = harness()
    h.capture()
    const reply = Promise.withResolvers<Response>()
    h.replies.push(reply.promise)
    const p = h.c.preview()
    if (change === 'reset') h.c.reset()
    else if (change === 'switch') h.switch('different')
    else h.c.dispose()
    reply.resolve(Response.json(offer))
    await p
    assert.equal(h.last()?.offer, undefined)
    await h.c.accept('Alias', true)
    assert.equal(h.calls.length, 1)
  }
})

test('creation validates dates and zero budget and does not duplicate a durable create', async () => {
  const h = harness()
  const draft = terms()
  await h.c.create({ ...draft, sendBy: draft.joinBy })
  assert.equal(h.calls.length, 0)
  h.replies.push(problem('RETRY', 503, 'retry'))
  await h.c.create(draft)
  await h.c.create(draft)
  assert.equal(h.calls.length, 1)
  h.replies.push(Response.json(envelope(host), { status: 201 }))
  await h.c.retry()
  assert.equal(h.last()?.room?.role, 'playing-host')
  assert.equal(h.calls[0].headers.get('idempotency-key'), h.calls[1].headers.get('idempotency-key'))
  assert.equal((await h.calls[0].json()).budgetINR, 0)
})

test('host invite/reissue/revoke and returning-member resume remain private', async () => {
  const h = harness()
  h.replies.push(Response.json({ data: [host], nextCursor: 'next' }), Response.json({ data: [room], nextCursor: null }))
  await h.c.resume(); await h.c.resume(true)
  assert.equal(h.last()?.rooms?.length, 1) // same room id is not appended twice
  assert.ok(h.calls[1].url.endsWith('?cursor=next'))
  h.replies.push(Response.json(envelope(host)))
  await h.c.select(room.id)
  const next = { ...host, revision: host.revision + 1 }
  h.replies.push(Response.json({ room: envelope(next), invite: { id: 'inv1', token, expiresAt: room.joinBy } }))
  assert.equal(await h.c.createInvite(' Friend@Example.test '), link)
  assert.deepEqual(await h.calls.at(-1)?.json(), { email: 'friend@example.test' })
  assert.ok(!JSON.stringify(h.views).includes(token))
  h.replies.push(Response.json({ room: envelope({ ...next, revision: next.revision + 1 }), reissue: true }))
  assert.equal(await h.c.createInvite('friend@example.test'), undefined)
  assert.equal(h.last()?.reissue, true)
  h.replies.push(Response.json(envelope({ ...next, revision: next.revision + 2, unusedInvites: [] })))
  await h.c.revokeInvite('inv1')
  assert.equal(h.calls.at(-1)?.method, 'DELETE')
  assert.ok(h.calls.at(-1)?.url.endsWith('/invites/inv1'))
  h.switch('other-account')
  h.replies.push(Response.json({ data: [], nextCursor: null }))
  await h.c.resume()
  assert.deepEqual(h.last()?.rooms, [])
  assert.equal(h.last()?.room, undefined)
})
