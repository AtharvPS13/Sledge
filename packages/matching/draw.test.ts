import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countAssignments, draw } from './draw.ts'

const four = ['a', 'b', 'c', 'd']

test('four friends have exactly nine assignments without self-gifts', () => {
  assert.equal(countAssignments(four, []), 9)
})

const seats = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1))

test('a veto from either friend rules out both directions', () => {
  assert.equal(countAssignments(four, [['a', 'b']]), 4)
  assert.equal(countAssignments(four, [['b', 'a'], ['a', 'b']]), 4)
})

test('ten-person rehearsal counts all legal draws before purchases', () => {
  assert.equal(countAssignments(seats(10), [
    ['1', '7'], ['2', '5'], ['3', '9'], ['6', '10'],
  ]), 542480)
})

test('counting works down to the empty suffix and up to the room limit', () => {
  for (const [n, expected] of [[0, 1], [1, 0], [2, 1], [3, 2], [5, 44], [12, 176214841]]) {
    assert.equal(countAssignments(seats(n), []), expected)
  }
  assert.throws(() => countAssignments(seats(13), []), RangeError)
})

test('invalid seat IDs and vetoes never silently change the graph', () => {
  assert.throws(() => countAssignments([...four, 'a'], []), TypeError)
  assert.throws(() => countAssignments([...four, ''], []), TypeError)
  assert.throws(() => countAssignments(four, [['a', 'missing']]), TypeError)
  assert.throws(() => countAssignments(four, [['a', 'a']]), TypeError)
})

function permutations(ids: string[]): string[][] {
  if (!ids.length) return [[]]
  return ids.flatMap(id => permutations(ids.filter(other => other !== id))
    .map(rest => [id, ...rest]))
}

test('each tiny rank gives a distinct legal draw, including reciprocal pairs', () => {
  for (const ids of [four, seats(5)]) {
    for (const vetoes of [[], [[ids[0], ids[1]]]] as const) {
      const expected = permutations(ids).filter(order => order.every((to, i) =>
        to !== ids[i] && vetoes.every(([a, b]) =>
          !(ids[i] === a && to === b || ids[i] === b && to === a))))
      assert.equal(countAssignments(ids, vetoes), expected.length)
      for (const [rank, order] of expected.entries()) {
        const result = draw([...ids].reverse(), vetoes, limit => {
          assert.equal(limit, expected.length)
          return rank
        })
        assert.equal(result.kind, 'draw')
        assert.deepEqual(result.edges, ids.map((id, i) => [id, order[i]]))
      }
    }
  }
})

const noRandomness = () => assert.fail('blocked draws must not sample')

test('three givers competing for two friends are impossible despite nonempty choices', () => {
  const vetoes = [['1', '2'], ['1', '3'], ['2', '3']] as const
  assert.equal(countAssignments(seats(5), vetoes), 0)
  assert.deepEqual(draw(seats(5), vetoes, noRandomness), { kind: 'impossible' })
})

test('a forced pair pauses even with several draws and no single-choice row', () => {
  // 1 and 2 must use 3 and 4, so 5 and 6 must give to each other.
  const vetoes = [['1', '2'], ['1', '5'], ['1', '6'], ['2', '5'], ['2', '6']] as const
  assert.equal(countAssignments(seats(6), vetoes), 4)
  assert.deepEqual(draw(seats(6), vetoes, noRandomness), { kind: 'privacyHold' })
})

test('a room below four never reveals an assignment', () => {
  for (let n = 0; n < 4; n++) {
    assert.deepEqual(draw(seats(n), [], noRandomness), { kind: 'privacyHold' })
  }
})

test('sampling rejects ranks outside the integer interval', () => {
  for (const rank of [-1, 0.5, NaN, 9]) {
    assert.throws(() => draw(four, [], () => rank), RangeError)
  }
})

test('malformed inputs cannot silently truncate a restriction', () => {
  // @ts-expect-error malformed data arriving from JavaScript
  assert.throws(() => draw(four, [['a', 'b', 'c']]), TypeError)
  // @ts-expect-error a string is not a list of seats
  assert.throws(() => draw('abcd', []), TypeError)
})

test('real randomness returns a full legal draw at the room limit', () => {
  const ids = seats(12)
  const result = draw(ids, [['1', '2']])
  assert.equal(result.kind, 'draw')
  assert.equal(result.cost, 0)
  assert.equal(result.optimalCount, countAssignments(ids, [['1', '2']]))
  assert.deepEqual(result.edges.map(([from]) => from), [...ids].sort())
  assert.deepEqual(result.edges.map(([, to]) => to).sort(), [...ids].sort())
  for (const [from, to] of result.edges) {
    assert.notEqual(from, to)
    assert.ok(!(['1', '2'].includes(from) && ['1', '2'].includes(to)))
  }
})
