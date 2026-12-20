import { followPointer } from './Scenery.tsx'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { inviteAlias, roomTitle, type CreateRoomTerms, type InviteOffer } from '../../../packages/contracts/index.ts'
import type { ThemePreviewCard } from '../../../packages/ui/src/contracts/themes.ts'
import type { createEntryController, EntryView } from '../entry.ts'
import { Dropdown } from './Dropdown.tsx'
import { Porter } from './Scenery.tsx'

type Desk = ReturnType<typeof createEntryController>
export const modes = { bought: 'Purchased', handmade: 'Handmade', digital: 'Digital', either: 'Flexible' }
export const cost = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
export const departure = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
})
const stops = ['Join by', 'Send by', 'Open gifts']
const dayMs = 86_400_000
const istDay = (offset: number) => new Date(Date.now() + offset * dayMs + 330 * 60_000).toISOString().slice(0, 10)
const evening = (date: string) => Date.parse(date + 'T18:00:00+05:30')

export function Timetable({ terms }: { terms: Pick<CreateRoomTerms, 'joinBy' | 'sendBy' | 'openAt'> }) {
  return (
    <dl className="timetable">
      {[terms.joinBy, terms.sendBy, terms.openAt].map((iso, i) =>
        <div key={i}><dt>{stops[i]}</dt><dd><time dateTime={iso}>{departure.format(new Date(iso))} IST</time></dd></div>)}
    </dl>
  )
}

function Terms({ terms }: { terms: CreateRoomTerms | InviteOffer }) {
  const mode = 'settlement' in terms ? terms.settlement : terms.mode
  return (
    <div className="booking-review">
      <h2>{terms.title}</h2>
      <p><strong>{cost.format(terms.budgetINR)} including shipping</strong> · <span>{modes[terms.giftMode]}</span></p>
      <Timetable terms={terms}/>
      <p>{mode === 'server-only' ? 'Server-only draw · no blockchain receipt' : 'Devnet draw · check your receipt before buying'}</p>
      <p>Arrange delivery privately with friends. Keep addresses and contact details out of Sledge.</p>
    </div>
  )
}

// The gnome, lamp and post box share one printing plate on both sides of an invitation.
export function PostOffice() {
  return (
    <svg className="post-office" {...followPointer} viewBox="0 0 340 285" aria-hidden="true">
      <circle cx="174" cy="135" r="118" fill="#3767ad"/>
      <circle cx="214" cy="97" r="65" fill="#ffd99d"/>
      <path fill="#78afea" d="m53 159 69-78 16 20 47-49 50 69 24-20 43 74-129 56z"/>
      <path fill="#ffeccb" d="m147 91 38-39 35 49-37-28-8 26-2-20zm-48 17 23-27 16 20-18-9z"/>
      <path fill="#132d59" d="m4 241 32-67H23l26-53H38l28-64 27 64H83l23 53H91l35 63m103-11 19-45h-9l26-53h-10l26-63 26 63h-11l22 53h-9l25 51"/>
      <path d="M43 112q25 18 47 0m-58 51q34 17 65 0m165-42q20 11 39 0m-49 46q32 12 60 0" stroke="#ffc865" strokeWidth="4" strokeDasharray="1 9" strokeLinecap="round" fill="none"/>
      <path fill="#cfe8ff" d="M6 245q63-19 141-10 91-27 187 4-38 30-173 30Q44 266 6 245"/>
      <path fill="#fff1cf" d="M6 240q56-29 143-9 73-23 185 2-52 19-163 21T6 240"/>
      <g fill="#ffebbe">
        <path d="m112 12 3 12 9 3-9 3-3 10-3-10-9-3 9-3zm173 10 2 8 7 2-7 2-2 9-2-9-7-2 7-2z"/>
        {[32,83,135,162,260,303,316].map((x,i) => <circle key={x} cx={x} cy={[72,43,65,19,48,75,123][i]} r="2.4"/>)}
      </g>
      <g className="post-box">
        <path fill="#712b28" d="M177 130h74v104h-74z"/>
        <path fill="#b82540" d="M178 128h60v103h-60z"/>
        <path fill="#822e24" d="M167 127q47-36 94 0v9h-94z"/>
        <path fill="#ffedcf" d="M164 129q9-19 51-19 39 0 49 19l-8 3q-26-11-55-4l-11 7-5-6z"/>
        <path fill="#e9aa55" d="M182 143h51v18h-51zM173 221h82v5h-82z"/>
        <path fill="#361d28" d="M184 147h47v10h-47zM172 227h85v9h-85z"/>
        <path fill="#ffdaa1" d="M181 180h52v22h-52z"/>
        <path fill="#91291e" d="m206 182 3 6 6 3-6 2-3 6-3-6-6-2 6-3zm-20 4h12l-4 4h-5zm29 0h13l-4 4h-6z"/>
        <path stroke="#6c3829" strokeWidth="6" d="M214 111V78"/>
        <path fill="#6c3829" d="M197 70h35l-5 27h-25zm-3-2 20-20 20 20z"/>
        <path fill="#ffc066" d="M202 74h24l-3 19h-18z"/>
        <path fill="#fff1c2" d="m214 76 6 9-6 8-6-8zM194 65q6-9 20-17 11 5 20 17l-21-10z"/>
      </g>
      <g className="post-gnome">
        <path d="m93 196-19-42q-11-17-20 1l2 7" fill="none" stroke="#fff4d0" strokeWidth="9" strokeLinecap="round"/>
        <path d="m93 196-19-42q-11-17-20 1l2 7" fill="none" stroke="#c4402b" strokeWidth="9" strokeDasharray="6 7"/>
        <path fill="#40252a" d="M93 218h21l9 14 14 2q12 2 6 10H97zm37 1h18l7 10q18-1 10 11h-28z"/>
        <path fill="#d49144" d="m75 175 35-13 12 49-42 12q-20-15-5-48"/>
        <path stroke="#764031" strokeWidth="3" fill="none" d="m70 187 30-10m-30 18 32-10m-31 19 32-10m-29 17 32-10"/>
        <path fill="#3767ad" d="M90 226q-6-50 20-58l23-5 21 7 24-19 10 15-32 30 6 30q-38 12-72 0"/>
        <path d="M91 218q28 7 70-2m-54-14 2-3 3 3 3-3 3 3 3-3 3 3" fill="none" stroke="#e9b064" strokeWidth="3"/>
        <path fill="#edc791" d="M102 157q12-22 47 0l8 19-18 10-27-11z"/>
        <path fill="#fff0cb" d="M91 164q35 4 43-4 5 20 21 17l6 25-9-4-6 16-4-7-4 9q-35-11-42-35l-6 4z"/>
        <path fill="#c14129" d="M87 168Q85 100 162 94q-29 19-9 58z"/>
        <path fill="#98231d" d="M87 168q3-37 20-49l-6 30 23-20-10 22z"/>
        <path d="M85 169q25-20 66-14" fill="none" stroke="#ffdda3" strokeWidth="10" strokeLinecap="round"/>
        <circle cx="163" cy="94" r="8.5" fill="#ffcf7d"/>
        <ellipse cx="144" cy="166" rx="13" ry="10" fill="#ec8656"/>
        <g className="post-letter">
          <path fill="#ffedc2" stroke="#8d4024" strokeWidth="1.6" d="m158 141 39-10 6 24-39 10z"/>
          <path stroke="#b66536" strokeWidth="1.5" fill="none" d="m158 141 23 10 16-20"/>
          <circle cx="181" cy="151" r="3.5" fill="#a92f21"/>
          <path fill="#8e2823" d="M170 161q-8-13 2-12l3 2q1-15 11-6 10 10-5 20z"/>
        </g>
      </g>
    </svg>
  )
}

export function RailDialog({ title, children, cancel, sensitive = false }: {
  title: string; children: ReactNode; cancel: () => void; sensitive?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  useLayoutEffect(() => {
    if (!sensitive) return
    const hide = () => { if (document.hidden) cancel() }
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [sensitive, cancel])
  return (
    <dialog ref={ref} className="rail-confirm" aria-labelledby="confirm-title" onCancel={() => cancel()}>
      <div className="dialog-heading">
        <h2 id="confirm-title">{title}</h2>
        {!sensitive ? <Porter/> : <svg viewBox="0 0 120 78" aria-hidden="true">
          <g transform="rotate(-24 57 43)">
            <path d="M9 39h66v10H36v15h-8v-8h-6v8H12V49H9z" fill="#9a571e"/>
            <path d="M9 38h66v7H9z" fill="#e0a344"/>
            <path d="M14 40h53" stroke="#ffde8a" strokeWidth="2"/>
            <circle cx="87" cy="44" r="18" stroke="#96501c" fill="none" strokeWidth="10"/>
            <circle cx="87" cy="43" r="18" stroke="#e1a03e" fill="none" strokeWidth="6"/>
            <path d="M87 33l2 8 7 2-7 2-2 8-2-8-7-2 7-2z" fill="#9b3925"/>
          </g>
          <path d="M61 30Q49 12 31 7q4 7-7 8 10 4 6 11 12-6 12 4 9-6 19 0m-2 6q-11 9-10 26 5-4 8 4 1-9 11-6-6-9 2-10-10-5-11-14" fill="#132d59"/>
          <path d="M59 32Q51 18 32 14m26 22-1 21" stroke="#78afea" strokeWidth="2" fill="none"/>
          <circle cx="54" cy="30" r="6" fill="#c84525"/><circle cx="63" cy="29" r="5" fill="#9f3022"/>
          <circle cx="60" cy="37" r="5" fill="#ba3121"/>
        </svg>}
      </div>
      {children}
    </dialog>
  )
}

export function Confirm({ title, children, cancel, accept, cancelLabel, acceptLabel, acceptAction = 'primary' }: {
  title: string; children: ReactNode; cancel: () => void; accept: () => void; cancelLabel: string; acceptLabel: string
  acceptAction?: 'primary' | 'negative'
}) {
  return (
    <RailDialog title={title} cancel={cancel}>
      {children}
      <div className="row">
        <button data-action="secondary" type="button" onClick={cancel}>{cancelLabel}</button>
        <button data-action={acceptAction} type="button" className="wax" onClick={accept}>{acceptLabel}</button>
      </div>
    </RailDialog>
  )
}

function Booking({ heading, caption, children }: { heading: string; caption: string; children: ReactNode }) {
  return (
    <div className="booking">
      <div className="booking-plate">
        <div className="rail-sign">Alpine Express <span>№ 024</span></div>
        <PostOffice/>
        <p>{caption}</p>
      </div>
      <div className="booking-page">
        <h1>{heading}</h1>
        {children}
      </div>
    </div>
  )
}

export function Create({ desk, follow, template, dirty, devnet = false }: {
  devnet?: boolean
  desk: Desk; follow: () => void; template?: ThemePreviewCard; dirty?: () => void
}) {
  const [terms, review] = useState<CreateRoomTerms>()
  const [error, explain] = useState<{ field: string; note: string }>()
  const [changed, edit] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const title = useRef<HTMLInputElement>(null)
  const firstDay = evening(istDay(0)) > Date.now() ? 0 : 1
  useEffect(() => {
    // The loopback walkthrough navigates to a new document on successful creation.
    if (!changed || (terms && !dirty)) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed, terms, dirty])
  useLayoutEffect(() => {
    if (terms) button.current?.focus()
    else if (changed) title.current?.focus()
  }, [terms])
  function check(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const node = e.currentTarget
    const data = new FormData(node)
    const value = (field: string) => String(data.get(field)).trim()
    const fail = (field: string, note: string) => {
      explain({ field, note })
      node.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus()
    }
    if (!value('title')) return fail('title', 'Enter a name for the exchange.')
    if (!roomTitle.safeParse(value('title')).success)
      return fail('title', 'Remove angle brackets and hidden formatting from the room name.')
    const amount = Number(value('budget'))
    if (!value('budget') || !Number.isInteger(amount) || amount < 0 || amount > 100000)
      return fail('budget', 'Enter a whole amount from ₹0 to ₹1,00,000.')
    const [join, send, open] = ['join', 'send', 'open'].map(k => evening(value(k)))
    if (!(join > Date.now())) return fail('join', 'Choose a future time for joining.')
    if (!(send > join)) return fail('send', 'Choose a send date after joining closes.')
    if (!(open >= send)) return fail('open', 'Open gifts on or after the send date.')
    if (open > Date.now() + 30 * dayMs) return fail('open', 'Choose a date within the next 30 days.')
    const mode = value('mode')
    review({
      title: value('title'), budgetINR: amount, plays: !data.has('organise'), settlement: devnet ? 'solana-devnet-memo' : 'server-only',
      giftMode: mode === 'digital' || mode === 'handmade' || mode === 'either' ? mode : 'bought',
      joinBy: new Date(join).toISOString(), sendBy: new Date(send).toISOString(), openAt: new Date(open).toISOString(),
    })
  }
  const invalid = (field: string) => error?.field === field ? { 'aria-invalid': true, 'aria-describedby': 'booking-error' } : {}
  const message = error && <p id="booking-error" role="alert">{error.note}</p>
  function change() { edit(true); dirty?.(); explain(undefined) }
  return (
    <Booking heading={terms ? 'Review your exchange' : 'Start a gift exchange'}
      caption="A private carriage for 4–12 friends. You choose who gets an invitation.">
      <form hidden={!!terms} noValidate onSubmit={check} onChange={change}>
        <label>Room name
          <input ref={title} name="title" dir="auto" autoComplete="off" required maxLength={60}
            defaultValue={template?.title ?? 'Winter gift club'} {...invalid('title')}/>
        </label>
        {error?.field === 'title' && message}
        <div className="booking-fields">
          <label>Gift budget (₹)
            <input name="budget" type="number" inputMode="numeric" min="0" max="100000" required
              aria-describedby="budget-info" defaultValue={template?.sampleTerms.budgetInr ?? 700} {...invalid('budget')}/>
          </label>
          <Dropdown label="Gift type" name="mode" defaultValue={template?.sampleTerms.giftMode}
            options={Object.entries(modes)} onChange={change}/>
        </div>
        <p id="budget-info">Per person, including shipping. Choose ₹0 for a no-spend exchange.</p>
        <fieldset>
          <legend>Schedule · 6 pm IST</legend>
          <div className="booking-fields">
            {['join', 'send', 'open'].map((name, i) => (
              <label key={name}>{stops[i]}
                <input type="date" name={name} required min={istDay(firstDay)} max={istDay(firstDay+29)}
                  defaultValue={istDay([2, 7, 10][i])} {...invalid(name)}/>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="tick"><input type="checkbox" name="organise"/> Organise without taking part in the draw</label>
        {error?.field !== 'title' && message}
        <button data-action="primary" className="wax">Review terms</button>
      </form>
      {terms && <>
        <Terms terms={terms}/>
        {devnet && <p>Sledge publishes a public Devnet commitment for the draw and any repair. It contains no names, wish lists or assignments.</p>}
        <p><strong>{terms.plays ? 'Host and player' : 'Organiser only'}</strong> · Terms are fixed once created.</p>
        <div className="row">
          <button data-action="primary" className="wax" onClick={async () => { await desk.create(terms); follow() }}>Create room</button>
          <button data-action="secondary" ref={button} onClick={() => review(undefined)}>Edit terms</button>
        </div>
      </>}
    </Booking>
  )
}

export function Invitation({ offer, desk, account, alias, follow, decline }: {
  offer: InviteOffer; desk: Desk; account: string; alias?: string; follow: () => void; decline: () => void
}) {
  const [invalid, mark] = useState(false)
  return (
    <Booking heading="Your invitation" caption="Check the dates and gift budget. Joining saves a seat. You’ll confirm your wishes after the list locks.">
      <p>{account}</p>
      <Terms terms={offer}/>
      <form onSubmit={async e => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const result = inviteAlias.safeParse(data.get('alias'))
        if (!result.success) {
          mark(true)
          e.currentTarget.querySelector('input')?.focus()
          return
        }
        await desk.accept(result.data, data.has('agree'))
        follow()
      }}>
        <label>Display name
          <input name="alias" dir="auto" autoComplete="off" required spellCheck="false" maxLength={32} defaultValue={alias}
            aria-invalid={invalid} onChange={() => mark(false)} aria-describedby="alias-help"/>
        </label>
        <p id="alias-help" role={invalid ? 'alert' : undefined}>{invalid ? 'Use letters, numbers or emoji. Leave out links and contact details.'
          : 'Choose a unique name for this room. Everyone on the guest list will see it.'}</p>
        <label className="tick"><input type="checkbox" required name="agree"/> I agree to the room terms and budget.</label>
        <div className="row">
          <button data-action="primary" className="wax">Join room</button>
          <button data-action="negative" type="button" onClick={decline}>Decline invitation</button>
        </div>
      </form>
    </Booking>
  )
}

export function InvitationProblem({ error, desk, back }: { error: NonNullable<EntryView['error']>; desk: Desk; back: () => void }) {
  const stale = error.code === 'STALE'
  const retry = stale || error.action === 'retry'
  return (
    <Booking heading={stale ? 'The room changed' : 'Invitation unavailable'} caption="Private invitations belong to one verified inbox.">
      {retry ? <RetryRequest entry={{ error }} retry={desk.preview} preview/> :
        <p role="alert">Use the original link with the invited account. The room may be full, or the link may have expired or been used. Check with your host.</p>}
      <button data-action="primary" onClick={back}>Back to departures</button>
    </Booking>
  )
}

export function RetryRequest({ entry, retry, preview }: { entry: EntryView; retry: () => void; preview?: boolean }) {
  const delay = entry.error?.retryAfterMs ?? 0
  const [waiting, wait] = useState(delay > 0)
  useEffect(() => {
    if (!delay) return
    const timer = window.setTimeout(() => wait(false), delay)
    return () => clearTimeout(timer)
  }, [delay])
  return (
    <div className="booking-retry">
      <p role="alert">{waiting ? 'Too many attempts. Wait before checking again.' :
        preview ? 'Review the latest terms before joining.' :
        'The result is uncertain. Retry the same request to check it.'}</p>
      <button data-action="primary" disabled={waiting || !!entry.busy} onClick={retry}>{preview ? 'Review latest terms' : 'Retry'}</button>
    </div>
  )
}

export function CopyInvitation({ link }: { link: string }) {
  const [result, set] = useState<'copied' | 'manual'>()
  const manual = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (result !== 'manual') return
    const hide = () => set(undefined)
    manual.current?.select()
    window.addEventListener('blur', hide)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('blur', hide)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [result])
  return <>
    <button data-action="secondary" type="button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(link)
        set('copied')
      } catch {
        if (!document.hidden) set('manual')
      }
    }}>Copy invitation</button>
    {result === 'copied' && <p role="status">Copied. Share only with the invited person.</p>}
    {result === 'manual' && <div>
      <p role="status">Clipboard unavailable. Copy the selected link, then hide it.</p>
      <label>Copy this private link
        <input name="private-link" autoComplete="off" spellCheck={false} readOnly ref={manual} value={link} onFocus={e => e.currentTarget.select()}/>
      </label>
      <button type="button" onClick={() => set(undefined)}>Hide link</button>
    </div>}
  </>
}
