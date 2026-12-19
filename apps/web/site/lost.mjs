// Only the missing-document page loads this module. Keep all game state in this page.
const byId = id => document.getElementById(id)
const main = document.querySelector('main')
const start = byId('start'), pause = byId('pause'), controls = byId('controls')
const stay = controls.querySelector('[data-move="0"]')
const arrows = new Map([['ArrowLeft', -1], ['ArrowDown', 0], ['ArrowRight', 1]])
let parcel, lane, target, moves, caught, paused

function nextDrop() {
  const reachable = [1, 2, 3, 4, 5].filter(n => n !== lane && Math.abs(n - lane) <= 3)
  target = reachable[Math.floor(Math.random() * reachable.length)]
  moves = 3
}

function draw() {
  const finished = parcel > 6
  main.classList.toggle('paused', paused)
  byId('sledge').setAttribute('transform', `translate(${lane * 112 - 16} 415)`)
  byId('car').setAttribute('transform', `translate(${target * 112 - 16} 0)`)
  byId('cargo').setAttribute('visibility', caught ? 'visible' : 'hidden')
  byId('drop').classList.toggle('falling', moves < 3)
  byId('drop').setAttribute('transform', `translate(${target * 112 - 16} ${209 + (3 - moves) * 63})`)
  byId('drop').setAttribute('visibility', finished ? 'hidden' : 'visible')
  byId('how').hidden = finished
  controls.hidden = pause.hidden = finished
  for (const button of controls.children) button.disabled = paused
  pause.textContent = paused ? 'Resume' : 'Pause'
  byId('result').textContent = finished ? `${caught} of 6 parcels caught` : paused ? 'Game paused' : `Parcel ${parcel} of 6`
  byId('position').textContent = finished
    ? caught === 6 ? 'All aboard! The parcels made the last train.' : 'The elves can take another trip. Restart to play again.'
    : `Drop ${target} · Sledge ${lane}`
  byId('score').textContent = finished ? '' : `${moves} ${moves === 1 ? 'move' : 'moves'} left · ${caught} caught`
}

function play() {
  parcel = 1
  lane = 3
  caught = 0
  paused = false
  byId('last').textContent = ''
  nextDrop()
  byId('invitation').hidden = true
  byId('game').hidden = false
  main.classList.add('playing')
  draw()
  stay.focus()
}

function move(direction) {
  if (paused || parcel > 6) return
  lane = Math.max(1, Math.min(5, lane + direction))
  byId('last').textContent = ''
  if (--moves === 0) {
    if (lane === target) caught++
    if (++parcel <= 6) {
      byId('last').textContent = lane === target ? 'Caught! ' : 'Missed. '
      nextDrop()
    }
  }
  draw()
  if (parcel > 6) byId('restart').focus()
}

function suspend() {
  if (byId('game').hidden || parcel > 6 || paused) return
  const inGame = byId('game').contains(document.activeElement)
  paused = true
  draw()
  if (inGame) pause.focus({ preventScroll: true })
}

start.onclick = byId('restart').onclick = play
for (const button of controls.children) button.onclick = () => move(Number(button.dataset.move))
byId('game').onkeydown = event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'Escape') suspend()
  if (arrows.has(event.key) && !paused && parcel <= 6) {
    event.preventDefault()
    if (!event.repeat) move(arrows.get(event.key))
  }
}
window.addEventListener('blur', suspend)
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend() })
pause.onclick = () => {
  if (!paused) return suspend()
  paused = false
  draw()
  stay.focus()
}
byId('exit').onclick = () => {
  byId('game').hidden = true
  byId('invitation').hidden = false
  main.classList.remove('playing', 'paused')
  lane = moves = 3
  target = 4
  parcel = 1
  caught = 0
  paused = false
  draw()
  start.focus()
}
byId('parcel-run').hidden = false
