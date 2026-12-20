import { isNameText, passengerStyle, passengerAccount, passengerRecord } from '../../../packages/contracts/index.ts'
import { useLayoutEffect, useRef, useState } from 'react'
import { lookAhead, lookAt } from './Scenery.tsx'

const { portrait: { options: portraits }, scarf: { options: colours } } = passengerStyle.shape
const scarves = { Cranberry: '#ad293d', Spruce: '#145451', Marigold: '#d7821e', Blueberry: '#305bb0', Plum: '#724397', Rose: '#de647d' }
const skies = { Dawn: '#efb47e', Twilight: '#29447c', Frost: '#cfe8ff' }
const trim = { hat: 'Headwear', glasses: 'Eyewear', knit: 'Scarf knit', sky: 'Sky' } as const
const details = Object.keys(trim) as (keyof typeof trim)[]
const suggestions = ['Juniper Finch', 'Winter Wren', 'Cedar Bell', 'Maple Nightjar', 'Holly Post', 'Pepper Quill']
const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

type Style = ReturnType<typeof passengerStyle.parse>
export type Pass = ReturnType<typeof passengerRecord.parse>
const original: Style = { name: '', portrait: 'Pine conductor', scarf: 'Cranberry',
  sky: 'Dawn', hat: 'Classic', glasses: 'Natural', knit: 'Ribbed' }

export function passengerService(origin: string, token: () => string | undefined, send: (request: Request) => Promise<Response>) {
  return async (draft?: Style, revision = 0) => {
    const access = token()
    if (!access) throw Error()
    const response = await send(new Request(origin + '/v1/me/pass', {
      method: draft ? 'PUT' : 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      headers: { authorization: 'Bearer ' + access, 'content-type': 'application/json', 'if-match': '"' + revision + '"' },
      body: JSON.stringify(draft),
    }))
    if (!response.ok) throw Error(response.status === 409 ? 'stale' : 'unavailable')
    return passengerAccount.parse(await response.json())
  }
}

// Each head and scarf shares the same crop, from the printed pass down to the header.
export function Portrait({ pass, preview = false }: { pass: Style, preview?: boolean }) {
  const { portrait, scarf, sky, glasses, hat, knit } = pass
  const owl = portrait === 'Snowy owl', fox = portrait === 'Fox in a scarf'
  const elf = portrait === 'Winter elf', reader = portrait === 'Holly reader'
  const hair = elf ? '#963922' : reader ? '#29232e' : '#40232a'
  const skin = elf ? '#f3b374' : reader ? '#d68553' : '#945039'
  return (
    <svg className="portrait" viewBox="0 0 100 100" role={preview ? 'img' : undefined} aria-hidden={!preview}
      aria-label={preview ? `${portrait} with a ${scarf.toLowerCase()} scarf` : undefined}>
      <circle cx="50" cy="50" r="50" fill={skies[sky]}/>
      <path fill="#fff5d3" d="m11 33 1 5 4 1-4 1-1 5-1-5-4-1 4-1zm76-8 1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>
      <path fill={reader || elf ? '#81262a' : '#1d3e78'} d="M6 104q9-34 44-34t44 34"/>
      <path fill="#fff4d1" opacity=".52" d="m0 65 16-17 12 9 38-26 34 25v37H0z"/>
      <path fill="#3767ad" opacity=".63" d="m0 90 9-21H6l8-17 8 17h-3l9 21zm72 4 10-23h-3l7-18 8 18h-3l9 23z"/>
      {owl ? <g>
        <path fill="#fff0c9" d="M19 88 14 20l23 11q13-6 26 0l23-11-5 68z"/>
        <path fill="#b88149" d="m17 32 33 10 33-10-33 35z"/>
        {[34,66].map(x => <g key={x}>
          <circle cx={x} cy="53" r="16" fill="#fff3d6"/>
          <circle cx={x} cy="53" r="11" fill="#ca8d39"/>
          <g className="gaze"><circle cx={x} cy="53" r="7" fill="#102937"/>
          <circle cx={x - 2} cy="50" r="2" fill="white"/></g>
        </g>)}
        <path stroke="#b97b40" strokeWidth="2" fill="none" d="m24 70 4 3 4-3m2 4 4 3 4-3m16 0 4 3 4-3m2-4 4 3 4-3"/>
        <path fill="#bd6523" d="M44 62h12l-6 9z"/>
      </g> : fox ? <g>
        <path fill="#c65425" d="M12 15 38 31q12-4 24 0l26-16-7 39 12 9-43 21L7 63l12-9z"/>
        <path fill="#ffdfb1" d="m19 29 12 8-9 8zm62 0-12 8 9 8zM7 63q30-16 43 5 13-21 43-5L50 84Z"/>
        <path fill="#392129" d="M42 65h16q-7 16-16 0"/>
        <path fill="#f98a3b" d="M35 34Q50 27 65 34L50 63Z"/>
        <path stroke="#48252a" strokeWidth="1.4" d="m26 64-14-3m15 6-12 2m59-5 14-3m-15 6 12 2"/>
        <g className="gaze">{[34,66].map(x => <g key={x}>
          <ellipse cx={x} cy="51" rx="3.4" ry="4.5" fill="#321e28"/>
          <circle cx={x-1} cy="49" r="1.3" fill="#fff"/>
        </g>)}</g>
      </g> : <g>
        <path fill={hair} d={reader ? 'M17 82q-20-50 16-62 51-12 53 26t-5 34z' :
          'M21 75q-15-5-7-17-8-12 4-18 0-22 34-22t33 26q9 8 1 15 6 19-22 19z'}/>
        <path fill={skin} d="M26 54Q8 44 21 64l7 2q22 24 44 0l7-2q13-20-5-10l-3-21H28Z"/>
        {elf && <path fill={skin} d="M31 56 6 45q6 26 27 20m36-9 25-11Q88 71 67 65"/>}
        <path fill={hair} d={reader || elf ? 'M23 56Q16 24 43 23q42-9 32 34-14-8-17-18-12 11-21 5L26 54Z' :
          'M21 53Q9 48 20 36h60q9 12-2 16-7 4-9-6-6 6-11-2-9 8-18 0-8 9-12 2-1 7-7 7'}/>
        {[39,61].map(x => <g key={x}>
          <g className="gaze">
            <ellipse cx={x} cy="56" rx="2.9" ry="3.9" fill="#251c22"/>
            <circle cx={x - .8} cy="54.4" r="1" fill="#fff2d4"/>
          </g>
          <circle cx={x < 50 ? 32 : 68} cy="62" r="4" fill="#d34c32" opacity=".57"/>
        </g>)}
        <path fill="none" stroke={hair} strokeLinecap="round" strokeWidth="1.6" d="M35 49q3-2 7-1m16 0q4-1 7 1"/>
        <path fill="#863728" opacity=".55" d="m50 56-3 6 6-1z"/>
        <path d="M45 66q5 6 10 0" stroke="#572225" strokeWidth="2" strokeLinecap="round" fill="none"/>
        {reader && glasses === 'Natural' && <g stroke="#35232a" strokeWidth="2" fill="none">
          <path d="M47 56h6m-22-1h-8m46 0h7"/><circle cx="39" cy="56" r="8"/><circle cx="61" cy="56" r="8"/>
        </g>}
        {hat === 'Classic' && (reader || elf ? <g>
          <path fill={elf ? '#3767ad' : '#b23926'} d={elf ? 'M17 36Q31-9 81 14q-14 0 0 22Z' : 'M18 36Q17 9 45 11q28-6 38 25Z'}/>
          <path d="M18 36q32-9 64 0" stroke="#ffefcd" fill="none" strokeWidth="9" strokeLinecap="round"/>
          <circle cx={elf ? 81 : 55} cy={elf ? 14 : 11} r="7" fill="#ffefcd"/>
          <path fill="#1d3e78" d="m69 33-10-7 5-1-2-6 9 5 5-7 1 8 7-1-7 10Z"/>
          <circle cx="69" cy="32" r="3.6" fill="#a5241e"/><circle cx="75" cy="34" r="3" fill="#e74324"/>
        </g> : <g>
          <path fill="#173948" d="M21 41Q-7 21 50 12q59 9 28 29Z"/>
          <path stroke="#d6a55a" d="M22 36H78" strokeWidth="4"/>
          <path fill="#101c2a" d="M21 39H79Q48 54 21 39"/>
          <path fill="#ffd483" d="m50 16 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>
        </g>)}
      </g>}
      {hat === 'Bobble' && <g>
        <path d="M20 36Q21 11 49 11T80 36Z" fill={scarves[scarf]}/>
        <path d="M28 32Q30 15 48 12M43 30L48 12M56 30L51 12M70 32Q67 16 51 12" stroke="#fff6d4" strokeOpacity=".48" fill="none" strokeWidth="2"/>
        <path d="M21 36Q49 27 79 36" fill="none" stroke="#fff6d4" strokeWidth="9" strokeLinecap="round"/>
        <circle cx="49" cy="11" r="8" fill="#fff6d4"/>
      </g>}
      {hat === 'Crown' && <g stroke="#8e4526" strokeWidth="1.4">
        <path d="M29 34 23 12l17 10L50 6l10 16 17-10-6 22Q50 30 29 34Z" fill="#ffc34e"/>
        <path d="M50 17l5 8-5 5-5-5z" fill={scarves[scarf]}/>
        <path d="M31 32q19-4 38 0" stroke="#fff4bd" strokeWidth="3"/>
      </g>}
      {glasses !== 'Natural' && <g transform={owl ? 'translate(-19 -24) scale(1.38)' : fox ? 'translate(-15 -13) scale(1.3)' : undefined}
        fill="none" stroke="#292338" strokeWidth="2.4">
        <path d="M47 56h6m-22-1h-8m46 0h7"/>
        {glasses === 'Round' ? <><circle cx="39" cy="56" r="9"/><circle cx="61" cy="56" r="9"/></> : <>
          <path d="M28 49q22-4 44 0v9q-3 11-16 4l-6-5-6 5q-13 7-16-4Z" fill="#3158a4"/>
          <path d="M33 58l7-8m-2 9 5-6m17 5 6-7" stroke="#b9f5ff"/>
        </>}
      </g>}
      <path fill={scarves[scarf]} d="m59 84 13-3 7 22H65z"/>
      <path d="M24 78Q49 90 76 78" fill="none" stroke={scarves[scarf]} strokeWidth="13" strokeLinecap="round"/>
      {knit !== 'Solid' && <path d="M24 78Q49 90 76 78" fill="none" stroke="#fff6cd" opacity={knit === 'Ribbed' ? .4 : .9}
        strokeWidth="11" strokeDasharray={knit === 'Ribbed' ? '1 4' : '5 7'}/>}
      <path d="M22 79Q49 92 78 79M65 92l10-3" fill="none" stroke="#ffdda2" strokeWidth="2"/>
    </svg>
  )
}

export function ProfilePass({ pass, edit }: { pass?: Pass; edit: () => void }) {
  return <>
    <h2>Your avatar</h2>
    <div className="profile-pass">
      {pass ? <><Portrait pass={pass} preview/><bdi>{pass.name}</bdi></> :
        <span className="portrait-sample" aria-hidden="true">
          <Portrait pass={original}/>
          <Portrait pass={{ ...original, portrait: 'Snowy owl' }}/>
          <Portrait pass={{ ...original, portrait: 'Fox in a scarf', scarf: 'Marigold' }}/>
        </span>}
      <button data-action="primary" type="button" onClick={edit}>{pass ? 'Edit passenger pass' : 'Make a passenger pass'}</button>
    </div>
  </>
}

export function PassengerPass({ saved, welcome, close, account }: {
  account: ReturnType<typeof passengerService>
  saved?: Pass
  welcome: boolean
  close: (pass?: Pass) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [saving, busy] = useState(false)
  const remaining = 2 - (saved?.changes ?? 0)
  const [draft, set] = useState<Style>(() => {
    if (!saved) return { ...original, name: suggestions[Math.floor(Math.random() * suggestions.length)] }
    const { revision, changes, ...style } = saved
    return style
  })
  const [error, explain] = useState('')
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => {
      node.close()
      if (welcome) document.getElementById('content')?.focus({ preventScroll: true })
    }
  }, [welcome])
  function rename(name: string) {
    set({ ...draft, name })
    explain('')
  }
  function shuffle() {
    const pick = <T,>(options: readonly T[]) => options[Math.floor(Math.random() * options.length)]
    set({ name: draft.name, portrait: pick(portraits), scarf: pick(colours), sky: pick(passengerStyle.shape.sky.options),
      hat: pick(passengerStyle.shape.hat.options), glasses: pick(passengerStyle.shape.glasses.options),
      knit: pick(passengerStyle.shape.knit.options) })
  }
  async function save() {
    if (saving) return
    const name = draft.name.trim().normalize('NFC')
    if (!/[^\p{White_Space}\p{Default_Ignorable_Code_Point}]/u.test(name)) explain('Enter a name for your pass.')
    else if (/[\p{Cc}\p{Bidi_Control}]/u.test(name)) explain('Remove control characters from your name.')
    else if (!isNameText(name)) explain('Use letters, numbers or emoji. Hyphens and apostrophes are welcome.')
    else if ([...letters.segment(name)].length > 32) explain('Use up to 32 characters.')
    else {
      busy(true)
      try {
        const { pass } = await account({ ...draft, name }, saved?.revision)
        if (!pass) throw Error()
        close(pass)
        return
      } catch (e) {
        busy(false)
        explain(e instanceof Error && e.message === 'stale'
          ? 'This pass changed elsewhere. Reload and sign in again to see it.'
          : 'Couldn’t save your pass. Check your connection and try again.')
      }
    }
    input.current?.focus()
  }
  return (
    <dialog className="pass-dialog" ref={dialog} aria-labelledby="pass-title" onCancel={e => saving ? e.preventDefault() : close()}>
      <form onSubmit={e => { e.preventDefault(); save() }}>
        <div className="pass-print" onPointerLeave={e => lookAhead(e.currentTarget)}
          onPointerMove={e => {
            if (e.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)').matches) return
            const box = e.currentTarget.querySelector('.portrait')!.getBoundingClientRect()
            lookAt(e.currentTarget, e.clientX - box.x - box.width / 2, e.clientY - box.y - box.height / 2)
          }}>
          <div className="rail-sign">Alpine Express <span>№ 024</span></div>
          <Portrait key={[draft.portrait, draft.hat, draft.glasses].join()} pass={draft} preview/>
          <bdi>{draft.name.trim() || 'Passenger'}</bdi>
          <p>{draft.portrait} · {draft.scarf}</p>
          <svg className="pass-route" viewBox="0 0 240 100" aria-hidden="true">
            <g stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round">
              <path d="m2 71 51-48 18 12 23-26 59 57 39-35 46 40m-179-23 12-13m48-1 17-9 20 18 8-4 7 10"/>
              <path d="m70 36 21-15-4 12 12-8 16 9-21-25M0 72q116 24 240-1M0 78q116 24 240-1"/>
              <circle cx="165" cy="21" r="12"/>
            </g>
            <g fill="currentColor">
              <path d="M31 71h-8l5-11h-3l6-14 6 14h-3l5 11h-6v6h-2zm178 0h-9l6-14h-3l7-17 7 17h-3l6 14h-9v6h-2zM67 61h67v16H67zM138 76V55h17v6h15V50h8v11q7 0 8 15z"/>
              <path d="M168 45q-28-10-39 0 22-4 39 0M132 54h28v-4h-28z"/>
              {[73,83,93,106,116,126,145,158,177].map(x => <circle key={x} cx={x} cy="79" r="3.5"/>)}
              {[71,81,91,104,114,124,143].map(x => <rect key={x} x={x} y={x === 143 ? 58 : 64} width="6" height="8" fill="#1d3e78"/>)}
            </g>
          </svg>
        </div>
        <fieldset className="pass-fields" disabled={saving}>
          <h1 id="pass-title">Your passenger pass</h1>
          <p>Private to you. Room names stay separate.</p>
          <fieldset>
            <legend>Choose a portrait</legend>
            <div className="pass-options">
              {portraits.map(portrait => (
                <label key={portrait} title={portrait}>
                  <input type="radio" name="portrait" aria-label={portrait} checked={draft.portrait === portrait}
                    onChange={() => set({ ...draft, portrait })}/>
                  <Portrait pass={{ ...draft, portrait }}/>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Scarf colour</legend>
            <div className="pass-options">
              {colours.map(scarf => (
                <label key={scarf} title={scarf}>
                  <input type="radio" name="scarf" aria-label={scarf} checked={draft.scarf === scarf}
                    onChange={() => set({ ...draft, scarf })}/>
                  <span style={{ backgroundColor: scarves[scarf] }}/>
                </label>
              ))}

            </div>
          </fieldset>
          <div className="stitch">
            {details.map(key => <fieldset key={key}>
              <legend>{trim[key]}</legend>
              <div>{passengerStyle.shape[key].options.map(option =>
                <label key={option}>
                  <input type="radio" name={key} checked={draft[key] === option} onChange={() => set({ ...draft, [key]: option })}/>
                  <span>{option}</span>
                </label>)}</div>
            </fieldset>)}
          </div>
          <div className="pass-label">
            <button className="pass-link" type="button" onClick={shuffle}>Surprise me</button>
            <button className="pass-link" type="button" onClick={() => set({ ...original, name: draft.name })}>Reset portrait</button>
          </div>
          <div className="pass-label">
            <label htmlFor="pass-name">Passenger name</label>
            {remaining > 0 && <button className="pass-link" type="button" onClick={() =>
              rename(suggestions[(suggestions.indexOf(draft.name) + 1) % suggestions.length])
            }>Suggest another</button>}
          </div>
          <input id="pass-name" ref={input} name="passenger" dir="auto" autoComplete="off" spellCheck={false}
            readOnly={!remaining} maxLength={1024} value={draft.name} onChange={e => rename(e.target.value)}
            aria-invalid={!!error} aria-describedby="name-hint"/>
          <p id="name-hint" role={error ? 'alert' : undefined}>{error || (!saved ? 'Choose your name. You can change it twice later.' : remaining
            ? remaining === 1 ? 'One name change left.' : 'Two name changes left.'
            : 'Name changes used. You can still change your look.')}</p>
          <div className="row">
            <button data-action="primary" type="submit">{saving ? 'Saving…' : 'Save pass'}</button>
            <button data-action="secondary" type="button" onClick={() => close()}>{welcome ? 'Skip for now' : 'Cancel'}</button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
