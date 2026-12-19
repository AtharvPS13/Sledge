import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countAssignments, draw, repair } from './draw.ts'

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

type Pair = readonly [string, string]

function pairs(ids: string[]) {
  return ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b] as const))
}

function legalOrders(ids: string[], vetoes: readonly Pair[]) {
  // Reject illegal prefixes before materialising all 9! survivor permutations.
  const choices = ids.map(from => ids.filter(to => from !== to && !vetoes.some(
    ([a, b]) => (from === a && to === b) || (from === b && to === a))))
  const orders: string[][] = []
  const order: string[] = []
  function visit() {
    if (order.length === ids.length) {
      orders.push([...order])
      return
    }
    for (const to of choices[order.length]) {
      if (order.includes(to)) continue
      order.push(to)
      visit()
      order.pop()
    }
  }
  visit()
  return orders
}

test('counts, holds and ranks match permutations for every veto subset through five seats', () => {
  for (let n = 0; n <= 5; n++) {
    const ids = seats(n)
    const all = pairs(ids)
    for (let mask = 0; mask < 2 ** all.length; mask++) {
      const vetoes = all.filter((_, i) => mask & (1 << i))
      const expected = legalOrders(ids, vetoes)
      assert.equal(countAssignments(ids, vetoes), expected.length)
      const forced = ids.some((_, i) => new Set(expected.map(order => order[i])).size === 1)
      if (n < 4 || forced || !expected.length) {
        const kind = n < 4 || forced ? 'privacyHold' : 'impossible'
        assert.deepEqual(draw(ids, vetoes, noRandomness), { kind })
        continue
      }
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

test('larger draws match the count and both rank boundaries through eight seats', () => {
  for (const n of [6, 7, 8]) {
    const ids = seats(n)
    const vetoes = pairs(ids).filter((_, i) => i % 4 === 0)
    const expected = legalOrders(ids, vetoes)
    assert.equal(countAssignments(ids, vetoes), expected.length)
    for (const rank of [0, expected.length - 1]) {
      const result = draw(ids, vetoes, () => rank)
      assert.equal(result.kind, 'draw')
      assert.deepEqual(result.edges, ids.map((id, i) => [id, expected[rank][i]]))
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

const rehearsal = {
  previous: [
    ['1', '4'], ['2', '8'], ['3', '6'], ['4', '7'], ['5', '10'],
    ['6', '9'], ['7', '2'], ['8', '5'], ['9', '1'], ['10', '3'],
  ],
  exclusions: [['1', '7'], ['2', '5'], ['3', '9'], ['6', '10']],
  departed: ['4'],
  locks: [['2', '8'], ['5', '10']],
} as const

test('each optimal repair matches independent enumeration of the ten-person example', () => {
  const { previous, exclusions, locks, departed } = rehearsal
  const old = new Map<string, string>(previous)
  const fixed = new Map<string, string>(locks)
  const survivors = [...old.keys()].filter(id => id !== departed[0]).sort()
  const free = survivors.filter(id => !fixed.has(id))
  const targets = survivors.filter(id => !locks.some(([, to]) => id === to))
  const legal = (from: string, to: string) => from !== to && !exclusions.some(
    ([a, b]) => (a === from && b === to) || (a === to && b === from))
  assert.ok(previous.every(([from, to]) => legal(from, to)))

  const candidates = permutations(targets)
  assert.equal(candidates.length, 5040)
  const histogram = Array(survivors.length + 1).fill(0)
  const optimal = []
  for (const order of candidates) {
    if (!free.every((from, i) => legal(from, order[i]))) continue
    const changes = free.filter((from, i) => old.get(from) !== order[i]).length
    histogram[changes]++
    if (changes === 2) {
      optimal.push(survivors.map(id => [id, fixed.get(id) ?? order[free.indexOf(id)]]))
    }
  }
  assert.deepEqual(histogram, [0, 0, 4, 16, 74, 210, 378, 334, 0, 0])
  assert.equal(histogram.reduce((a, b) => a + b), 1016)

  for (const [rank, edges] of optimal.entries()) {
    const result = repair(rehearsal, limit => {
      assert.equal(limit, 4)
      return rank
    })
    assert.deepEqual(result, { kind: 'draw', edges, cost: 2, optimalCount: 4 })
  }
})

const cycle = {
  previous: [['1', '2'], ['2', '3'], ['3', '4'], ['4', '5'], ['5', '1']],
  exclusions: [],
  locks: [['4', '5']],
  departed: ['3'],
} as const

test('one change suffices after a five-person exit and a protected gift stays put', () => {
  assert.deepEqual(repair(cycle), {
    kind: 'draw', cost: 1, optimalCount: 1,
    edges: [['1', '2'], ['2', '4'], ['4', '5'], ['5', '1']],
  })
})

test('a departure at either end of a lock holds before sampling', () => {
  for (const id of ['2', '8', '5', '10']) {
    assert.deepEqual(repair({ ...rehearsal, departed: [id] }, noRandomness), { kind: 'hold' })
  }
})

test('hold when fewer than four remain or locks leave no legal repair', () => {
  assert.deepEqual(repair({ ...cycle, departed: ['2', '3'] }, noRandomness), { kind: 'hold' })
  assert.deepEqual(repair({
    ...cycle, exclusions: [['2', '4']], locks: [['1', '2'], ['4', '5'], ['5', '1']],
  }, noRandomness), { kind: 'hold' })
})

test('multiple departures are repaired against the last visible draw in one pass', () => {
  const result = repair({ ...rehearsal, departed: ['4', '9'] })
  assert.equal(result.kind, 'draw')
  // Giver 1 cannot take either freed recipient (self or veto), so a third change is necessary.
  assert.equal(result.cost, 3)
  assert.equal(result.optimalCount, 6)
  assert.equal(result.edges.length, 8)
  assert.ok(result.edges.every(([a, b]) => ![a, b].includes('4') && ![a, b].includes('9')))
})

test('a third protected giver can reduce the number of optima without forcing a hold', () => {
  const result = repair({ ...rehearsal, locks: [...rehearsal.locks, ['8', '5']] })
  assert.equal(result.kind, 'draw')
  assert.equal(result.optimalCount, 3)
  assert.equal(result.cost, 2)
  assert.equal(new Map(result.edges).get('8'), '5')
})

test('reject invalid previous draws before removing departed players', () => {
  assert.throws(() => repair({ ...rehearsal,
    exclusions: [['1', '4'], ...rehearsal.exclusions.slice(1)] }), TypeError)
  assert.throws(() => repair({ ...cycle, previous: [...cycle.previous, ['1', '2']] }), TypeError)
  for (const to of ['1', '3', 'unknown']) {
    assert.throws(() => repair({ ...cycle, previous: [['1', to], ...cycle.previous.slice(1)] }), TypeError)
  }
  assert.throws(() => repair({ ...cycle, exclusions: [['3', 'unknown']] }), TypeError)
  assert.throws(() => repair({ ...cycle, departed: ['unknown'] }), TypeError)
})

test('reject duplicate or invented locks instead of silently replacing obligations', () => {
  assert.throws(() => repair({ ...cycle, locks: [...cycle.locks, ...cycle.locks] }), TypeError)
  assert.throws(() => repair({ ...cycle, locks: [['1', '4']] }), TypeError)
  assert.throws(() => repair({ ...cycle, locks: [['unknown', '2']] }), TypeError)
  // @ts-expect-error incomplete backend input cannot be treated as an empty lock set
  assert.throws(() => repair({ ...cycle, locks: undefined }), TypeError)
})

test('unsupported matching rules cannot silently fall back to reciprocal gifts', () => {
  const unsupported = { ...cycle, noReciprocal: true }
  assert.throws(() => repair(unsupported), TypeError)
  // @ts-expect-error JavaScript callers cannot supply matching options in place of randomness
  assert.throws(() => draw(four, [], { noReciprocal: true }), TypeError)
  // @ts-expect-error the counter has no optional rules
  assert.throws(() => countAssignments(four, [], { noReciprocal: true }), TypeError)
})

function checkRepair(input: Parameters<typeof repair>[0], survivors: string[], orders: string[][]) {
  const old = new Map(input.previous)
  const { locks } = input
  const valid = orders.filter(order => locks.every(([from, to]) =>
    order[survivors.indexOf(from)] === to))
  if (survivors.length < 4 || !valid.length) {
    assert.deepEqual(repair(input, noRandomness), { kind: 'hold' })
    return
  }
  const changes = valid.map(order =>
    survivors.filter((id, i) => old.get(id) !== order[i]).length)
  const cost = Math.min(...changes)
  const optimal = valid.filter((_, i) => changes[i] === cost)
  for (const [rank, order] of optimal.entries()) {
    const edges = survivors.map((id, i) => [id, order[i]])
    const result = repair(input, limit => {
      assert.equal(limit, optimal.length)
      return rank
    })
    assert.deepEqual(result, { kind: 'draw', edges, cost, optimalCount: optimal.length })
  }
  for (const rank of [-1, optimal.length]) {
    assert.throws(() => repair(input, () => rank), RangeError)
  }
  return cost
}

test('every single exit in the ten-person rehearsal before and after purchases', () => {
  const { previous, exclusions } = rehearsal
  const ids = previous.map(([id]) => id).sort()
  const before: number[] = []
  const after: number[] = []
  for (const id of ids) {
    const survivors = ids.filter(other => other !== id)
    const orders = legalOrders(survivors, exclusions)
    for (const locks of [[], rehearsal.locks]) {
      const input = { previous, exclusions, locks, departed: [id] }
      if (locks.some(([from, to]) => from === id || to === id)) {
        assert.deepEqual(repair(input, noRandomness), { kind: 'hold' })
        continue
      }
      const cost = checkRepair(input, survivors, orders)
      assert.ok(cost !== undefined, 'a departure outside the protected pairs must be repairable')
      const costs = locks.length ? after : before
      costs.push(cost)
    }
  }
  for (const [costs, repairs, mean] of [[before, 10, 1.4], [after, 6, 1.5]] as const) {
    assert.equal(costs.length, repairs)
    assert.equal(costs.reduce((sum, cost) => sum + cost, 0) / repairs, mean)
    assert.equal(Math.max(...costs), 2)
  }
})

test('repairs preserve locks and match every minimum-change rank through eight seats', () => {
  for (let n = 5; n <= 8; n++) {
    const ids = seats(n)
    for (let step = 1; step < n; step++) {
      const previous = ids.map((from, i) => [from, ids[(i + step) % n]] as const)
      const old = new Map(previous)
      const exclusions = pairs(ids).filter(([a, b], i) =>
        i % 3 === 0 && old.get(a) !== b && old.get(b) !== a)

      for (const departed of [[ids[0]], [ids[1], ids[n - 1]]]) {
        const survivors = ids.filter(id => !departed.includes(id))
        const orders = legalOrders(survivors, exclusions)
        const intact = previous.filter(([a, b]) => survivors.includes(a) && survivors.includes(b))
        const incident = previous.filter(([a]) => departed.includes(a))
        for (const locks of [[], intact.slice(0, 1), intact.slice(0, 2), incident]) {
          const input = { previous, exclusions, departed, locks }
          checkRepair(input, survivors, orders)
        }
      }
    }
  }
})

test('changing either endpoint of a protected edge invalidates the lock', () => {
  for (const [from, to] of rehearsal.locks) {
    for (const [id] of rehearsal.previous) {
      if (id !== from) assert.throws(() => repair({ ...rehearsal, locks: [[id, to]] }), TypeError)
      if (id !== to) assert.throws(() => repair({ ...rehearsal, locks: [[from, id]] }), TypeError)
    }
  }
})
