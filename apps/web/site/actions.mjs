// The room app can also load the standalone race bundle. Install once per page.
if (typeof document !== 'undefined' && !document.documentElement.hasAttribute('data-alpine-actions')) {
  document.documentElement.setAttribute('data-alpine-actions', '')
  const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)')
  function follow(event) {
    if (still.matches || !event.isPrimary) return
    const button = event.target.closest('[data-action="primary"], [data-action="secondary"]')
    if (!button || button.matches(':disabled,[aria-disabled=true]')) return
    const { left, width } = button.getBoundingClientRect()
    const day = Math.max(0, Math.min(1, (event.clientX - left) / width))
    button.style.setProperty('--day', day.toFixed(3))
  }
  document.addEventListener('pointermove', follow, { passive: true })
  document.addEventListener('pointerdown', follow, { passive: true })
}
