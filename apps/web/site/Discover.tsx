import { followPointer } from './Scenery.tsx'
import { useState } from 'react'
import { Dropdown } from './Dropdown.tsx'
import { publicThemeExamples } from '../../../packages/ui/src/contracts/themeExamples.ts'
import { filterThemePreviews, type FestivalThemeFilter, type ThemePreviewCard } from '../../../packages/ui/src/contracts/themes.ts'

const examples = publicThemeExamples().themes
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })

// Three linocut scenes share the same mountain pass, with a different foreground at each stop.
export function Poster({ theme }: { theme: string }) {
  const books = theme === 'books', studio = theme === 'indie'
  const sparks = books ? [[95, 31], [32, 114], [268, 125]] :
    studio ? [[112, 16], [243, 42], [52, 115]] : [[110, 36], [184, 53], [235, 119], [64, 128]]
  return (
    <svg className="poster" viewBox="0 0 300 176" aria-hidden="true">
      <path fill={studio ? '#973a2b' : '#1d3e78'} d="M0 0h300v176H0z" />
      <g className="post-stars" fill="#fff9db">
        {Array.from({ length: 24 }, (_,i) => <circle key={i} cx={11+i*37%273} cy={14+i*47%71} r={.5+i%3*.35}/>)}
      </g>
      {books ? <path fill="#ffdc96" d="M214 14a19 19 0 1 1-20 31 20 20 0 0 0 20-31"/> :
        <circle cx={studio ? 59 : 220} cy="59" r="40" fill="#ffd798"/>}
      <path fill={books ? '#295593' : studio ? '#5775a5' : '#cfe8ff'} d="M0 106 63 43l21 21 17-9 46 46 38-34 12 6 38-25 65 55v73H0z"/>
      <path fill={books ? '#5385bd' : studio ? '#efad80' : '#fff2d5'} d="m0 106 63-63 21 21 17-9 46 46-43-29-6 12-6-11-20 14 6-18-14-10-14 28 2-20zm158-14 27-25 12 6 38-25 65 55-55-33 4 15-15-20-18 24 6-21-18 14-18-7z"/>
      <path fill={books ? '#102b56' : '#1d3e78'} d="M0 97q69-20 151 21 76-39 149-28v86H0Z"/>
      {[14, 44, 256, 285].map((x, i) => (
        <path key={x} transform={`translate(${x} 142) scale(${i % 2 ? .65 : 1})`}
          fill="#3767ad" d="m0-82-14 36 7-2-16 26 10-3L-31 0h62L13-25l10 3L7-48l7 2Z"/>
      ))}
      <path fill={books ? '#102b56' : '#fff0d0'} d="M0 145q80-18 141 0t159-15v46H0Z"/>
      {books ? (
        <g>
          <path fill="#b82c37" stroke="#ffbb61" strokeWidth="2" d="M52 87q54-3 97 25 41-28 97-25l13 51-97 15q-13 13-26 0l-97-15Z"/>
          <path fill="#ffcc79" d="M57 82q46-4 92 24 46-28 92-24l10 49q-56 0-102 18-46-18-102-18Z"/>
          <path fill="none" stroke="#ae6532" strokeWidth="1.4" d="M50 124q55-1 92 20m106-20q-55-1-92 20M53 117q47-2 83 20m109-20q-47-2-83 20"/>
          <path fill="#fff5d8" d="M149 99Q112 62 63 66l-8 47q53-2 94 34 41-36 94-34l-8-47q-49-4-86 33"/>
          <path fill="#f5d79e" d="M149 99q-10-11-23-17l12 56 11 9Z"/>
          <path stroke="#703935" fill="none" strokeWidth="2" d="M149 99v49M99 84q14 4 24 11M97 92q14 4 27 12M71 97q29 0 54 16M223 80q-27 1-51 15m52-7q-27 1-52 16m54-8q-29 1-54 17"/>
          <path fill="#ba3631" d="m84 76 2 7 7 3-8 2-4 7-1-8-7-3 8-2Z"/>
          <path fill="#be2739" d="M200 115q5-3 14-4l6 45-9-5-6 8Z"/>
          <path fill="#ffbd6a" d="m206 137 3-6 5 5-3 5Z"/>
          <g className="turning-leaf" opacity="0">
            <path fill="#fff5d8" stroke="#c38944" d="M149 99q37-37 86-33l8 47q-53-2-94 34Z"/>
            <path stroke="#703935" fill="none" strokeWidth="2" d="M223 80q-27 1-51 15m52-7q-27 1-52 16m54-8q-29 1-54 17"/>
          </g>
          <path fill="#ffce75" d="m149 47 3 12 10 4-10 3-3 13-3-13-10-3 10-4Zm-26-3 2 6 5 2-5 2-2 6-2-6-5-2 5-2Zm43-18 2 9 7 2-7 3-2 9-2-9-7-3 7-2Z"/>
        </g>
      ) : studio ? (
        <g>
          <path fill="#92b7df" d="m51 141 176-17 43 13-92 18-83-5Z"/>
          <path fill="#b14a2d" d="M73 144V88l49-55 49 59v61Z"/>
          <path fill="#742738" d="M171 153V91l65-11v61Z"/>
          <path fill="#152f58" d="m72 99 50-57 49 63 65-12V76L122 29 72 87Z"/>
          <path fill="#b14a2d" d="m74 104 48-52 46 58v32l-94-6Z"/>
          <path fill="#142c50" d="m163 91 88-10v12l-80 15-10-13Z"/>
          <path stroke="#ffcd75" strokeWidth="2.6" strokeLinecap="round" strokeDasharray=".3 7" d="m176 105 69-13"/>
          <path fill="#fff2d5" d="M56 94q1-7 9-11l51-54q4-5 14-3l65 6q8 0 12 6l48 42q7 9-4 11l-27 4q-6 6-11 2l-37 7q-8 2-12-5l-42-55-55 55q-11 7-11-5"/>
          <path fill="#c6e1fb" d="m129 33 46 59 72-9-70 15Z"/>
          <path fill="#d8e6f6" d="m182 50 7 6 29 3-22-7Z"/>
          <path fill="#772936" d="M182 50V23l14 1v28l-7 4Z"/>
          <path fill="#d76438" d="m182 23 7 3v30l-7-6Z"/>
          <path fill="#fff2d5" d="M178 25q0-10 11-8 13-1 11 9l-11 2Z"/>
          <path fill="#142c50" d="M86 97h57v34l-57-4Zm93 14 21-4v40l-21 4Zm28-6 22-4v24l-22 4Z"/>
          <g className="window-light" fill="#ffcc68">
            <path d="M90 101h49v26l-49-3Z"/>
            <path d="m210 108 16-3v17l-16 3Zm-27 6 13-3v13l-13 3Z"/>
          </g>
          <path stroke="#54283a" strokeWidth="2.5" d="m89 110 52 1m-35-12v27m17-27v29m95-22v19m-10-10 19-4"/>
          <path fill="#772936" d="m75 94 4-4v51h-4Zm89 5 6 5v45h-6Z"/>
          <path fill="#152f58" d="m82 126 65 4v5l-65-4Z"/>
          <path fill="#fff2d5" d="M81 126q5-6 15-2l42 2q9-1 10 5Z"/>
          <circle cx="121" cy="78" r="11" fill="#142c50"/>
          <circle cx="121" cy="78" r="7.5" fill="#ffd178"/>
          <path stroke="#742738" strokeWidth="2" d="M121 70v16m-8-8h16"/>
          <circle cx="194" cy="133" r="1.8" fill="#ffd178"/>
          <path fill="#fff0d0" d="M40 145q24-12 67-5l63 9q14-3 29-4 34-6 60-2l20 5v18H40Z"/>
          <path fill="#e2b78b" d="m181 147 14-2q-4 5 12 7 27 5 26 24h-45q15-13-3-20-14-4-4-9"/>
        </g>
      ) : (
        <g>
          <path fill="#b22d24" d="M74 154q-4-65 52-82 43 14 48 83Z"/>
          <path fill="#ffedc8" d="M90 87q1 56 51 71 24-32 14-70Z"/>
          <path fill="#df5832" d="M74 90q32-91 105-63-46 9-11 70-39-22-94-7Z"/>
          <path fill="#ffd080" d="M72 86q57-16 97 5l2 10q-54-21-102-4Z"/>
          <path fill="none" stroke="#ffd089" strokeWidth="2.5" strokeDasharray="3 5" d="M86 76q33-28 75-4"/>
          <circle cx="134" cy="95" r="12" fill="#dd8450"/>
          <circle cx="178" cy="29" r="9" fill="#fff2d4"/>
          <g className="wrapped-gift">
            <path d="M199 115q-22-28-30-14-8 12 30 14 28-26 32-14 5 11-32 14" stroke="#f2bc5e" strokeWidth="6" fill="none"/>
            <path fill="#b93026" d="M164 113h72v43h-72z"/>
            <path stroke="#ffcf7e" strokeWidth="8" d="M201 113v43m-37-32h72"/>
            <ellipse cx="163" cy="120" rx="13" ry="10" fill="#3767ad"/>
          </g>
        </g>
      )}
      {[[27, 24], [266, 21], ...sparks].map(([x,y]) =>
        <path key={x} transform={`translate(${x} ${y})`} fill="#fff2cd" d="M0-7 2-1 6 0 2 1 0 7-2 1-6 0-2-1Z"/>)}
      <path stroke="#ffdfa1" fill="none" d="M6 6h288v164H6z"/>
    </svg>
  )
}

export function MountainPost() {
  return <svg className="mountain-post" {...followPointer} viewBox="0 0 740 278" aria-hidden="true">
    <defs>
      <path id="pine-cut" d="M0 0v-10h-18l10-18-6 2 9-19-5 3L0-75l11 34-6-4 10 20-7-3 11 18H2V0Z"/>
      <g id="chalet-cut">
        <path fill="#d58953" d="M-23 0v-24L0-42l25 18V0Z"/>
        <path fill="#993622" d="M0-42l21-2 29 17v23L25 0v-24Z"/>
        <path stroke="#3767ad" strokeWidth="5" fill="none" d="M-30-18 0-44l30 24"/>
        <path fill="#fff4d8" d="M-33-19 0-49l31-2 25 24-25 3L0-42Z"/>
        <path fill="#1d3e78" d="M-4 0v-14h9V0ZM-17-19h7v9h-7zm28 0h7v9h-7zM31-18h5v8h-5zm10-1h5v8h-5z"/>
      </g>
    </defs>
    <circle cx="440" cy="116" r="95" fill="#f3b364"/>
    <path fill="#f7fbff" d="M287 66q35-1 47-7 27-15 55 0l60 7ZM423 90l48-4q26-18 48 0l54 4Z"/>
    <path fill="#cfe8ff" d="m20 239 172-132 31 18 52-49 77 57 77-32 62 29 64-52 37 15 93 113v49Z"/>
    <path fill="#1d3e78" d="m117 231 181-110 25 6 67-50 77 75 49-27 32 25 32-41 132 120Z"/>
    <path fill="#fff3d4" d="m298 121 25 6 67-50 77 75-54-38 7 22-28-34-22 31 1-15-53 30 11-13Zm179 26 39-22 32 25-31-15-14 16 3-13Z"/>
    <path fill="#3767ad" d="m119 245 96-86 47 22 104-95 70 83 40 11 86-60 124 126Z"/>
    <path fill="#1d3e78" d="m366 86 70 83 40 11-57 40-36-57Zm196 34 64 63-33 8Z"/>
    <path fill="#ffecd0" d="m262 181 104-95 70 83-49-39 1 21-22-39-32 49 6-25Zm214-1 86-60 33 33-35-16-13 19 4-15Z"/>
    <path fill="#3767ad" d="M90 243q110-76 229-42t210-34l164 80Z"/>
    {Array.from({ length: 42 }, (_,i) => <use key={i} href="#pine-cut" fill="#3767ad"
      transform={`translate(${128+i*13} ${218+Math.sin(i/5)*16}) scale(${.27+(i*7%11)*.025})`}/>)}
    <path d="M4 265Q148 209 329 220t204-32q38-26 165 58v25H4Z" fill="#e3d5ac"/>
    <path d="M2 264q191-96 355-45t262-10L740 278H0Z" fill="#f7fbff"/>
    <use href="#chalet-cut" transform="translate(402 231) scale(.86)"/>
    <use href="#chalet-cut" transform="translate(467 214) scale(.61)"/>
    <use href="#chalet-cut" transform="translate(537 204) scale(.49)"/>
    <path fill="#3767ad" d="M241 269q97-42 250-35 79-36 173-11-146-5-165 18-148-8-258 28Z"/>
    <path stroke="#1d3e78" strokeWidth="2" fill="none" d="M70 170Q356 107 658 8M74 174Q360 111 662 12"/>
    <g className="gondola">
      <path fill="none" stroke="#1d3e78" strokeWidth="4" d="m223 156-6-21m-16 4 31-9"/>
      <path fill="#ac3722" stroke="#702f24" strokeWidth="2" d="M189 194v-27q2-18 17-18h36q14 0 16 18v27q-7 13-34 13t-35-13Z"/>
      <path fill="#3767ad" d="M194 183v-17q0-9 9-9h8v26zm21 0v-26h18v26zm22 0v-26h8q8 0 8 10v16z"/>
      <path fill="#ffdfa2" d="M196 179v-13l12-5v18zm21 0v-18h14v18zm22 0v-18l12 4v14z"/>
      <path fill="#fff7e2" d="M190 158q7-14 22-14h27q12 0 18 14l-15-4-22 1-15-2Z"/>
      <path stroke="#ffcd79" strokeWidth="3" d="M189 189h69"/>
      <path fill="#ffcd79" d="m224 190 2 5 5 1-5 2-2 5-2-5-5-2 5-1Z"/>
    </g>
    <g fill="#1d3e78">
      {[[90,241,.63],[124,232,1.24],[149,228,.78],[295,248,.6],[320,246,.92],[344,243,.57],[577,225,1.56],[610,225,2.12],[638,231,1.28],[673,238,.85]].map(([x,y,k]) =>
        <use key={x} href="#pine-cut" transform={`translate(${x} ${y}) scale(${k})`}/>)}
      <path d="M0 265q134-83 337-13-173-38-337 13Zm502-27q129-61 238 24-105-49-238-24Z"/>
    </g>
    <path d="M276 42q8-2 14 5 1-8 12-10m-1 22q7-2 12 4 1-7 11-8m-72 15q6-1 9 3 2-6 9-6" stroke="#1d3e78" strokeWidth="2.5" fill="none"/>
  </svg>
}

export function Discover({ draft, joinClub }: { joinClub?: () => void; draft?: (theme: ThemePreviewCard) => void }) {
  const [category, filter] = useState<FestivalThemeFilter>('all')
  const [query, search] = useState('')
  const results = filterThemePreviews(examples, category, query)
  return (
    <div className="discover">
      <div className="collection">
        <div>
          <p className="rail-sign">Winter collection</p>
          <h1>Discover</h1>
          {joinClub && <button data-action="primary" className="wax" onClick={joinClub}>Open postcard club</button>}
          <p>Browse sample exchanges. Pick a theme and set your own dates.</p>
        </div>
        <MountainPost/>
      </div>
      <div className="theme-filters">
        <label>Find a theme
          <input type="search" name="theme" placeholder="Books, tea…" autoComplete="off" value={query} onChange={e => search(e.target.value)}/>
        </label>
        <Dropdown label="Interest" value={category} onChange={value => filter(value as FestivalThemeFilter)}
          options={[['all', 'All themes'], ['books', 'Books'], ['indie', 'Indie'], ['handmade', 'Handmade']]}/>
        <button data-action="secondary" onClick={() => { filter('all'); search('') }}>Reset filters</button>
      </div>
      {!results.length && <p role="status">No matching themes</p>}
      <div className="prints">
        {results.map(theme => (
          <article key={theme.id}>
            <details name="theme">
              <summary><Poster theme={theme.category}/><span>{theme.title}</span></summary>
              <p>{theme.subtitle}</p>
              <strong>Example dates and group size</strong>
              <p>{Math.max(4, theme.suggestedGroupMin)}–{theme.suggestedGroupMax} friends ·
                {' '}₹{theme.sampleTerms.budgetInr} · Open gifts {date.format(new Date(theme.sampleTerms.openAtIso))}</p>
              <p>{theme.sampleWishIdeas[0]}</p>
              {draft ? <>
                <p>Review the new dates in your draft before creating the room.</p>
                <button data-action="primary" onClick={() => draft(theme)}>Use this theme</button>
              </> : <p>Sign in and pick this theme in Discover to start your own exchange.</p>}
            </details>
          </article>
        ))}
      </div>
    </div>
  )
}
