// The course and its score live only in this document. Ten drawing units = one metre.
const byId = id => document.getElementById(id)
const main = document.querySelector('main'), view = document.querySelector('.pass')
const start = byId('start'), pause = byId('pause'), jump = byId('jump'), glide = byId('glide')
const progress = document.querySelector('progress')
const reduced = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)')
const phone = matchMedia('(max-width: 42rem)')
const finish = 4040
const hill = x => 382 + 42 * Math.sin(x / 155) + 16 * Math.sin(x / 79)
const slope = x => (hill(x + 5) - hill(x - 5)) / 10
const place = (node, x, y, extra = '') => node.setAttribute('transform', `translate(${x} ${y}) ${extra}`)
function sprites(id, count, shape, href) {
  return Array.from({ length: count }, (_, i) => {
    const node = document.createElementNS(view.namespaceURI, shape)
    if (href) node.setAttribute('href', '#' + href)
    else node.setAttribute('r', 1 + i % 3 * .6)
    byId(id).append(node)
    return node
  })
}
const trees = sprites('trees', 6, 'use', 'fir')
const flakes = sprites('snowfall', 44, 'circle')
const dust = sprites('powder-trail', 14, 'circle')
const stars = sprites('stars', 18, 'use', 'spark').map((node, i) => {
  const x = 360 + Math.floor(i / 3) * 650 + (i % 3) * 60
  const high = Math.floor(i / 3) % 2 === 1
  return { node, x, y: hill(x) - (high ? i % 3 === 1 ? 154 : 136 : 42), high, caught: false }
})
let x, y, speed, velocity, frame, last, paused, score, turn
const running = () => !byId('game').hidden && !paused && x < finish
function render() {
  const width = phone.matches ? 570 : 1000
  const seat = width * .25
  view.setAttribute('viewBox', '0 0 ' + width + ' 500')
  place(byId('sun'), phone.matches ? -270 : 0, 0)
  place(byId('far'), -(x * .08 % 1000), 0)
  place(byId('near'), -(x * .34 % 1000), 0)
  let track = ''
  for (let i = -10; i <= width + 10; i += 10) track += (i === -10 ? 'M' : 'L') + i + ' ' + hill(x + i - seat)
  byId('ground').setAttribute('d', track + 'V510H-10Z')
  byId('trail').setAttribute('d', track)
  place(byId('trail'), 0, 34)
  const height = hill(x) - y
  const angle = Math.atan(slope(x)) * 180 / Math.PI
  place(byId('shadow'), seat, hill(x), `rotate(${angle}) scale(${1 - height / 360} 1)`)
  place(byId('sledge'), seat, y, `rotate(${height > 1 ? velocity * .043 : angle}) scale(.8)`)
  byId('sledge').classList.toggle('airborne', height > 1)
  byId('scarf').setAttribute('transform', `rotate(${5 * Math.sin(x / 15)} -8 -54)`)
  trees.forEach((tree, i) => {
    const left = (i * 207 + 1200 - x * .78 % 1200) % 1200 - 85
    place(tree, left, hill(x + left - seat) + 12, `scale(${.29 + i % 3 * .21})`)
  })
  for (const star of stars) {
    const visible = !star.caught && !byId('game').hidden && star.x - x >= -seat - 20 && star.x - x < width
    star.node.style.display = visible ? '' : 'none'
    if (visible) place(star.node, seat + star.x - x, star.y)
  }
  flakes.forEach((flake, i) => place(flake, (i * 173 + 5000 - x * (.25 + i % 4 * .2)) % 1000, (i * 97 + x * .11) % 490))
  dust.forEach((dot, i) => {
    const t = (x / 75 + i / dust.length) % 1
    place(dot, seat - 32 - 76 * t, hill(x - 32 - 76 * t) - (14 + i % 5 * 5) * Math.sin(t * Math.PI), `scale(${height > 1 ? 0 : 1 - t})`)
  })
  const metres = Math.floor(x / 10)
  if (progress.value !== metres || !byId('distance').textContent) {
    progress.value = metres
    byId('distance').textContent = metres + ' m'
  }
  const tally = score + ' / ' + stars.length
  const counter = byId('score')
  if (counter.textContent !== tally) {
    counter.textContent = tally
    if (score && !reduced.matches) counter.classList.add('catch')
  }
}
function controls() {
  const done = x >= finish
  jump.hidden = pause.hidden = done
  glide.hidden = done || !reduced.matches
  jump.disabled = glide.disabled = paused
  pause.textContent = paused ? 'Resume' : 'Pause'
  byId('result').textContent = done ? `Home for Christmas! ${score} stars collected.`
    : paused ? 'Game paused'
    : reduced.matches ? `Group ${turn + 1} of 6 · ${stars[turn * 3].high ? 'High' : 'Low'} stars. Jump for high, glide for low.`
    : 'Tap the snow or press ↑ to jump for the stars.'
  if (done) byId('restart').focus()
}
function tick(now) {
  if (!running()) return
  // A frame stamped before resume must not move the sleigh or consume a queued jump.
  if (now <= last) {
    frame = requestAnimationFrame(tick)
    return
  }
  const dt = Math.min((now - last) / 1000, .04)
  last = now
  speed = Math.max(180, Math.min(310, speed + (slope(x) * 230 + (242 - speed) * .8) * dt))
  const grounded = y === hill(x) && velocity === 0
  x = Math.min(finish, x + speed * dt)
  velocity += 1050 * dt
  y += velocity * dt
  if (grounded || y >= hill(x)) {
    y = hill(x)
    velocity = 0
  }
  for (const star of stars) {
    if (!star.caught && Math.abs(star.x - x) < 39 && Math.abs(star.y - y + 38) < 43) {
      star.caught = true
      score++
    }
  }
  render()
  if (x === finish) controls()
  else frame = requestAnimationFrame(tick)
}
function resume() {
  paused = false
  controls()
  jump.focus({ preventScroll: true })
  last = performance.now()
  if (!reduced.matches) frame = requestAnimationFrame(tick)
}
function suspend() {
  if (!running()) return
  cancelAnimationFrame(frame)
  paused = true
  controls()
  if (byId('game').contains(document.activeElement) || document.activeElement === document.body)
    pause.focus({ preventScroll: true })
}
function reset(play) {
  cancelAnimationFrame(frame)
  x = velocity = turn = score = 0
  speed = 200
  y = hill(0)
  for (const star of stars) star.caught = false
  main.classList.toggle('playing', play)
  byId('directions').hidden = play
  byId('game').hidden = !play
  render()
  if (play) resume()
}
function ride(leap) {
  if (!running()) return
  if (reduced.matches) {
    for (const star of stars.slice(turn * 3, turn * 3 + 3)) {
      if (leap === star.high && !star.caught && star.x + 39 >= x) {
        star.caught = true
        score++
      }
    }
    x = ++turn === 6 ? finish : Math.max(x, stars[turn * 3].x - 360)
    y = hill(x)
    velocity = 0
    render()
    controls()
  } else if (leap && y === hill(x)) velocity = -480 + speed * slope(x) * .45
}
byId('score').onanimationend = e => e.target.classList.remove('catch')
start.onclick = byId('restart').onclick = () => reset(true)
jump.onclick = () => ride(true)
view.onclick = () => {
  if (!running()) return
  jump.focus({ preventScroll: true })
  ride(true)
}
glide.onclick = () => ride(false)
pause.onclick = () => paused ? resume() : suspend()
byId('exit').onclick = () => { reset(false); start.focus() }
byId('game').onkeydown = event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'Escape') suspend()
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault()
    if (!event.repeat) ride(event.key === 'ArrowUp')
  }
}
window.addEventListener('blur', suspend)
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend() })
phone.addEventListener('change', render)
reduced.addEventListener('change', () => {
  if (byId('game').hidden || x >= finish) return
  suspend()
  // Keep the score and skip only groups already behind the sledge.
  turn = Math.floor(stars.filter(star => star.x + 39 < x).length / 3)
  if (turn === 6) {
    x = finish
    y = hill(x)
    render()
  }
  controls()
})
reset(false)
start.hidden = false
