import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { DeleteTableCommand, PutItemCommand } from '@aws-sdk/client-dynamodb'
import { init, localStore } from '../../../infra/local/store.ts'
import { covered, listing, postcards } from './postcards.ts'

test('directory excludes expired and unlisted exchanges and marks a full roster', () => {
  const r = {
    id: 'x',
    theme: 'Books' as const,
    owner: 'private',
    applicants: [],
    cases: [],
    members: Array(12).fill('private'),
    listed: true,
    revision: 1,
    deadline: 2,
  }
  assert.equal(listing(r, 2), undefined)
  assert.equal(listing({ ...r, listed: false }, 1), undefined)
  assert.equal(listing(r, 1)?.status, 'Full')
  assert.ok(!JSON.stringify(listing(r, 1)).includes('private'))
})
test('public admission needs two distinct non-participant reviewers', () => {
  const pilot = { hosts: ['h'], eligible: ['h', 'a'], reviewers: ['s', 's'] }
  assert.equal(covered(pilot), false)
  assert.equal(covered({ ...pilot, reviewers: ['h', 's'] }), false)
  assert.equal(covered({ ...pilot, reviewers: ['s', 'b'] }), true)
})

test('preset prompts stay private, bounded and reportable after hiding', async (t) => {
  const store = localStore({ FIXTURE_NAMESPACE: 'b12-' + randomUUID().slice(0, 8) })
  const { client, TableName } = store
  await init(store)
  t.after(async () => {
    await client.send(new DeleteTableCommand({ TableName }))
    client.destroy()
  })
  const eligible = ['host', 'author', 'reader', 'peer', 'pending']
  const pilot = { hosts: ['host'], eligible, reviewers: ['steward', 'backup'] }
  const principal = (subject: string) => ({ subject, issuedAt: 1 })
  for (const subject of [...eligible, ...pilot.reviewers]) {
    await client.send(new PutItemCommand({ TableName, Item: {
      PK: { S: 'U#' + subject }, SK: { S: 'PROFILE' }, disabled: { BOOL: false }, sessionCutoff: { N: '0' },
    } }))
  }
  let now = Date.now()
  const api = postcards(client, TableName, pilot, () => now)
  type Card = {
    id: string
    revision: number
    alias?: string
    prompts?: { contentId: string }[]
    cases?: { id: string; prompt?: object }[]
  }
  const view = async (user?: string): Promise<Card> =>
    (await api.directory(user ? principal(user) : undefined))[0]
  const act = async (user: string, type: string, fields: object = {}) => {
    const { id, revision } = await view(user)
    return api.execute(principal(user), { type, id, revision, ...fields })
  }
  const error = (message: string) => ({ message })
  await api.execute(principal('host'), { type: 'list', theme: 'Books' })
  for (const user of eligible.slice(1)) {
    await act(user, 'request', { consent: true })
    if (user !== 'pending') await act('host', 'approve', { alias: (await view(user)).alias })
  }
  const consent = { policyVersion: 1, accepted: true }
  const answer = { promptId: 'BooksOrCocoa', choice: 'Cocoa' }
  await assert.rejects(act('pending', 'promptConsent', consent), error('FORBIDDEN'))
  await assert.rejects(act('author', 'promptConsent', { ...consent, policyVersion: 0 }), error('INVALID'))
  await assert.rejects(act('author', 'prompt', answer), error('FORBIDDEN'))
  for (const user of ['author', 'reader', 'peer']) await act(user, 'promptConsent', consent)
  for (const bad of [{ promptId: 'custom' }, { choice: 'contact me' }, { text: 'extra' }]) {
    await assert.rejects(act('author', 'prompt', { ...answer, ...bad }), error('INVALID'))
  }
  const old = await view('author')
  const aliases = await Promise.all(eligible.map(async (user) => (await view(user)).alias))
  assert.equal(new Set(aliases).size, eligible.length)
  await act('author', 'prompt', answer)
  await assert.rejects(act('author', 'prompt', { ...answer, revision: old.revision }), error('STALE'))
  await assert.rejects(act('author', 'prompt', answer), error('RATE_LIMITED'))
  for (const user of [undefined, 'outsider', 'host', 'pending', 'steward']) {
    assert.equal('prompts' in await view(user), false)
  }
  const reader = await view('reader')
  assert.ok(reader.prompts)
  const { contentId } = reader.prompts[0]
  assert.deepEqual(reader.prompts, [{ ...answer, contentId, alias: old.alias }])
  const report = { contentId, category: 'Privacy' }
  await assert.rejects(act('pending', 'reportPrompt', report), error('FORBIDDEN'))
  await assert.rejects(act('author', 'reportPrompt', report), error('FORBIDDEN'))
  await assert.rejects(act('reader', 'hidePrompt', { contentId: randomUUID() }), error('FORBIDDEN'))
  await act('reader', 'hidePrompt', { contentId })
  assert.deepEqual((await view('reader')).prompts, [{ contentId, hidden: true }])
  assert.deepEqual((await view('peer')).prompts, reader.prompts)
  await act('reader', 'block', { alias: old.alias })
  await act('reader', 'reportPrompt', report)
  await assert.rejects(act('reader', 'reportPrompt', report), error('STALE'))
  const cases = (await view('steward')).cases
  assert.ok(cases)
  assert.deepEqual(cases[0].prompt, { ...answer, contentId })
  assert.equal(JSON.stringify(cases).includes('reader'), false)
  assert.equal((await view('host')).cases, undefined)
  const review = { caseId: cases[0].id, action: 'Quarantine', reason: 'Safety' }
  await assert.rejects(act('host', 'review', review), error('FORBIDDEN'))
  await act('steward', 'review', review)
  assert.equal((await view('peer')).prompts, undefined)
  await act('author', 'appeal', { caseId: review.caseId })
  const restore = { ...review, action: 'Restore', reason: 'Appeal upheld' }
  await assert.rejects(act('steward', 'review', restore), error('FORBIDDEN'))
  await act('backup', 'review', restore)
  now += 60_000
  await act('author', 'prompt', { ...answer, choice: 'Books' })
  assert.deepEqual((await view('reader')).prompts, [{ contentId, hidden: true }])
  assert.equal((await view('peer')).prompts?.length, 2)
  now += 60_000
  await act('author', 'prompt', answer)
  now += 60_000
  await assert.rejects(act('author', 'prompt', answer), error('PAUSED'))
  pilot.reviewers.pop()
  assert.equal((await view('peer')).prompts, undefined)
  await assert.rejects(act('peer', 'prompt', answer), error('PAUSED'))
  pilot.reviewers.push('backup')
  await act('author', 'promptConsent', { ...consent, accepted: false })
  assert.deepEqual((await view('peer')).prompts, [])
  await act('author', 'promptConsent', consent)
  assert.deepEqual((await view('peer')).prompts, [])
  await assert.rejects(act('author', 'prompt', answer), error('PAUSED'))
  await act('peer', 'prompt', answer)
  await act('host', 'lock')
  for (const user of eligible.slice(0, 4)) await act(user, 'ready', { preference: 'Stars', avoid: [] })
  await act('host', 'draw')
  assert.equal((await view('peer')).prompts, undefined)
  await assert.rejects(act('peer', 'prompt', answer), error('PAUSED'))
})
