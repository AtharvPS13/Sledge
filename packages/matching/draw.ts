import { randomInt } from 'node:crypto'

type Pair = readonly [string, string]

function checkPairs(pairs: readonly Pair[]) {
  if (!Array.isArray(pairs) || pairs.some(pair => !Array.isArray(pair) || pair.length !== 2)) {
    throw new TypeError('Expected pairs')
  }
}

function checkSeats(seats: readonly string[]) {
  if (!Array.isArray(seats)) throw new TypeError('Expected seats')
  if (seats.length > 12) throw new RangeError('At most 12 seats')
  const unique = new Set(seats)
  if (unique.size !== seats.length || [...unique].some(id => typeof id !== 'string' || !id)) {
    throw new TypeError('Expected distinct nonempty seat IDs')
  }
}

function solve(
  seats: readonly string[],
  exclusions: readonly Pair[],
  previous?: ReadonlyMap<string, string>,
  locks: readonly Pair[] = [],
) {
  checkSeats(seats)
  checkPairs(exclusions)
  const ids = [...seats].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
  const full = (1 << ids.length) - 1
  const allowed = ids.map((_, i) => full ^ (1 << i))
  for (const pair of exclusions) {
    const i = ids.indexOf(pair[0])
    const j = ids.indexOf(pair[1])
    if (i < 0 || j < 0 || i === j) throw new TypeError('Invalid exclusion')
    allowed[i] &= ~(1 << j)
    allowed[j] &= ~(1 << i)
  }
  for (const [from, to] of locks) {
    // A fixed giver must consume this bit, so no competing prefix can finish.
    allowed[ids.indexOf(from)] &= 1 << ids.indexOf(to)
  }
  const counts = new Int32Array(full + 1).fill(-1)
  const costs = new Uint8Array(full + 1)
  const choices = new Int32Array(full + 1)
  const possible = new Int32Array(ids.length)
  counts[0] = 1

  // Each remaining mask determines the row because every step removes one bit.
  function count(row: number, remaining: number): number {
    if (counts[remaining] !== -1) return counts[remaining]
    let total = 0
    let best = Infinity
    for (let j = 0; j < ids.length; j++) {
      const bit = 1 << j
      if (!(remaining & allowed[row] & bit)) continue
      const next = remaining ^ bit
      const ways = count(row + 1, next)
      if (!ways) continue
      const changed = previous && previous.get(ids[row]) !== ids[j]
      const cost = costs[next] + (changed ? 1 : 0)
      if (cost > best) continue
      if (cost < best) {
        best = cost
        total = 0
        choices[remaining] = 0
      }
      choices[remaining] |= bit
      total += ways
    }
    if (total) costs[remaining] = best
    // For an initial draw every feasible edge has zero cost.
    possible[row] |= choices[remaining]
    counts[remaining] = total
    return total
  }
  const total = count(0, full)
  return { ids, total, full, choices, counts, possible, cost: costs[full] }
}

export function countAssignments(seats: readonly string[], exclusions: readonly Pair[]) {
  if (arguments.length > 2) throw new TypeError('Unsupported matching options')
  return solve(seats, exclusions).total
}

export function draw(
  seats: readonly string[],
  exclusions: readonly Pair[],
  randomBelow: (limit: number) => number = randomInt,
) {
  if (arguments.length > 3 || typeof randomBelow !== 'function') {
    throw new TypeError('Unsupported matching options')
  }
  const solution = solve(seats, exclusions)
  if (solution.ids.length < 4) return { kind: 'privacyHold' } as const
  if (!solution.total) return { kind: 'impossible' } as const
  if (solution.possible.some(mask => (mask & (mask - 1)) === 0)) {
    return { kind: 'privacyHold' } as const
  }
  return sample(solution, randomBelow)
}

function sample(solution: ReturnType<typeof solve>, randomBelow: (limit: number) => number) {
  const { ids, total, full, choices, counts, cost } = solution
  let rank = randomBelow(total)
  if (!Number.isInteger(rank) || rank < 0 || rank >= total) throw new RangeError('Invalid rank')
  let remaining = full
  const edges = ids.map(giver => {
    for (let j = 0; j < ids.length; j++) {
      const bit = 1 << j
      if (!(choices[remaining] & bit)) continue
      const ways = counts[remaining ^ bit]
      if (rank < ways) {
        remaining ^= bit
        return [giver, ids[j]] as const
      }
      rank -= ways
    }
    throw new Error('Inconsistent assignment count')
  })
  return { kind: 'draw', edges, cost, optimalCount: total } as const
}

type RepairInput = {
  previous: readonly Pair[]
  exclusions: readonly Pair[]
  departed: readonly string[]
  locks: readonly Pair[]
}

function checkDraw(
  edges: readonly Pair[], ids: string[], exclusions: readonly Pair[], locks: readonly Pair[],
) {
  const recipients = new Map(edges)
  if (edges.length !== ids.length || new Set(recipients.values()).size !== ids.length) {
    throw new TypeError('Invalid assignment')
  }
  for (const id of ids) {
    const to = recipients.get(id)
    if (!to || to === id || !ids.includes(to)) throw new TypeError('Invalid recipient')
  }
  for (const [a, b] of exclusions) {
    if (!recipients.has(a) || !recipients.has(b) || a === b ||
        recipients.get(a) === b || recipients.get(b) === a) {
      throw new TypeError('Invalid exclusion or assignment')
    }
  }
  if (new Map(locks).size !== locks.length ||
      locks.some(([a, b]) => !recipients.has(a) || recipients.get(a) !== b)) {
    throw new TypeError('Invalid purchase lock')
  }
  return recipients
}

export function repair(input: RepairInput, randomBelow: (limit: number) => number = randomInt) {
  if (arguments.length > 2 || typeof randomBelow !== 'function' ||
      Object.keys(input).some(key => !['previous', 'exclusions', 'departed', 'locks'].includes(key))) {
    throw new TypeError('Unsupported matching options')
  }
  checkPairs(input.previous)
  checkPairs(input.exclusions)
  checkPairs(input.locks)
  const ids = input.previous.map(([id]) => id)
  checkSeats(ids)
  const previous = checkDraw(input.previous, ids, input.exclusions, input.locks)
  if (!Array.isArray(input.departed) || input.departed.some(id => !previous.has(id))) {
    throw new TypeError('Unknown departure')
  }
  const exited = new Set(input.departed)
  const survivors = ids.filter(id => !exited.has(id))
  if (survivors.length < 4 || input.locks.some(([a, b]) => exited.has(a) || exited.has(b))) {
    return { kind: 'hold' } as const
  }
  const exclusions = input.exclusions.filter(([a, b]) => !exited.has(a) && !exited.has(b))
  const solution = solve(survivors, exclusions, previous, input.locks)
  if (!solution.total) return { kind: 'hold' } as const
  const result = sample(solution, randomBelow)
  checkDraw(result.edges, survivors, exclusions, input.locks)
  if (result.edges.filter(([a, b]) => previous.get(a) !== b).length !== result.cost) {
    throw new Error('Inconsistent repair cost')
  }
  return result
}
