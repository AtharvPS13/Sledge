import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listing } from './postcards.ts'
test('directory excludes expired and unlisted exchanges and marks a full roster', () => {
  const r = {
    id: 'x',
    theme: 'Books' as const,
    owner: 'private',
    applicants: [],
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
