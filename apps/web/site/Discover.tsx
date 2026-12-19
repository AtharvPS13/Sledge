import { useState } from 'react'
import { publicThemeExamples } from '../../../packages/ui/src/contracts/themeExamples.ts'
import { filterThemePreviews, type FestivalThemeFilter, type ThemePreviewCard } from '../../../packages/ui/src/contracts/themes.ts'

const examples = publicThemeExamples().themes
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })

// Three linocut scenes share the same mountain pass, with a different foreground at each stop.
export function Poster({ theme }: { theme: string }) {
  const books = theme === 'books', studio = theme === 'indie'
  return (
    <svg className="poster" viewBox="0 0 300 176" aria-hidden="true">
      <path fill={books ? '#193954' : studio ? '#973a2b' : '#16494a'} d="M0 0h300v176H0z" />
      <circle cx={studio ? 93 : 220} cy="59" r="40" fill="#ffd798"/>
      {books && <circle cx="202" cy="48" r="36" fill="#193954"/>}
      <path fill="#a9ced1" d="M0 106 63 43l21 21 17-9 46 46 38-34 12 6 38-25 65 55v73H0z"/>
      <path fill="#fff2d5" d="m0 106 63-63 21 21 17-9 46 46-43-29-6 12-6-11-20 14 6-18-14-10-14 28 2-20zm158-14 27-25 12 6 38-25 65 55-55-33 4 15-15-20-18 24 6-21-18 14-18-7z"/>
      <path fill="#0c2b38" d="M0 97q69-20 151 21 76-39 149-28v86H0Z"/>
      {[14, 44, 256, 285].map((x, i) => (
        <path key={x} transform={`translate(${x} 142) scale(${i % 2 ? .65 : 1})`}
          fill="#225459" d="m0-82-14 36 7-2-16 26 10-3L-31 0h62L13-25l10 3L7-48l7 2Z"/>
      ))}
      <path fill="#fff0d0" d="M0 145q80-18 141 0t159-15v46H0Z"/>
      {books ? (
        <g>
          <path fill="#a63a28" stroke="#ffd690" strokeWidth="3" d="m44 113 104 23 104-23 8 26-112 22-112-22z"/>
          <path fill="#ffe4ac" d="m149 146-100-18 7-39q50-12 93 23 50-36 94-23l8 39z"/>
          <path fill="#fff2d4" d="M149 146Q119 101 61 108l4-38q63 1 84 42 39-42 87-44l4 41q-56-1-91 37"/>
          <path stroke="#a2613d" fill="none" strokeWidth="2" d="M149 112v34M78 86q27 2 49 17M77 94q27 2 49 17M226 85q-29 4-54 18M227 93q-29 4-54 18"/>
          <path fill="#a53228" d="m200 101 10-4 6 47-8-5-5 9z"/>
        </g>
      ) : studio ? (
        <g>
          <path fill="#f4b162" stroke="#112b39" strokeWidth="4" d="M72 147V84l81-50 78 50v63Z"/>
          <path fill="#6d2022" d="m57 94 95-67 91 67-90-40Z"/>
          <path fill="none" stroke="#fff0d0" strokeWidth="8" d="m55 89 97-66 96 66"/>
          <path fill="#143944" d="M88 97h32v31H88zM182 97h32v31h-32zM134 147V97q18-23 35 0v50"/>
          <path stroke="#f4b162" strokeWidth="3" d="M104 95v37m94-37v37M85 110h38m56 0h38"/>
          <path stroke="#173c3f" strokeWidth="7" fill="none" d="M76 78q76 30 150 0"/>
          <path stroke="#ffe19b" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 10" fill="none" d="M76 78q76 30 150 0"/>
        </g>
      ) : (
        <g>
          <path fill="#b22d24" d="M74 154q-4-65 52-82 43 14 48 83Z"/>
          <path fill="#ffedc8" d="M90 87q1 56 51 71 24-32 14-70Z"/>
          <path fill="#df5832" d="M74 90q32-91 105-63-46 9-11 70-39-22-94-7Z"/>
          <path fill="#ffd080" d="M72 86q57-16 97 5l2 10q-54-21-102-4Z"/>
          <circle cx="134" cy="95" r="12" fill="#dd8450"/>
          <circle cx="178" cy="29" r="9" fill="#fff2d4"/>
          <path d="M199 115q-22-28-30-14-8 12 30 14 28-26 32-14 5 11-32 14" stroke="#f2bc5e" strokeWidth="6" fill="none"/>
          <path fill="#b93026" d="M164 113h72v43h-72z"/>
          <path stroke="#ffcf7e" strokeWidth="8" d="M201 113v43m-37-32h72"/>
          <ellipse cx="163" cy="120" rx="13" ry="10" fill="#29746c"/>
        </g>
      )}
      {[[27, 24], [110, 36], [266, 21], [184, 53], [235, 119], [64, 128]].map(([x,y]) =>
        <path key={x} transform={`translate(${x} ${y})`} fill="#fff2cd" d="M0-7 2-1 6 0 2 1 0 7-2 1-6 0-2-1Z"/>)}
      <path stroke="#ffdfa1" fill="none" d="M6 6h288v164H6z"/>
    </svg>
  )
}

export function Discover({ draft }: { draft?: (theme: ThemePreviewCard) => void }) {
  const [category, filter] = useState<FestivalThemeFilter>('all')
  const [query, search] = useState('')
  const results = filterThemePreviews(examples, category, query)
  return (
    <div className="discover">
      <p className="rail-sign">Winter collection</p>
      <h1>Discover</h1>
      <p>Choose a theme for a private exchange. These examples have no live seats.</p>
      <div className="theme-filters">
        <label>Find a theme
          <input type="search" name="theme" autoComplete="off" value={query} onChange={e => search(e.target.value)}/>
        </label>
        <label>Interest
          <select value={category} onChange={e => filter(e.target.value as FestivalThemeFilter)}>
            <option value="all">All themes</option><option value="books">Books</option>
            <option value="indie">Indie</option><option value="handmade">Handmade</option>
          </select>
        </label>
        <button onClick={() => { filter('all'); search('') }}>Reset filters</button>
      </div>
      {!results.length && <p role="status">No matching themes</p>}
      {results.map(theme => (
        <article key={theme.id}>
          <details>
            <summary><Poster theme={theme.category}/><span>{theme.title}</span></summary>
            <p>{theme.subtitle}</p>
            <strong>Example dates and group size</strong>
            <p>{Math.max(4, theme.suggestedGroupMin)}–{theme.suggestedGroupMax} friends ·
              {' '}₹{theme.sampleTerms.budgetInr} · Open gifts {date.format(new Date(theme.sampleTerms.openAtIso))}</p>
            <p>{theme.sampleWishIdeas[0]}</p>
            {draft ? <>
              <p>Review the new dates in your draft before creating the room.</p>
              <button onClick={() => draft(theme)}>Use this theme</button>
            </> : <p>Sign in, then choose this theme in Discover to start a private draft.</p>}
          </details>
        </article>
      ))}
    </div>
  )
}
