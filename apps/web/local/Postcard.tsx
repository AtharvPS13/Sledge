import { RobinStamp } from '../site/Story.tsx'
import './postcard.css'

export const designs = {
  Stars: 'The night train under a shooting star',
  Pines: 'A gnome sledging through the fir trees',
  Moon: 'A little fox above a moonlit village',
}
export const greetings = ['Warm wishes', 'Happy holidays', 'Sending cheer']

function Fir({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path fill="#0c323b" d="M-4 0v-17l-34 4 22-38-13 4 21-37-9 5L0-119l18 40-9-5 20 37-12-4 20 38-32-4V0Z"/>
    <path fill="#286365" d="M0-119v32l-17 8Zm-8 35 8 3v19l-29 15Zm-8 33 16-3v22l-38 19Z"/>
    <path fill="#c7dfd9" d="M0-119l10 24-10-6-11 9Zm-8 35 13 9-12-2-15 18Zm-8 33 14 5-11 2-16 16Z"/>
  </g>
}

function Stars() {
  return <>
    <g data-layer="shooting-star">
      <path d="M-20 115Q154-6 326 47Q155 8-20 128Z" fill="#e7a45c"/>
      <path d="M-20 129Q161 9 322 48Q173 24-20 143Z" fill="#f9d692"/>
      <path d="M335 17l4 22 13-7-7 13 24 5-24 3 6 14-13-9-5 24-4-24-13 7 7-13-23-5 24-3-7-14 13 9Z" fill="#fff0bb"/>
    </g>
    <g data-layer="viaduct">
      <path fill="#0a2634" d="M0 155h520v117H0Z"/>
      {[12, 96, 180, 264, 348, 432].map(x => <g key={x} transform={`translate(${x} 178)`}>
        <path d="M0 94V35a35 35 0 1 1 70 0v59Z" fill="#477585" stroke="#bb7850" strokeWidth="3"/>
        <path d="M1 94V35q8-20 21-10L51 5l19 19v70Z" fill="#1d4d59"/>
        <path d="m13 35 38-30-6 16-5-3-9 9Z" fill="#bcd6d5"/>
      </g>)}
      <path d="M0 159h520m-520 8h520" stroke="#edb36e" strokeWidth="3"/>
    </g>
    <g data-layer="night-train">
      <path fill="#ffe2b0" d="M327 102Q304 81 271 91q-9-13-32-6-24-13-57-3-22-6-42 1-15-3-28 5l123 7q33 17 92 7Z"/>
      {[54,137,220].map(x => <g key={x} transform={`translate(${x} 118)`}>
        <path fill="#b23422" d="M-77 0H0v29h-77Z"/>
        <path d="M-81 0h85l-3-6h-79Z" fill="#102936"/>
        <path d="M-79-5h80" stroke="#fff5df" strokeWidth="3"/>
        <path d="M-73 10h68" stroke="#ffd58a" strokeWidth="10" strokeDasharray="9 5"/>
        <path d="M-77 20H0" stroke="#ffb854" strokeWidth="2"/>
        <circle cx="-63" cy="30" r="6" fill="#142434"/><circle cx="-14" cy="30" r="6" fill="#142434"/>
      </g>)}
      <path d="M224 143v-27h47v5h49v-12h-4v-7h21v7h-4v11h7v21l15 12H220v-10Z" fill="#122632"/>
      <path fill="#c83821" d="M224 113h47v26h69v7H224Z"/>
      <path d="M219 113h58l-4-6h-50Z" fill="#071f2e"/>
      <path d="M232 124h33" stroke="#ffe8a9" strokeWidth="11" strokeDasharray="14 5"/>
      {[237,261,285,309].map(x => <circle key={x} cx={x} cy="145" r="10" fill="#102431" stroke="#f0954a" strokeWidth="3"/>)}
      <path d="M236 145h74" stroke="#ffda93" strokeWidth="3"/>
      <path fill="#ffd279" opacity=".65" d="m340 129 128-27v49Z"/>
      <circle cx="341" cy="129" r="6" fill="#fff1bc"/>
    </g>
    <Fir x={478} y={264} size={1.65}/><Fir x={510} y={263} size={2.1}/><Fir x={36} y={273} size={1.23}/>
  </>
}

function Pines() {
  return <>
    <g data-layer="forest">
      {[15,55,95,139,184,221,275,322,372,412,467,515].map((x, i) =>
        <Fir key={x} x={x} y={205 - i * 5} size={[1.8,1.35,1,.76,.9][i%5]}/>)}
      <path d="M0 171Q249 195 520 121v151H0Z" fill="#c0e2de"/>
      <path d="M0 160q247 95 520-27v139H0Z" fill="#fff1ce"/>
      <path d="M50 252q240-6 470-98v10Q266 254 50 252" fill="#a3ced0"/>
    </g>
    <g data-layer="sledge" transform="translate(244 154) rotate(-12)">
      <ellipse cx="2" cy="61" rx="100" ry="7" fill="#7cb5b5"/>
      <path d="M-80 58H87q20 0 20-15t-12-9" fill="none" strokeWidth="6" strokeLinecap="round" stroke="#972b20"/>
      <path d="M-61 57V39m115 18V39" stroke="#b57036" strokeWidth="7"/>
      <rect x="-78" y="32" width="155" height="11" rx="4" fill="#cc4427"/>
      <path fill="#0e4147" d="M21-5h50v37H21z"/><path d="M44-5v37M21 8h50" stroke="#fbb553" strokeWidth="6"/>
      <path fill="#ac3220" d="M28-32h35v27H28z"/><path d="M48-32v27" stroke="#f7c061" strokeWidth="5"/>
      <path d="M-22-25Q38-8 58-48l24 3-6 8 21-1Q30 6-22-12" fill="#d13d24"/>
      <path d="M-21-29Q7-27 20 28l-47 4-32-22Z" fill="#185353"/>
      <path d="M-52 16q-16-14-19-3l3 19h21l16-9" fill="#522827"/>
      <path d="M-66-29q-4 29 16 45l2-9 6 10q22-14 21-45Z" fill="#fff4dc"/>
      <path d="M-70-27q8-50 52-64 12-2 32 11-31 0-33 53Z" fill="#bf341e"/>
      <path d="M-68-28q20-5 48 0" stroke="#89291e" strokeWidth="10" strokeLinecap="round"/>
      <circle cx="14" cy="-80" r="8" fill="#fff6e1"/>
      <ellipse cx="-57" cy="-23" rx="12" ry="10" fill="#f0a463"/>
      <path d="M-17-3q1 13 16 14" strokeWidth="12" stroke="#0c3637" fill="none" strokeLinecap="round"/>
      <circle cx="-3" cy="11" r="9" fill="#bf361d"/>
    </g>
    <Fir x={488} y={268} size={1.8}/><Fir x={436} y={274} size={1.1}/>
  </>
}

function Moon() {
  return <>
    <g data-layer="moon">
      <path d="M383 14a54 54 0 1 1-62 79 52 52 0 0 0 62-79Z" fill="#ffda96"/>
      <path d="m307 51 26-1q13-10 29-3l19 4zm70 36 31-2q11-8 19-4 13-6 23 2l22 4Z" fill="#efae83"/>
    </g>
    <g data-layer="village">
      <path fill="#a9d0d0" d="M0 186q97 27 287-6t233-7v99H0Z"/>
      {[230,267,313,345,390,429,465].map((x,i) => <g key={x} transform={`translate(${x} ${188 + (i % 3)*12})`}>
        <path fill={i%2 ? '#963426' : '#163a44'} d="M-17 0v-20L0-33l17 13V0Z"/>
        <path d="M-20-17 0-34l22 17" fill="none" stroke="#fff3dc" strokeWidth="5"/>
        <path d="M-12-10h25" stroke="#ffd184" strokeWidth="8" strokeDasharray="6 4"/>
      </g>)}
      <path d="M0 188Q154 171 328 218q109 14 192-25v79H0Z" fill="#f8ebcc"/>
      <path d="M0 223q167-8 348 21l-221-8Z" fill="#89b8be"/>
    </g>
    <g data-layer="fox">
      <path fill="#c34a21" d="M158 229Q44 254 42 182q40 30 84 8Z"/>
      <path fill="#fff3d8" d="M42 182q21 16 49 13l-9 8 11 2-22 17q-27-13-29-40"/>
      <path fill="#de612a" d="M126 229q-17-32 24-66l-7-40 24 19 8-1 19-26 2 32 28 5-34 19-3 18-10 41Z"/>
      <path d="m159 170 12 7 14-19 39-6-32 22-4 22-9 32-13-35Z" fill="#fff2d6"/>
      <path d="m149 135 5 18 9-10Zm40-7-9 15 11 2Zm25 23 13-2-7 8Z" fill="#572626"/>
      <circle cx="192" cy="150" r="2.4" fill="#142730"/>
      <path d="m149 165 34 15m-23-6-20 21-21-1" stroke="#9d2b22" strokeWidth="9" fill="none"/>
      <path d="m183 212-6 17h12l-6-6 4-11" fill="#472522"/>
    </g>
    <Fir x={26} y={250} size={1.8}/><Fir x={498} y={272} size={1.3}/>
  </>
}

export function Postcard({ art, greeting }: { art: string; greeting?: string }) {
  if (!Object.hasOwn(designs, art) || (greeting !== undefined && !greetings.includes(greeting)))
    return <p role="alert">This postcard isn’t in the collection. Refresh to check again.</p>
  const stars = art === 'Stars', pines = art === 'Pines'
  return (
    <figure data-postcard={art}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 272" role="img"
        aria-label={`${art} · ${designs[art as keyof typeof designs]}`}>
        <g data-layer="alpine-pass">
          <path fill={stars ? '#122f48' : pines ? '#42777b' : '#19354b'} d="M0 0h520v272H0Z"/>
          {pines && <circle cx="228" cy="89" r="64" fill="#ffc782"/>}
          {[15,62,93,126,162,204,279,318,377,449,480,501].map((x,i) => <path key={x} fill="#ffedbd"
            transform={`translate(${x} ${[43,17,84,31,57,75,20,92,26,39,86,17][i]}) scale(${[.6,1,.4,.33][i%4]})`}
            d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12Z"/>)}
          <path d="M0 115 85 45l76 68 65-28 49 37 31-14 88 55 74-102 52 51v160H0Z" fill="#4d7689"/>
          <path d="M9 110 85 45l76 68-55-32 3 12-21-23-14 18 1-17Zm159 3 58-28 49 37-47-23-5 10-10-7Zm226 50 74-102 52 51-31-17-15 5-6-23-25 45 1-9Z" fill="#cfe3dc"/>
          <path d="M0 143q64-44 147-14t135 6q76-23 157 11l81-48v174H0Z" fill="#215361"/>
        </g>
        {stars ? <Stars/> : pines ? <Pines/> : <Moon/>}
        <path d="M0 229q50-5 164 18t356-15v40H0Z" fill="#fbf1d9"/>
        <path d="M7 7h506v258H7Z" stroke="#eabd76" fill="none" strokeWidth="2"/>
      </svg>
      {greeting && <figcaption><span>{greeting}</span><RobinStamp/></figcaption>}
    </figure>
  )
}
