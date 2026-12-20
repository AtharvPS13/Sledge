import { useLayoutEffect, useRef, useState } from 'react'
import { Sledge } from './Scenery.tsx'

// Load only on request. Keep failed module URLs out of the next import's cache.
let assets: Promise<{ load: () => Promise<(source: HTMLElement, onExit: () => void) => () => void> }> | undefined
let attempt = 0
function load() {
  if (!assets) {
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    sheet.href = '/lost.css'
    const ready = new Promise<void>((resolve, reject) => {
      sheet.onload = () => resolve()
      sheet.onerror = reject
      document.head.append(sheet)
    })
    const moduleUrl = '/lost.js' + (attempt ? '#retry=' + attempt : '')
    assets = Promise.all([import(moduleUrl), ready]).then(([game]) => game).catch(error => {
      sheet.remove()
      assets = undefined
      attempt++
      throw error
    })
  }
  return assets!
}

export function Play() {
  const source = useRef<HTMLButtonElement>(null)
  const close = useRef<(() => void) | undefined>(undefined)
  const request = useRef(0)
  const position = useRef(0)
  const [state, setState] = useState('idle')
  useLayoutEffect(() => () => close.current?.(), [])
  function restore() {
    close.current = undefined
    source.current?.focus({ preventScroll: true })
    window.scrollTo(0, position.current)
  }
  async function play() {
    // Loading and failure feedback can move the centred Profile card at high zoom.
    if (state === 'idle') position.current = window.scrollY
    const id = ++request.current
    setState('loading')
    try {
      const game = await load()
      if (!source.current || request.current !== id) return
      const mount = await game.load()
      if (!source.current || request.current !== id) return
      setState('idle')
      close.current = mount(source.current, restore)
    } catch {
      if (source.current && id === request.current) setState('failed')
    }
  }
  return <>
    <button type="button" className="race-pass" ref={source} onClick={play} disabled={state !== 'idle'} aria-live="polite">
      <Sledge/>
      <span>{state === 'loading' ? 'Opening…' : 'Play Alpine Express'}</span>
    </button>
    {state === 'loading' && <button type="button" onClick={() => {
      request.current++
      setState('idle')
      requestAnimationFrame(restore)
    }}>Cancel</button>}
    {state === 'failed' && <div>
      <p role="alert">The race couldn’t load. Check your connection.</p>
      <button data-action="primary" type="button" onClick={play}>Retry</button>
      <button data-action="secondary" type="button" onClick={() => {
        setState('idle')
        requestAnimationFrame(restore)
      }}>Back</button>
    </div>}
  </>
}
