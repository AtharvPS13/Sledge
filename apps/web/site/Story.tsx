import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Wordmark } from './Station.tsx'
import { Discover } from './Discover.tsx'
import { Snow, SleighSpinner } from './Scenery.tsx'

const scenes = [
  ['A little more sky', 'Mira’s little brother had never ridden a train. So every Friday, she drew the view on the back of her ticket and posted it home.'],
  ['Where do the stars go?', 'That was his whole letter. Mira turned over her ticket. She’d drawn the mountains right up to the edge.'],
  ['Seat 24', 'For Secret Santa, Mira had asked for “a little more sky”. On Christmas Eve, a parcel waited on her seat.'],
  ['For the sky.', 'Three words in red ink, on the first page of a sketchbook. Mira drew the two of them, side by side, under a hundred stars.'],
]
const layers = ['mira-seat', 'wrapped-gift', 'sketchbook']
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const canAutoplay = () => !motion.matches && !document.hidden

export function RobinStamp() {
  return (
    <svg className="robin-stamp" viewBox="0 0 156 96" aria-hidden="true">
      <g transform="rotate(8 111 47)">
        <path fill="#1d3e78" stroke="#fff6dc" strokeWidth="7" strokeDasharray="5 3" d="M74 9h73v76H74z"/>
        <path stroke="#d9b877" fill="none" d="M80 15h61v64H80z"/>
        <path fill="#fbd18d" d="m90 19 2 6 5 1-5 2-2 6-2-6-5-2 5-1zm41 20 1 5 4 1-4 1-1 4-2-4-4-1 4-1z"/>
        <path fill="#fff3d2" d="M80 67q22-7 61-2v14H80z"/>
        <path stroke="#552925" strokeWidth="2" d="m105 59-2 9m9-8 2 7"/>
        <path fill="#8b4c2b" d="M93 44c-1-18 21-21 26-3l13 18 6 3-16-1q-27 8-29-17"/>
        <path fill="#ffe6ae" d="M94 44q12-10 21 4l9 10c-9 11-30 6-30-14"/>
        <path fill="#c63720" d="M93 43q6-14 18-4l3 11q-15 14-21-7"/>
        <path fill="#421f25" d="m94 39-8 5h8zm16 5q11-3 18 12-16-1-18-12"/>
        <circle cx="102" cy="39" r="2.2" fill="#152730"/>
        <path fill="#c33721" d="M96 32q20-17 31-4-9-3-10 7z"/>
        <path stroke="#ffeccc" strokeWidth="4" strokeLinecap="round" d="M95 33q11-5 22 2"/>
        <circle cx="128" cy="28" r="3.8" fill="#ffeccc"/>
      </g>
      <g fill="none" stroke="#712923" strokeWidth="2" opacity=".75">
        <path d="M3 51q17-9 32 0t29 0 27-3M3 58q17-9 32 0t29 0 27-3M3 65q17-9 32 0t29 0 27-3"/>
        <circle cx="65" cy="54" r="28"/><circle cx="65" cy="54" r="24"/>
      </g>
    </svg>
  )
}

function AccountHelp() {
  return (
    <details className="account-recovery">
      <summary>Can’t get into your account?</summary>
      <p>Choose Sign in and enter the email you joined with. Select “Forgot your password?” and check that inbox for a reset code.</p>
    </details>
  )
}

export function TicketOffice({ message, signIn, children }: { message: string, signIn?: () => void, children?: React.ReactNode }) {
  return (
    <div className="rail ticket-office">
      <header className="rail-header"><Wordmark/></header>
      <main className="wish-slip">
        <p className="rail-sign">Ticket office<RobinStamp/></p>
        {signIn ? <>
          <h1>Come aboard</h1>
          <p role="status">{message}</p>
          <p>On the next screen, sign in or choose <strong>Create an account</strong> and verify your email.
            If you have an invitation, use the address your host invited.</p>
          <button data-action="primary" onClick={signIn}>Sign in</button>
          <p className="invite-note">We clear private links from the address bar. After signing in, open
            <strong> Join by invitation</strong> on Departures and paste the original link from your host.</p>
          <AccountHelp/>
        </> : <><h1 aria-live="polite">{message}</h1>{message.endsWith('…') && <SleighSpinner/>}</>}
        {children}
      </main>
    </div>
  )
}

function Wish() {
  const [made, make] = useState(false)
  const note = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    function clear() {
      if (note.current) note.current.value = ''
    }
    window.addEventListener('pagehide', clear)
    return () => window.removeEventListener('pagehide', clear)
  }, [])
  return (
    <div className="wish-slip">
      <p className="rail-sign">A note to Santa<RobinStamp/></p>
      <h1>What’s your wish this Christmas?</h1>
      {made ? (
        <div className="sealed-note">
          <svg viewBox="0 0 230 120" aria-hidden="true">
            <g transform="rotate(-7 115 60)">
              <path fill="#b33626" d="M48 17h134v86H48z"/>
              <path fill="#962a20" d="m48 103 67-56 67 56"/>
              <path fill="#cd4932" stroke="#ffcb82" strokeWidth="2" d="m48 17 67 55 67-55"/>
              <circle cx="115" cy="68" r="15" fill="#f4bf69"/>
              <path fill="#842820" d="m115 56 3 9 8 3-8 3-3 9-3-9-8-3 8-3z"/>
            </g>
            <path fill="#ae6a2e" d="m26 39 3 10 9 3-9 3-3 10-3-10-9-3 9-3zm181 15 2 7 7 2-7 2-2 8-2-8-6-2 6-2z"/>
          </svg>
          <p role="status">Your wish is yours to keep.</p>
        </div>
      ) : (
        <form onSubmit={e => {
          e.preventDefault()
          const field = note.current!
          if (field.value.trim()) make(true)
          else {
            field.setCustomValidity('Write a wish, or sign in without one.')
            field.reportValidity()
          }
        }}>
          <label className="wish-lines">
            <svg viewBox="0 0 36 36" aria-hidden="true" fill="none">
              <g transform="rotate(38 18 18)">
                <path d="M14 18V6a4 4 0 0 1 8 0v12z" fill="#a8253b"/>
                <path d="M16 6v10" stroke="#ef8163" strokeWidth="1.4" strokeLinecap="round"/>
                <path d="M14 7h8m-8 9h8" stroke="#ffe09a" strokeWidth="2"/>
                <path d="M14 18h8l-1 4h-6z" fill="#15305e"/>
                <path d="M15 22h6l1 3-4 8-4-8z" fill="#f5c16c" stroke="#864620" strokeLinejoin="round"/>
                <path d="M18 26v6" stroke="#864620"/>
                <circle cx="18" cy="26" r="1.1" fill="#864620"/>
              </g>
            </svg>
            <textarea ref={note} aria-label="My Christmas wish" aria-describedby="wish-privacy" dir="auto"
              required rows={3} maxLength={180} autoComplete="off" spellCheck={false}
              onInput={e => e.currentTarget.setCustomValidity('')}
              placeholder="I wish for…" />
          </label>
          <p id="wish-privacy">Only you can see it. Your words disappear when you make a wish or leave this page.</p>
          <button data-action="primary">Make a wish</button>
        </form>
      )}
    </div>
  )
}

export function Story({ signIn }: { signIn: () => void }) {
  const [scene, set] = useState(0)
  const [playing, play] = useState(canAutoplay)
  const [themes, browse] = useState(false)
  const main = useRef<HTMLElement>(null)
  const moveFocus = useRef(false)
  const remaining = useRef(8500)
  const touch = useRef<{ x: number; y: number; time: number; id: number } | null>(null)
  const [holding, hold] = useState(false)
  const running = playing && !holding
  function release() {
    touch.current = null
    hold(false)
  }
  const done = scene === scenes.length
  function choose(index: number) {
    release()
    moveFocus.current = done || index === scenes.length
    const replay = done && index === 0
    play(replay && canAutoplay())
    set(Math.min(scenes.length, Math.max(0, index)))
  }
  useLayoutEffect(() => {
    if (moveFocus.current) {
      main.current?.focus()
      window.scrollTo(0, 0)
      moveFocus.current = false
    }
  }, [scene, themes])
  useEffect(() => {
    function pause() {
      if (!canAutoplay()) {
        release()
        play(false)
      }
    }
    document.addEventListener('visibilitychange', pause)
    motion.addEventListener('change', pause)
    return () => {
      document.removeEventListener('visibilitychange', pause)
      motion.removeEventListener('change', pause)
    }
  }, [])
  useEffect(() => { remaining.current = 8500 }, [scene])
  useEffect(() => {
    if (!running || done) return
    const start = performance.now()
    const timer = setTimeout(() => set(scene + 1), remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current -= performance.now() - start
    }
  }, [scene, running, done])
  if (themes) return (
    <div className="rail">
      <header className="rail-header">
        <Wordmark/>
        <button onClick={() => { moveFocus.current = true; browse(false) }}>Back to the station</button>
        <button onClick={signIn}>Sign in</button>
      </header>
      <main tabIndex={-1} ref={main}><Discover/></main>
    </div>
  )
  return (
    <div className={`rail story scene-${scene}${running ? '' : ' still'}`}>
      <svg className="story-alps" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
        <use href="/station.svg#valley"/>
        <g transform="translate(0 744) rotate(-2)">
          <g className="express"><use href="/station.svg#alpine-express"/></g>
        </g>
        <use href="/station.svg#foothills"/>
      </svg>
      <header className="rail-header">
        <Wordmark/>
        {!done && <button onClick={() => choose(scenes.length)}>Skip story</button>}
        <button data-action={done ? undefined : 'primary'} onClick={signIn}>Sign in</button>
      </header>
      <main ref={main} tabIndex={-1}
        onPointerDown={e => {
          if (done || e.pointerType !== 'touch') return
          if (!e.isPrimary) return release()
          e.currentTarget.setPointerCapture(e.pointerId)
          touch.current = { x: e.clientX, y: e.clientY, time: e.timeStamp, id: e.pointerId }
          hold(true)
        }}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onPointerUp={e => {
          const start = touch.current
          if (!start || start.id !== e.pointerId) return
          release()
          const dx = e.clientX - start.x
          if (Math.abs(e.clientY - start.y) > Math.max(18, Math.abs(dx))) return
          const swipe = Math.abs(dx) >= 42
          if (!swipe && (Math.abs(dx) > 12 || e.timeStamp - start.time > 350)) return
          const back = swipe ? dx > 0 : start.x < innerWidth * .35
          const next = Math.max(0, scene + (back ? -1 : 1))
          if (next === scenes.length) choose(next)
          else set(next)
        }}>
        {done ? (
          <>
            <Wish/>
            <div className="join-story">
              <h2>Be someone’s Secret Santa</h2>
              <p>Everyone gets a private letter with one name inside. New here? Choose <strong>Create an account</strong> on the next screen and verify your email.</p>
              <div className="row">
                <button data-action="primary" onClick={signIn}>Sign up or sign in</button>
                <button data-action="secondary" onClick={() => { moveFocus.current = true; browse(true) }}>Explore themes</button>
                <button className="story-link" onClick={() => choose(0)}>Replay story</button>
              </div>
              <AccountHelp/>
            </div>
          </>
        ) : (
          <>
            <div className="narration" aria-live={playing ? 'off' : 'polite'}>
              <p className="rail-sign">The Alpine Express</p>
              <h1 key={scene}>{scenes[scene][0]}</h1>
              <p>{scenes[scene][1]}</p>
            </div>
            {scene === 0 && playing && <div className="story-window" aria-hidden="true"><Snow/></div>}
            {scene > 0 && (
              <svg className="carriage" viewBox="0 0 560 560" aria-hidden="true">
                <use href="/carriage.svg#window-frame"/>
                <g key={scene} className="seat-art"><use href={`/carriage.svg#${layers[scene - 1]}`}/></g>
                {scene === 1 && <g transform="translate(301 345) rotate(-12)">
                  <g className="drawing"><use href="/carriage.svg#pencil"/></g>
                </g>}
                {scene === 3 && <g className="starlight">
                  {[[54,187],[96,98],[133,53],[213,72],[273,31],[384,104],[470,76],[511,150],[492,325],[53,365],[131,467],[416,442]].map(([x,y]) =>
                    <path key={x} transform={`translate(${x} ${y})`} fill="#ffe295" d="M0-14 3-3 11 0 3 3 0 14-3 3-11 0-3-3Z"/>)}
                </g>}
                <use href="/carriage.svg#nameplate"/>
              </svg>
            )}
          </>
        )}
      </main>
      {!done && (
        <div className="playback" role="group" aria-label="Story controls" onKeyDown={e => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault()
            choose(scene + (e.key === 'ArrowRight' ? 1 : -1))
          }
        }}>
          <div className="stops">
            <span aria-hidden="true">Scene 0{scene + 1} of 0{scenes.length}</span>
            {scenes.map(([title], i) =>
              <button key={title} aria-label={`Scene ${i + 1}: ${title}`} aria-current={i === scene ? 'step' : undefined}
                onClick={() => choose(i)}><span className={i < scene ? 'passed' : undefined}/></button>)}
          </div>
          <button className="motion" onClick={() => play(!playing)}>{playing ? 'Pause story' : 'Play story'}</button>
          <button className="scene-step previous" disabled={!scene} onClick={() => choose(scene - 1)} aria-label="Previous scene">←  Previous</button>
          <button className="scene-step" onClick={() => choose(scene + 1)} aria-label="Next scene">Next  →</button>
        </div>
      )}
    </div>
  )
}
