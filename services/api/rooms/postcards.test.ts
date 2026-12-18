import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listing } from './postcards.ts'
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
import { covered } from './postcards.ts'
test('public admission needs two distinct non-participant reviewers', () => {
  const pilot = { hosts: ['h'], eligible: ['h', 'a'], reviewers: ['s', 's'] }
  assert.equal(covered(pilot), false)
  assert.equal(covered({ ...pilot, reviewers: ['h', 's'] }), false)
  assert.equal(covered({ ...pilot, reviewers: ['s', 'b'] }), true)
})
