import { randomInt } from 'node:crypto'

type Exclusion = readonly [string, string]

function solve(seats: readonly string[], exclusions: readonly Exclusion[]) {
  if (!Array.isArray(seats) || !Array.isArray(exclusions)) throw new TypeError('Expected arrays')
  if (seats.length > 12) throw new RangeError('At most 12 seats')
  const ids: string[] = [...seats]
  if (new Set(ids).size !== ids.length || ids.some(id => typeof id !== 'string' || !id)) {
    throw new TypeError('Expected distinct nonempty seat IDs')
  }
  ids.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
  const full = (1 << ids.length) - 1
  const allowed = ids.map((_, i) => full ^ (1 << i))
  for (const pair of exclusions) {
    if (!Array.isArray(pair) || pair.length !== 2) throw new TypeError('Expected a pair')
    const i = ids.indexOf(pair[0])
    const j = ids.indexOf(pair[1])
    if (i < 0 || j < 0 || i === j) throw new TypeError('Invalid exclusion')
    allowed[i] &= ~(1 << j)
    allowed[j] &= ~(1 << i)
  }
  const counts = new Int32Array(full + 1).fill(-1)
  const possible = new Int32Array(ids.length)
  counts[0] = 1

  // Each remaining mask determines the row because every step removes one bit.
  function count(row: number, remaining: number): number {
    if (counts[remaining] !== -1) return counts[remaining]
    let total = 0
    for (let bits = remaining & allowed[row]; bits; bits &= bits - 1) {
      const bit = bits & -bits
      const ways = count(row + 1, remaining ^ bit)
      // Every visited prefix is legal. A nonzero suffix puts this edge in a full draw.
      if (ways) possible[row] |= bit
      total += ways
    }
    counts[remaining] = total
    return total
  }
  const total = count(0, full)
  return { ids, total, full, allowed, counts, possible }
}

export function countAssignments(seats: readonly string[], exclusions: readonly Exclusion[]) {
  return solve(seats, exclusions).total
}

export function draw(
  seats: readonly string[],
  exclusions: readonly Exclusion[],
  randomBelow: (limit: number) => number = randomInt,
) {
  const { ids, total, full, allowed, counts, possible } = solve(seats, exclusions)
  if (ids.length < 4) return { kind: 'privacyHold' } as const
  if (!total) return { kind: 'impossible' } as const
  if (possible.some(mask => (mask & (mask - 1)) === 0)) {
    return { kind: 'privacyHold' } as const
  }

  let rank = randomBelow(total)
  if (!Number.isInteger(rank) || rank < 0 || rank >= total) throw new RangeError('Invalid rank')
  let remaining = full
  const edges = ids.map((giver, row) => {
    for (let j = 0; j < ids.length; j++) {
      const bit = 1 << j
      if (!(remaining & allowed[row] & bit)) continue
      const ways = counts[remaining ^ bit]
      if (rank < ways) {
        remaining ^= bit
        return [giver, ids[j]] as const
      }
      rank -= ways
    }
    throw new Error('Inconsistent assignment count')
  })
  return { kind: 'draw', edges, cost: 0, optimalCount: total } as const
}
