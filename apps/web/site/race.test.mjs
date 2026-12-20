import assert from 'node:assert/strict'
import test from 'node:test'
import { race, advance, advice, engine, inclination, inkX } from './alpine.mjs'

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

test('four ramp jumps, five spins and Mira’s letter are possible on the same ticket', () => {
  for (const rider of [0, 1, 2]) {
    for (const [roof, boosted] of [[true, true], [true, false], [false, false]]) {
      const g = race(24, rider)
      let previous = 0, spent = false, cueFrames = 0, frames = 0
      while (!g.done) {
        const { d, x, vx } = g
        const line =
          d < 38
            ? -1
            : d < 96
              ? 1.8
              : d < 159
                ? -1.8
                : d < 246
                  ? roof
                    ? 3.2
                    : -1.3
                  : d < 269
                    ? 0
                    : d < 315
                      ? inkX(g.returnLine, d + 2)
                      : d < 375
                        ? -1.6
                        : -0.7
        const turn = Math.abs(line - x) < 0.12 ? 0 : Math.sign(line - x - vx * (d > 110 && d < 148 ? 0.42 : 0.09))
        const reached = (z) => previous < z && d >= z
        const jump =
          [21, 72, 129, 219, 366].some(reached) ||
          (roof && (reached(178) || reached(181) || reached(246))) ||
          g.obstacles.some((o) => reached(o.d - 3.1) && !g.riding)
        const boost = boosted && reached(169)
        const bank = g.bank
        previous = d
        if (advice(g)) cueFrames++
        frames++
        advance(g, { turn, jump, boost }, 1 / 60)
        if (boost) {
          assert.equal(g.bank, bank - 1)
          spent = true
        }
      }
      assert.equal(spent, boosted)
      assert.equal(!!g.boarded, roof)
      assert.equal(g.riding, false)
      assert.equal(g.marks, 7)
      assert.ok(cueFrames / frames < 0.35, String(cueFrames / frames))
      assert.equal(g.d, 404)
      assert.equal(g.lives, 3)
      assert.equal(g.bells, 4)
      assert.equal(g.spins, roof ? 5 : 4)
      assert.equal(g.chain, 4)
      assert.equal(g.letter, true)
      assert.equal(g.route, roof ? 'Express' : 'Arches')
      assert.equal(g.style, roof ? 4950 : 4500)
      assert.equal(g.score, 18)
      assert.ok(g.t < 51)
    }
  }
})

test('jumping for the letter at the first prompt collects the star above the carriage', () => {
  for (const speed of [8.1, 9.1, 11.5]) {
    const g = race(24)
    Object.assign(g, { d: 215, t: 27, x: 3.25, y: 4.2, speed, riding: true, boost: speed > 10 ? 2 : 0 })
    while (g.d < 219 && advice(g) !== 'Jump for the letter!') advance(g, {}, 1 / 60)
    assert.ok(g.d < 219, 'the prompt must precede the star')
    advance(g, { jump: true }, 1 / 60)
    while (g.d < 219) advance(g, {}, 1 / 60)
    assert.equal(g.riding, false)
    assert.equal(g.score, 1)
    while (g.d < 222) advance(g, {}, 1 / 60)
    assert.ok(g.letter)
  }

  // Neither the snow below the carriage nor an empty section of rail has a roof star.
  for (const [y, t] of [[0, 27], [5, 20]]) {
    const miss = race(24)
    Object.assign(miss, { d: 218.99, speed: 8, x: 3.25, y, t, grounded: false })
    advance(miss, {}, 1 / 60)
    assert.equal(miss.score, 0)
  }
})

test('landing back on the red ramp allows a second launch but only one spin award', () => {
  const g = race(24)
  Object.assign(g, { d: 173.05, t: 21.6, x: 3.2, y: 0.58, speed: 8.1, chain: 3 })
  for (let launch = 0; launch < 2; launch++) {
    assert.ok(g.grounded && g.d < 182)
    advance(g, { jump: true }, 1 / 60)
    assert.ok(g.vy > 12)
    advance(g, { jump: true }, 1 / 60)
    while (!g.grounded && !g.done) advance(g, {}, 1 / 60)
    assert.equal(g.spins, 1)
    assert.equal(g.style, 450)
  }
  assert.ok(g.riding)
})

test('a missed launch keeps the chute clear of the approaching carriage', () => {
  const g = race(24)
  Object.assign(g, { d: 180, x: 3.2, y: 1.55, t: 21.8, speed: 10 })
  while (g.d < 197) {
    advance(g, { turn: 1 }, 1 / 60)
    if (g.d >= 187) assert.ok(g.x <= 0.61)
  }
  assert.equal(g.route, 'Chute')
  assert.equal(g.lives, 3)
})

test('one tap on the blue paint queues a spin only for that strip', () => {
  for (const leave of [true, false]) {
    const g = race(24)
    Object.assign(g, { d: 15.1, x: -1.45, speed: 8 })
    advance(g, { jump: true }, 0.02)
    assert.ok(g.grounded)
    while (g.d < 30) advance(g, { turn: leave && g.d < 20 ? 1 : 0 }, 1 / 60)
    assert.equal(g.armed, null)
    assert.equal(g.spins, leave ? 0 : 1)
    assert.equal(g.style, leave ? 0 : 400)
  }
})

test('a straight idle run cannot beat the train, ice breaks can be jumped or shielded', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const g = race(seed)
    while (!g.done) advance(g, {}, 0.1)
    assert.equal(g.lives, 0)
  }
  for (const jump of [false, true]) {
    const g = race(1)
    Object.assign(g, { d: 113, speed: 8, shield: true, chain: 2 })
    advance(g, { jump }, 0.14)
    advance(g, {}, 0.14)
    advance(g, {}, 0.14)
    assert.equal(g.shield, jump)
    assert.equal(g.lives, 3)
    assert.equal(g.chain, jump ? 2 : 0)
  }
})

test('a spin scores once on landing, with one bell and no extra boost charges', () => {
  const g = race(24)
  Object.assign(g, { d: 18.9, x: -1, speed: 8 })
  advance(g, {}, 0.05)
  for (let i = 0; i < 5; i++) advance(g, { jump: true }, 0.13)
  assert.equal(g.bells, 1)
  assert.equal(g.spins, 0)
  assert.equal(g.style, 250)
  for (let i = 0; i < 6; i++) advance(g, {}, 0.13)
  assert.equal(g.spins, 1)
  assert.equal(g.style, 400)
  assert.equal(g.bank, 0)
  assert.ok(g.surge > 0)
  assert.equal(race(24).style, 0)
})

test('steering projects gravity in all four screen rotations and rejects missing axes', () => {
  for (const [beta, gamma, angle] of [
    [0, 15, 0],
    [15, 0, 90],
    [0, -15, 180],
    [-15, 0, 270],
    [-15, 0, -90],
  ]) {
    assert.ok(inclination(beta, gamma, angle) > 0.25)
    assert.ok(inclination(-beta, -gamma, angle) < -0.25)
  }
  assert.equal(inclination(null, 15, 0), undefined)
  assert.equal(inclination(15, NaN, 0), undefined)
})

test('the return line follows the opening, stays clear of ice and awards one optional surge', () => {
  function opening(turn, fps) {
    const g = race(24)
    while (g.d < 39) advance(g, { turn }, 1 / fps)
    return g
  }
  const left = opening(-1, 30)
  const right = opening(1, 60)
  assert.deepEqual(left.returnLine, opening(-1, 120).returnLine)
  assert.notDeepEqual(left.returnLine, right.returnLine)
  for (const g of [left, right]) {
    for (let d = 294; d <= 298; d += 0.1) assert.ok(inkX(g.returnLine, d) - 0.65 > -1.45 + 2.1)
    for (const star of g.stars.slice(12, 15)) {
      assert.equal(star.x, inkX(g.returnLine, star.d))
      Object.assign(g, { d: star.d - 0.03, x: star.x, vx: 0, speed: 8 })
      advance(g, {}, 1 / 120)
      assert.ok(star.caught)
    }
    assert.equal(g.marks, 7)
    assert.equal(g.surge, 1)
    advance(g, {}, 0.05)
    assert.ok(g.surge < 1)
    assert.deepEqual(race(g.seed).opening, [])
  }
  const miss = opening(0, 60)
  Object.assign(miss, { d: 310.97, speed: 8, x: 1, marks: 3 })
  advance(miss, {}, 1 / 120)
  assert.ok(miss.stars[14].caught)
  assert.equal(miss.marks, 3)
  assert.equal(miss.surge, 0)
  assert.equal(miss.lives, 3)
})
