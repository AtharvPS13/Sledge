import { useEffect, useRef, useState, type PointerEvent as PrintPointer } from 'react'

// Read from the fixed print, never the moving part under the pointer.
export const followPointer = {
  onPointerMove({ currentTarget: print, pointerType, clientX, clientY }: PrintPointer<SVGSVGElement | HTMLDivElement>) {
    if (pointerType !== 'mouse' || !matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)').matches) return
    const box = print.getBoundingClientRect()
    print.style.setProperty('--across', String(2 * (clientX - box.left) / box.width - 1))
    print.style.setProperty('--down', String(2 * (clientY - box.top) / box.height - 1))
  },
  onPointerLeave({ currentTarget: print }: PrintPointer<SVGSVGElement | HTMLDivElement>) {
    print.style.removeProperty('--across')
    print.style.removeProperty('--down')
  },
}

export function lookAt(surface: HTMLElement, x: number, y: number) {
  const length = Math.max(50, Math.hypot(x, y))
  surface.style.setProperty('--look-x', `${2.2 * x / length}px`)
  surface.style.setProperty('--look-y', `${1.6 * y / length}px`)
}

export function lookAhead(surface: HTMLElement) {
  surface.style.removeProperty('--look-x')
  surface.style.removeProperty('--look-y')
}

// Use the print's 1600 × 1000 coordinates so the flakes land on the gable at every crop.
export function Snow() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const layer = canvas.current!
    const station = layer.closest<HTMLElement>('.station-scene')
    const surface = station ?? layer.parentElement!
    const elf = surface.querySelector('.platform .gaze')
    const enabled = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)')
    const context = layer.getContext('2d')
    if (!context) return
    const ctx = context
    ctx.setTransform(layer.width / 1600, 0, 0, layer.height / 1000, 0, 0)
    ctx.fillStyle = '#fffaf0'
    const flakes = Array.from({ length: 180 }, (_, i) => ({
      x: Math.random() * 1600, y: Math.random() * 1000, vx: 0, vy: 0,
      size: 1.4 + i % 5 * .52, phase: i * 2.4, rest: 0,
    }))
    let frame = 0, last = 0, slow = 0
    function release() {
      lookAhead(surface)
    }
    function stop() {
      cancelAnimationFrame(frame)
      layer.hidden = true
      frame = last = 0
      release()
    }
    function paint(now: number) {
      frame = requestAnimationFrame(paint)
      if (now - last < 32) return
      slow = last && now - last > 85 ? slow + 1 : 0
      if (slow >= 4) return stop()
      const dt = Math.min(.06, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, 1600, 1000)
      for (const f of flakes) {
        if (f.rest && now >= f.rest) {
          f.y = -5
          f.rest = 0
        }
        if (!f.rest) {
          f.x += (Math.sin(now / 1450 + f.phase) * 16 + 8 + f.vx) * dt
          const before = f.y
          f.y += (f.size * 17 + f.vy) * dt
          f.vx *= 1 - 4 * dt
          f.vy *= 1 - 4 * dt
          const slope = Math.abs(f.x - 1174)
          const roof = 315 + slope * 1.045
          if (station && slope < 199 && before < roof && f.y >= roof) {
            f.y = roof
            f.rest = now + 3500
          }
          if (f.y > 1005) f.y = -5
          if (f.x > 1605) f.x = -5
          if (f.x < -5) f.x = 1605
        }
        ctx.globalAlpha = f.size * .24 * (f.rest ? Math.min(1, (f.rest - now) / 850) : 1)
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    function start() {
      if (!enabled.matches || document.hidden) return stop()
      if (!frame && slow < 4) {
        layer.hidden = false
        frame = requestAnimationFrame(paint)
      }
    }
    function drift(e: PointerEvent) {
      if (!frame || e.pointerType !== 'mouse' || e.target !== surface ||
          e.buttons || document.querySelector('dialog[open]')) return release()
      const bounds = layer.getBoundingClientRect()
      const x = (e.clientX - bounds.left) * 1600 / bounds.width
      const y = (e.clientY - bounds.top) * 1000 / bounds.height
      if (elf) {
        const face = elf.getBoundingClientRect()
        lookAt(surface, e.clientX - face.x - face.width / 2, e.clientY - face.y - face.height / 2)
      }
      // Push only nearby flakes. They keep their momentum as they fall back into the wind.
      for (const f of flakes) {
        const dx = f.x - x, dy = f.y - y
        const distance = Math.hypot(dx, dy)
        if (distance >= 145) continue
        const gust = (1 - distance / 145) * 430
        f.rest = 0
        f.vx = gust * dx / (distance || 1)
        f.vy = gust * (dy / (distance || 1) - .55)
      }
    }
    const events = new AbortController()
    const options = { signal: events.signal, passive: true }
    surface.addEventListener('pointermove', drift, options)
    for (const event of ['pointerleave', 'pointerdown', 'pointercancel']) surface.addEventListener(event, release, options)
    window.addEventListener('scroll', release, options)
    window.addEventListener('blur', stop, options)
    window.addEventListener('focus', start, options)
    document.addEventListener('visibilitychange', start, options)
    enabled.addEventListener('change', start, options)
    start()
    return () => { events.abort(); stop() }
  }, [])
  return <canvas ref={canvas} width="960" height="600" className="snow" aria-hidden="true" hidden/>
}

function StationClock() {
  const [now, setTime] = useState(() => new Date())
  useEffect(() => {
    let timer: number
    function update() {
      window.clearTimeout(timer)
      if (document.hidden) return
      const time = new Date()
      setTime(time)
      timer = window.setTimeout(update, 60_000 - time.getTime() % 60_000)
    }
    update()
    window.addEventListener('focus', update)
    window.addEventListener('pageshow', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', update)
      window.removeEventListener('pageshow', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const hours = now.getHours(), minutes = now.getMinutes()
  const value = [hours, minutes].map(n => String(n).padStart(2, '0')).join(':')
  const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return (
    <time className="station-clock" dateTime={value}>
      <svg viewBox="-65 -65 130 130" aria-hidden="true">
        <circle r="62" fill="#1d3e78" stroke="#f0bb6e" strokeWidth="6"/>
        <circle r="50" fill="#ffe3a3"/>
        {Array.from({ length: 12 }, (_, i) =>
          <path key={i} d={i % 3 ? 'M0-44v6' : 'M0-45v10'} stroke="#8c4326"
            strokeWidth={i % 3 ? 3 : 5} transform={`rotate(${i * 30})`}/>)}
        <g strokeLinecap="round">
          <path className="hour-hand" d="M0 3V-25" stroke="#502527" strokeWidth="8"
            transform={`rotate(${hours % 12 * 30 + minutes / 2})`}/>
          <path className="minute-hand" d="M0 5V-38" stroke="#502527" strokeWidth="4.5"
            transform={`rotate(${minutes * 6})`}/>
        </g>
        <circle r="4" fill="#b33723" stroke="#502527" strokeWidth="2"/>
      </svg>
      <span>Station clock, {time} local time</span>
    </time>
  )
}

export function StationScene({ effects, toggle }: { effects: boolean; toggle: () => void }) {
  return <div className="station-scene">
    <div className="station-print">
      <Platform/>
      {effects && <Snow/>}
      <StationClock/>
    </div>
    <button type="button" className="snow-switch" aria-label="Snow effects" aria-pressed={effects} onClick={toggle}>
      <svg viewBox="-13 -13 26 26" aria-hidden="true" stroke="currentColor" strokeWidth="1.6" fill="none">
        {[0,60,120].map(a => <path key={a} d="M0-12v24M-4-9l4 4 4-4M-4 9l4-4 4 4" transform={`rotate(${a})`}/>)}
        {!effects && <path d="M-10-10 10 10" strokeWidth="2.5" strokeLinecap="round"/>}
      </svg>
    </button>
  </div>
}

export function SleighSpinner() {
  return <span className="sleigh-spinner" aria-hidden="true">
    <svg viewBox="0 0 80 80">
      <circle cx="40" cy="40" r="29" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round"/>
      <path fill="currentColor" d="M40 25Q41 39 52 40Q41 41 40 55Q39 41 28 40Q39 39 40 25"/>
    </svg>
    <Sledge/>
  </span>
}

// The same little porter turns up beside the front door and on the ticket office's paper slips.
function Gnome() {
  return <g id="porter">
    <g id="peppermint" transform="rotate(12 107 96)">
      <path d="M108 153V50a13 13 0 0 1 26 0" fill="none" stroke="#fff2d4" strokeWidth="11" strokeLinecap="round"/>
      <path d="M103 140l10-10m-10-8 10-10m-10-8 10-10m-10-8 10-10m-10-8 10-10m-10-9 12-6m4-12 5 11m4 3 10-3"
        fill="none" stroke="#bc3826" strokeWidth="6"/>
      <path fill="#1d3e78" d="M108 74Q83 73 79 58l14 3 2-7q14 6 13 20m0 0q7-19 28-20l-2 9 6 2q-12 13-32 9Z"/>
      <circle cx="107" cy="74" r="7" fill="#d34529"/>
    </g>
    <path fill="#302633" d="M26 134h28v22H14q-2-13 12-13zm39 0h26v8q23-2 22 14H65Z"/>
    <path fill="#832922" d="M13 137q0-54 34-76l31 4q24 22 23 72Q60 151 13 137Z"/>
    <path fill="#c23d25" d="M27 128q2-39 21-57l27 3q19 28 17 56Z"/>
    <path d="M15 117q44 10 84 0" fill="none" stroke="#42222a" strokeWidth="12"/>
    <rect x="58" y="114" width="20" height="14" fill="#482229" stroke="#f7b554" strokeWidth="4"/>
    <path fill="#ffefd2" d="M20 66q-2 28 29 42l18 4-6-8q29 1 39-8-16-1-18-22l-8-13Z"/>
    <path fill="#e6bd8c" d="M22 72q3 23 31 32Q37 95 40 66Z"/>
    <path fill="#a7281e" d="M19 66Q26 8 102 9 68 24 83 67Z"/>
    <path fill="#ce4927" d="M26 54Q31 21 91 10 68 23 67 50Z"/>
    <circle cx="104" cy="11" r="10" fill="#fff6db"/>
    <path d="M17 68q30-18 68-6" fill="none" stroke="#ffd385" strokeWidth="15" strokeLinecap="round"/>
    <path d="M19 68q28-14 65-6" fill="none" stroke="#ae5733" strokeWidth="4" strokeDasharray="2 6"/>
    <g className="gaze"><ellipse cx="71" cy="72" rx="16" ry="13" fill="#ed935d"/>
    <ellipse cx="76" cy="68" rx="6" ry="3" fill="#ffba79"/></g>
    <path d="M27 91q-12 5-13 16m70-2 13-3" stroke="#cf4728" strokeWidth="19" strokeLinecap="round"/>
    <path fill="#3767ad" d="M8 101q17-6 25 6l-2 12q-5 10-11 4-12 13-18-5-2-9 6-17Zm83-5q-4-15 9-10 19-8 20 8t-24 11Z"/>
    <path d="M6 103l22 7m62-17 6 15" stroke="#f5bd63" strokeWidth="6"/>
  </g>
}

export function Porter() {
  return <svg className="porter" viewBox="-8 -6 166 178" aria-hidden="true">
    <ellipse cx="70" cy="155" rx="67" ry="8" fill="#caa472"/>
    <Gnome/>
  </svg>
}

function Platform() {
  return <svg className="platform" viewBox="0 0 440 200" aria-hidden="true">
    <path d="M4 181q52-21 148-10 78 10 139-1 99-12 145 12-138 22-241 11Z" fill="#fcf0d8"/>
    <ellipse cx="211" cy="182" rx="184" ry="9" fill="#b4cef5"/>
    <g id="platform-elf" transform="translate(35 4)">
      <path d="M52 126l-6 39m37-39 8 36" stroke="#fff1cf" strokeWidth="15"/>
      <path d="M52 126l-6 39m37-39 8 36" stroke="#b43b26" strokeWidth="15" strokeDasharray="6 7"/>
      <path fill="#40252a" d="M34 154h23v22H18q-3-12 16-13Zm45 0h20l5 8q15-3 16 12H80Z"/>
      <path fill="#3767ad" stroke="#1d3e78" strokeWidth="4" d="M65 75q-26 7-37 54 40 15 77 1L91 88Z"/>
      <path d="M34 119q34 11 66 0" stroke="#e1a958" fill="none" strokeWidth="6"/>
      <path fill="#873524" d="M43 75Q18 68 1 91l14 3-5 9q18-14 36-14Z"/>
      <path fill="#51292a" d="M28 54q-3-30 40-31 35 0 34 37L80 88H39Z"/>
      <path fill="#dd8855" d="M43 71 20 49q-3 24 21 28l12 11q41 17 49-25l-3-17-40 1Z"/>
      <path fill="#51292a" d="M37 51q9 20 24 17l-2-9q10 10 25 2l-6-10q14 9 26 5l-7-16-56-3Z"/>
      <g className="gaze" fill="#211e2b"><circle cx="73" cy="69" r="3"/><circle cx="93" cy="66" r="3"/></g>
      <ellipse cx="62" cy="76" rx="6" ry="4" fill="#ce4e32"/>
      <path d="M78 78q6 5 11-2" fill="none" stroke="#692b23" strokeWidth="3" strokeLinecap="round"/>
      <path fill="#1d3e78" d="M30 48Q32 21 13 10q64-15 88 33Z"/>
      <circle cx="12" cy="11" r="9" fill="#ffc463"/>
      <path d="M28 49q43-11 75-5" stroke="#ffeecc" strokeWidth="12" fill="none" strokeLinecap="round"/>
      <path d="M43 84q25 12 46 3" fill="none" stroke="#be3822" strokeWidth="12"/>
      <path d="M48 85q-15 3-20 26m62-19 31 18" stroke="#3767ad" strokeWidth="18" fill="none" strokeLinecap="round"/>
      <g>
        <path d="M12 129q0-27 24 0m-30 0h35l-5 35H11Z" stroke="#4d2926" strokeWidth="5" fill="#fcad45"/>
        <path d="M18 158q-5-10 5-23 11 17 5 24Z" fill="#fff6c6"/>
        <path d="M5 128h37m-35 36h33" stroke="#3e3030" strokeWidth="8"/>
        <circle cx="25" cy="113" r="12" fill="#a43422"/>
      </g>
      <path d="m124 105 55 38" stroke="#48312a" strokeWidth="5"/>
      <circle cx="122" cy="105" r="11" fill="#b23a23"/>
    </g>
    <g id="parcel-sledge">
      <path fill="none" stroke="#743225" strokeLinecap="round" strokeWidth="9"
        d="M194 156v20m79-20v20m30 0H184q-35 1-34-20 0-10 12-6"/>
      <path d="M162 133q68 18 146 0l-9 28H184Z" fill="#a43122"/>
      <path d="M173 143q63 9 132-2" fill="none" stroke="#ffbc57" strokeWidth="6"/>
      <path fill="#e6974c" d="M183 91h81v50h-81Z"/>
      <path fill="#ffcc67" d="M179 82h88v15h-88Z"/>
      <path d="M215 82v59m-36-49h88" stroke="#9f3225" strokeWidth="9"/>
      <path d="M214 82c-53-5-32-44 1-1 29-44 55-4-1 1Z" stroke="#a83824" strokeWidth="7" fill="none"/>
      <g transform="translate(245 105) rotate(-8)">
        <path fill="#1d3e78" d="M0 0h52v37H0Z"/>
        <path fill="#fff0c3" d="M-3-3h58V7H-3Z"/>
        <path d="M27-4v41" stroke="#db5931" strokeWidth="8"/>
      </g>
    </g>
    <g transform="translate(284 20)"><Gnome/></g>
  </svg>
}

export function Sledge() {
  return <svg className="santa-express" viewBox="0 0 476 208" aria-hidden="true">
    <g className="stardust" fill="none" stroke="#fff0be" strokeLinecap="round">
      <path d="M116 145Q68 170 9 149m135 6Q78 189 39 174" strokeWidth="3"/>
      <path d="M120 130Q56 161 13 119m131 50q-39 29-95 23" strokeWidth="5" strokeDasharray="1 12"/>
      <path d="M74 109v33m-13-17h26M28 75v22M21 86h14" strokeWidth="4"/>
    </g>
    <g className="santa-sledge" transform="rotate(-5 270 110)">
      <path d="M136 180h233q62 0 69-32 4-27-25-20" fill="none" stroke="#632822" strokeWidth="13" strokeLinecap="round"/>
      <path d="M136 177h233q62 0 69-30 4-26-25-19m-224 29v19m157-19v19" fill="none" stroke="#ecad4c" strokeWidth="8" strokeLinecap="round"/>
      <path d="M98 89h84q18 45 91 38t92-33h50q-6 49-42 67H162Z" fill="#692631"/>
      <g className="helpers">
        <path d="M139 96Q99 51 167 45q41-3 31 48Z" fill="#52272a"/>
        <path fill="#eca569" d="M150 67q32-14 45-1 12 33-19 34-13-1-20-14-20 5-23-16l16 5Z"/>
        <path d="M137 69Q144 30 115 29q45-17 81 31Z" fill="#3767ad"/>
        <path d="M139 68q29-7 59-8" stroke="#ffce72" strokeWidth="11" strokeLinecap="round"/>
        <circle cx="115" cy="28" r="8" fill="#fff3cd"/>
        <circle cx="171" cy="77" r="3.5" fill="#262535"/><circle cx="189" cy="76" r="3.5" fill="#262535"/>
        <path fill="#1d3e78" d="M143 125q12-38 45-32l32 40Z"/>
        <path d="M224 113q-11-10-8-29 4-18 35-11l2 33Z" fill="#52272a"/>
        <path d="M221 80q-4 39 18 36 12-1 18-17 18-2 20-19l-23 8-17-15Z" fill="#b96642"/>
        <path d="M215 78q23-52 57-34-15 3-11 39Z" fill="#1e4c62"/>
        <circle cx="272" cy="43" r="7" fill="#f3ba52"/>
        <path d="M215 79q18-6 45 4" stroke="#fff4d5" strokeWidth="11" strokeLinecap="round"/>
        <circle cx="230" cy="94" r="3.5" fill="#201d29"/><circle cx="245" cy="94" r="3.5" fill="#201d29"/>
        <path d="M173 87q6 5 12-1m47 17q6 5 11 0" fill="none" stroke="#702527" strokeWidth="3"/>
        <path d="M212 130q3-27 37-22l20 26Z" fill="#255968"/>
      </g>
      <g className="santa">
        <path d="M263 129q6-61 64-55 42 1 48 58Z" fill="#a52f22"/>
        <path d="M287 55q-8 34 21 56t64 7l-13-4q18-6 22-22-22 8-24-38Z" fill="#fff5d7"/>
        <path d="M306 50q12 42 48 25 13-5 7-27Z" fill="#ef965f"/>
        <path d="M281 58q0-31-27-34 57-28 103 21Z" fill="#b52f22"/>
        <path d="M287 55q17-14 74-8" stroke="#fff4d5" strokeWidth="14" strokeLinecap="round" fill="none"/>
        <circle cx="252" cy="24" r="12" fill="#fff4d5"/>
        <circle cx="349" cy="60" r="3" fill="#342329"/>
        <path d="M356 69q-18 1-30 11 26 7 32-4 9 7 20-1-4-8-22-6" fill="#fff7da"/>
        <ellipse cx="360" cy="67" rx="10" ry="7" fill="#c2482d"/>
        <path d="M305 105q-32-3-37-24" stroke="#b93928" strokeWidth="24" strokeLinecap="round" fill="none"/>
        <path d="M255 88l25-9" stroke="#fff5d7" strokeWidth="11"/>
        <path d="M258 80q-14-19-1-27t17 11q12-1 5 11Z" fill="#3767ad"/>
      </g>
      <path d="M98 86q23 5 64 24 141 52 231-8l17-12q-8 50-47 71H159Z" fill="#aa3020"/>
      <path d="M126 122q116 75 271-3-12 31-30 42H161Z" fill="#8d2822"/>
      <path d="M100 86q23 5 64 24 145 51 229-8 21-20 44-1M158 159h208" stroke="#ffbd59" strokeWidth="9" fill="none" strokeLinecap="round"/>
      <path fill="#ffe294" d="M254 118q2 20 22 21-20 2-22 21-3-19-23-21 20-1 23-21Zm-48 10h26l-6 6h-14Zm69 1h26l-6 6h-14Z"/>
    </g>
  </svg>
}
