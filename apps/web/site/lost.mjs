// Only the launchers run before Play. A failed module needs a fresh module-map key.
let pending, attempt = 0
export function load() {
  const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches
  const suffix = attempt ? '#retry=' + attempt : ''
  const game = '/alpine.js' + suffix
  const art = '/models.js' + suffix
  pending ??= Promise.all([import(game), still ? null : import(art)])
    .then(([race, models]) => (source, exit) => race.mount(source, exit, models?.default))
    .catch(error => {
      attempt++
      throw error
    })
    .finally(() => { pending = undefined })
  return pending
}

const launch = document.querySelector('[data-alpine-launch]')
if (launch) {
  const panel = document.createElement('div')
  launch.after(panel)
  launch.hidden = false
  let request = 0
  function back() {
    request++
    panel.replaceChildren()
    launch.disabled = false
    launch.focus({ preventScroll: true })
  }
  async function play() {
    const id = ++request
    launch.disabled = true
    panel.innerHTML = '<p role="status">Opening Alpine Express…</p><button>Cancel</button>'
    panel.lastElementChild.onclick = back
    panel.lastElementChild.focus()
    try {
      const mount = await load()
      if (id !== request) return
      panel.replaceChildren()
      launch.disabled = false
      mount(launch)
    } catch {
      if (id !== request) return
      panel.innerHTML = '<p role="alert">The race couldn’t load.</p><button>Retry</button> <button>Back</button>'
      panel.querySelector('button').onclick = play
      panel.lastElementChild.onclick = back
      panel.querySelector('button').focus()
    }
  }
  launch.onclick = play
}
