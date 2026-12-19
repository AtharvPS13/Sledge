import { useLayoutEffect, useRef, useState } from 'react'

// Load only on request. Keep failed module URLs out of the next import's cache.
let assets: Promise<{ mount: (source: HTMLElement, onExit: () => void) => () => void }> | undefined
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
  const [state, setState] = useState('idle')
  useLayoutEffect(() => () => close.current?.(), [])
  async function play() {
    setState('loading')
    try {
      const game = await load()
      if (!source.current) return
      setState('idle')
      close.current = game.mount(source.current, () => { close.current = undefined })
    } catch {
      setState('failed')
    }
  }
  return <>
    <button type="button" ref={source} onClick={play} disabled={state !== 'idle'}>Play Alpine Express</button>
    {state === 'loading' && <p role="status">Opening the platform…</p>}
    {state === 'failed' && <div>
      <p role="alert">The race couldn’t load. Check your connection.</p>
      <button type="button" onClick={play}>Retry</button>
      <button type="button" onClick={() => {
        setState('idle')
        requestAnimationFrame(() => source.current?.focus())
      }}>Back</button>
    </div>}
  </>
}
