import assert from 'node:assert/strict'
import { test } from 'node:test'
import cases from '../../tests/backend/visibility_cases.json' with { type: 'json' }
import {
  assignmentResponse, canReadReceipt, createRoomTerms, errorResponse, hostRoom, intent,
  inviteAlias, inviteEmail, pendingResponse, playerRoom, receiptResponse, roomResponse, wishIdea,
} from './index.ts'

const { participant, nonPlayingHost, incomingSent } = cases.roomFragments
const room = {
  id: 'r_1', title: 'Winter', phase: 'confirming', revision: 8, epoch: 2, activeVersion: null,
  budgetINR: 700, giftMode: 'either', mode: 'server-only', can: [],
  joinBy: '2026-12-18T12:30:00Z', sendBy: '2026-12-22T12:30:00Z', openAt: '2026-12-25T03:30:00Z',
  summary: { active: 4, ready: 2 },
}
const player = {
  ...room, ...participant, self: { ...participant.self, ready: true, notice: null },
  role: 'participant', can: ['saveCard', 'ready'],
}
const host = {
  ...room, ...nonPlayingHost, self: { ...nonPlayingHost.self, ready: false, notice: null },
  role: 'non-playing-host', can: ['draw'],
}
const envelope = { revision: 8, activeVersion: null, serverTime: room.joinBy }

test('write contracts keep multilingual names, titles, wishes and invitation addresses plain', () => {
  const terms = { joinBy: room.joinBy, sendBy: room.sendBy, openAt: room.openAt,
    budgetINR: 0, plays: true, giftMode: 'either', settlement: 'server-only' }
  for (const name of ['O’Neill-Snow', 'تارا', 'तारा 林', 'Zoë 🌲', '👩🏾‍🎨', '星'.repeat(32)])
    assert.equal(inviteAlias.parse(` ${name} `), name)
  for (const name of ['<Mira>', 'Mira()', 'Nora\u202e', '\u200b', 'a@example.test', '星'.repeat(33)])
    assert.equal(inviteAlias.safeParse(name).success, false)
  for (const text of ['<Winter>', 'A\u0001B', 'Snow\u2067', '\u200b']) {
    assert.equal(createRoomTerms.safeParse({ ...terms, title: text }).success, false)
    assert.equal(wishIdea.safeParse(text).success, false)
    assert.equal(inviteEmail.safeParse(`${text}@example.test`).success, false)
  }
  assert.equal(createRoomTerms.parse({ ...terms, title: ' Tea & books! ' }).title, 'Tea & books!')
  assert.equal(createRoomTerms.safeParse({ ...terms, title: '雪'.repeat(60) }).success, true)
  assert.equal(createRoomTerms.safeParse({ ...terms, title: '雪'.repeat(61) }).success, false)
  assert.equal(wishIdea.parse('A sketchbook (A5) & pencils'), 'A sketchbook (A5) & pencils')
  assert.ok(wishIdea.safeParse('雪'.repeat(100)).success)
  assert.ok(!wishIdea.safeParse('雪'.repeat(101)).success)
  assert.equal(inviteEmail.parse(' Winter+Tag@EXAMPLE.test '), 'winter+tag@example.test')
})

test('previously saved text remains readable without applying new submission rules', () => {
  const data = { ...player, title: 'Gift club <3', roster: [{ seat: 'friend', display: 'Mira (M)' }],
    ownDraft: { wish: ['Paper & pencils'], avoidSeatIds: [] } }
  assert.deepEqual(roomResponse.parse({ ...envelope, data }).data, data)
})

test('only a confirming room carries the first confirmation deadline', () => {
  const confirmBy = cases.roomFragments.confirmBy
  for (const view of [player, host]) {
    const data = { ...view, confirmBy }
    assert.deepEqual(roomResponse.parse({ ...envelope, data }).data, data)
    for (const extra of [{ phase: 'open' }, { phase: 'closed' }, { confirmBy: 'invalid' },
      { confirmBy: room.openAt }]) {
      assert.equal(roomResponse.safeParse({ ...envelope, data: { ...data, ...extra } }).success, false)
    }
  }
})

test('only a closed room reports an outcome; legacy closed rooms carry no completion claim', () => {
  for (const { role, self } of [host, player]) {
    const data = { ...room, role, self, ...cases.roomFragments.closed }
    const parse = (extra: object) => roomResponse.safeParse({
      ...envelope, activeVersion: data.activeVersion, data: { ...data, ...extra },
    })
    for (const closeReason of ['complete', 'incomplete', undefined]) assert.ok(parse({ closeReason }).success)
    for (const extra of [{ phase: 'active' }, { phase: 'hold' }, { closeReason: 'sent' },
      { edges: [] }, { deliveries: [] }]) assert.ok(!parse(extra).success)
    assert.ok(!roomResponse.safeParse({ ...envelope, data: { ...data, activeVersion: null } }).success)
  }
})

test('D3 host and picker examples parse only in the intended view', () => {
  for (const data of [host, player, { ...host, role: 'playing-host', self: player.self }]) {
    const body = { ...envelope, data }
    assert.deepEqual(roomResponse.parse(body), body)
    assert.equal(roomResponse.safeParse({ ...body, revision: 7 }).success, false)
    assert.equal(roomResponse.safeParse({ ...body, edges: [] }).success, false)
  }
  assert.equal(hostRoom.safeParse(player).success, false)
  assert.equal(playerRoom.safeParse(host).success, false)
  for (const extra of [{ edges: [] }, { ownDraft: player.ownDraft }, { self: player.self },
    { readiness: [{ ...cases.seats[0], recipient: 's_B' }] }, { can: ['reserve'] }]) {
    assert.equal(hostRoom.safeParse({ ...host, ...extra }).success, false)
  }
})

test('the picker omits self, peer readiness, contacts and private vetoes', () => {
  for (const extra of [{ seat: 's_A' }, { email: 'private' }, { ready: true }, { avoidSeatIds: [] }]) {
    const roster = player.roster.map((row, i) => i ? row : { ...row, ...extra })
    assert.equal(playerRoom.safeParse({ ...player, roster }).success, false)
  }
  for (const extra of [{ unknown: true }, { readiness: [] }, { can: ['draw'] },
    { ownDraft: { ...player.ownDraft, avoidSeatIds: ['other'] } }]) {
    assert.equal(playerRoom.safeParse({ ...player, ...extra }).success, false)
  }
})

test('incoming delivery has an opaque reference for this version and no sender', () => {
  const active = { ...room, role: 'participant', phase: 'active', self: player.self,
    activeVersion: 3, incoming: incomingSent, can: ['received'] }
  assert.deepEqual(playerRoom.parse(active), active)
  for (const extra of [{ version: 2 }, { giverId: 's_B' }, { assignmentId: 'secret' }]) {
    assert.equal(playerRoom.safeParse({ ...active, incoming: { ...incomingSent, ...extra } }).success, false)
  }
  assert.equal(playerRoom.safeParse({ ...active, phase: 'hold' }).success, false)
})

const active = { ...envelope, activeVersion: 3 }
const letter = {
  kind: 'open', version: 3, assignmentId: 'edge_K',
  recipient: { seat: 's_B', display: 'Star', wish: ['A notebook'] },
  progress: 'opened', needsAck: true, verification: 'serverOnly', can: ['hide', 'ack'],
}

test('only the deliberate open response carries a current recipient', () => {
  const body = { ...active, data: letter }
  assert.deepEqual(assignmentResponse.parse(body), body)
  assert.equal(assignmentResponse.safeParse({ ...body, activeVersion: 4 }).success, false)
  for (const data of cases.nonOpenLetters) {
    const closed = { ...active, data }
    assert.deepEqual(assignmentResponse.parse(closed), closed)
    for (const key of ['recipient', 'witness', 'assignmentId', 'can']) {
      assert.equal(assignmentResponse.safeParse({ ...active, data: { ...data, [key]: 'secret' } }).success, false)
    }
  }
  for (const extra of [{ giverId: 's_A' }, { recipient: { ...letter.recipient, email: 'secret' } },
    { verification: 'mismatch' }, { can: ['reserve'] }]) {
    assert.equal(assignmentResponse.safeParse({ ...active, data: { ...letter, ...extra } }).success, false)
  }
})

test('denials and pending replies have no private diagnostics', () => {
  const { body } = cases.denied
  assert.deepEqual(errorResponse.parse(body), body)
  assert.equal(errorResponse.safeParse({ ...body, error: { ...body.error, roomId: 'r_1' } }).success, false)
  assert.equal(errorResponse.safeParse({ ...body, error: { code: 'private', action: 'retry' } }).success, false)
  const pending = { operationId: 'op_1', phase: 'repairing', pollAfterMs: 3000 }
  assert.deepEqual(pendingResponse.parse(pending), pending)
  assert.equal(pendingResponse.safeParse({ ...pending, recipient: 's_A' }).success, false)
})

test('intent names include invitation, recovery and account actions but no overrides', () => {
  for (const action of ['preview', 'createInvite', 'revokeInvite', 'recover', 'deleteAccount', 'received']) {
    assert.equal(intent.parse(action), action)
  }
  assert.equal(intent.safeParse('redraw').success, false)
})

const bytes16 = 'A'.repeat(22)
const digest = 'A'.repeat(43)
const pins = {
  handle: bytes16, network: 'devnet', genesis: '1'.repeat(32),
  program: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', publisher: '2'.repeat(44),
}
const witness = {
  format: 'SLEDGE1', mode: 'solana-devnet-memo', handle: bytes16, version: 3,
  giver: bytes16, receiver: 'B'.repeat(21) + 'A', index: 2, salt: digest,
  siblings: Array(4).fill(digest), root: digest, previousRoot: 'B'.repeat(42) + 'A', signature: '3'.repeat(88),
}

test('public pins belong only to rooms using the agreed Devnet publisher', () => {
  const anchored = { ...player, mode: 'solana-devnet-memo', pins }
  assert.deepEqual(playerRoom.parse(anchored), anchored)
  assert.equal(hostRoom.safeParse({ ...host, pins }).success, false)
  assert.equal(playerRoom.safeParse({ ...anchored, pins: undefined }).success, false)
  for (const extra of [{ program: 'other' }, { network: 'mainnet' }, { salt: digest }]) {
    assert.equal(playerRoom.safeParse({ ...anchored, pins: { ...pins, ...extra } }).success, false)
  }
})

test('all D3 receipt examples require the active giver and exact deliberately opened edge', () => {
  const current = { mode: 'solana-devnet-memo' as const, phase: 'active' as const, giver: 's_A', version: 3, assignmentId: 'edge_K' }
  for (const { allow, ...facts } of cases.witnessCases) {
    assert.equal(canReadReceipt(current, facts), allow)
    assert.equal(canReadReceipt({ ...current, mode: 'server-only' }, facts), false)
    assert.equal(canReadReceipt({ ...current, phase: 'repairing' }, facts), false)
  }
})

test('private receipt data is strict and bound to the current version', () => {
  const body = { ...active, data: witness }
  assert.deepEqual(receiptResponse.parse(body), body)
  for (const extra of [{ version: 2 }, { mode: 'server-only' }, { index: 12 }, { index: 1.5 },
    { siblings: [digest] }, { salt: digest + '=' }, { recipient: 'Star' },
    { receiver: bytes16 }, { publisher: pins.publisher }]) {
    assert.equal(receiptResponse.safeParse({ ...active, data: { ...witness, ...extra } }).success, false)
  }
})

test('inconsistent or inactive rooms cannot offer an opening', () => {
  const openable = { ...room, role: 'participant', self: player.self,
    phase: 'active', activeVersion: 3, can: ['open'] }
  assert.deepEqual(playerRoom.parse(openable), openable)
  for (const extra of [{ phase: 'hold' }, { activeVersion: null }, { sendBy: room.joinBy }]) {
    assert.equal(playerRoom.safeParse({ ...openable, ...extra }).success, false)
  }
})

test('only the first receipt has a zero predecessor', () => {
  const initial = { ...witness, version: 1, previousRoot: digest }
  const body = { ...active, activeVersion: 1, data: initial }
  assert.deepEqual(receiptResponse.parse(body), body)
  assert.equal(receiptResponse.safeParse({ ...body, data: { ...initial, previousRoot: 'B'.repeat(42) + 'A' } }).success, false)
  assert.equal(receiptResponse.safeParse({ ...active, data: { ...witness, previousRoot: digest } }).success, false)
})
