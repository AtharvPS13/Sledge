import assert from 'node:assert/strict'
import test from 'node:test'
import { race, advance, engine } from './lost.mjs'

function drive(seed, rider, roof) {
  const g = race(seed, rider)
  let boarded = false
  while (!g.done) {
    const { d, x, vx } = g
    const line = d < 45 ? -0.5 : d < 95 ? 1.6 : d < 158 ? -1.5 : d < 248 ? (roof ? 3.2 : -1) : d < 315 ? 1 : -1
    const turn = Math.abs(line - x) < 0.15 ? 0 : Math.sign(line - x - vx * (d > 110 && d < 148 ? 0.42 : 0.09))
    const jump =
      g.obstacles.some((o) => o.d - d < 3.4 && o.d - d > 3.15 && !g.riding) ||
      (roof && ((d >= 177 && d < 177.3) || (g.riding && d > 247)))
    advance(g, { turn, jump, boost: roof && d >= 169 && d < 169.3 }, 1 / 60)
    if (g.riding) {
      assert.ok(engine(g.t) - g.d > 5 && engine(g.t) - g.d < 48)
      boarded = true
    }
    assert.ok(g.t < 60)
  }
  assert.equal(boarded, roof)
  assert.equal(g.route, roof ? 'Express' : 'Arches')
  assert.equal(g.d, 404)
  assert.equal(g.score, 18)
  assert.equal(g.lives, 3)
  assert.ok(g.t >= 40 && engine(g.t) < 404)
}

test('all riders can sweep all stars on either route without damage, no boost needed below', () => {
  for (let seed = 0; seed < 24; seed++) {
    const { obstacles, wildlife } = race(seed * 90181)
    assert.ok(wildlife.every(({ verge }) => verge < -5))
    assert.ok(obstacles.slice(1).every((o, i) => o.d - obstacles[i].d >= 16))
    for (let rider = 0; rider < 3; rider++) {
      drive(seed * 90181, rider, false)
      drive(seed * 90181, rider, true)
    }
  }
  assert.equal(engine(51), 404)
  assert.deepEqual(race(28), race(28))
  assert.notDeepEqual(race(28).wildlife, race(29).wildlife)
  assert.notDeepEqual(race(28).obstacles, race(29).obstacles)
})

test('stale first frame after restart leaves the jump queued', () => {
  const g = race(3),
    input = { jump: true }
  advance(g, input, -0.008)
  assert.equal(g.d, 0)
  assert.equal(input.jump, true)
  advance(g, input, 0.01)
  assert.ok(g.y > 0)
  assert.equal(input.jump, false)
})

test('a late train miss drops into the chute, a late finisher loses', () => {
  const g = race(1)
  Object.assign(g, { d: 179, x: 3, y: 1.42, t: 29, speed: 9 })
  for (let i = 0; i < 65; i++) advance(g, { jump: i === 0 }, 0.05)
  assert.equal(g.route, 'Chute')
  assert.ok(g.grounded && g.x < 1)
  assert.equal(g.lives, 3)
  Object.assign(g, { d: 403.9, t: 53 })
  advance(g, {}, 0.1)
  assert.ok(g.done && engine(g.t) > 404)
})

test('a seal absorbs one crossing, a hit slows once, three lost hearts stop the race', () => {
  const g = race(15)
  g.obstacles = [1, 2, 17, 18, 39, 58].map((d) => ({ d, x: 0, width: 2 }))
  g.speed = 8
  g.shield = true
  advance(g, {}, 0.14)
  assert.equal(g.shield, false)
  assert.equal(g.lives, 3)
  while (g.d < 17) advance(g, {}, 0.02)
  assert.equal(g.lives, 2)
  assert.ok(g.speed < 4 && g.guard > 1.45)
  while (!g.done) advance(g, {}, 0.02)
  assert.equal(g.lives, 0)
  assert.ok(g.d >= 58 && g.d < 59)
  const restart = race(15)
  assert.equal(restart.lives, 3)
  assert.equal(restart.guard + restart.score + restart.buffer + restart.boost, 0)
})

test('bank caps at two, boosting spends no stars and offers no immunity', () => {
  const g = race(0)
  g.stars = Array.from({ length: 9 }, (_, i) => ({ d: 1 + i, x: 0 }))
  g.obstacles = [{ d: 12, x: 0, width: 1 }]
  while (g.d < 9) advance(g, {}, 0.02)
  assert.equal(g.bank, 2)
  advance(g, { boost: true }, 0.05)
  assert.equal(g.score, 9)
  assert.equal(g.bank, 1)
  assert.ok(g.boost > 2 && g.speed > 8)
  while (g.d < 12) advance(g, {}, 0.02)
  assert.equal(g.lives, 2)
})
