import { useEffect, useState, useRef } from 'react'
import { flushSync } from 'react-dom'
import { StationShell } from '../site/Station.tsx'
import { MountainPost, Poster } from '../site/Discover.tsx'
import { Confirm, PostOffice, RailDialog } from '../site/Booking.tsx'
import { RobinStamp } from '../site/Story.tsx'
import { designs, greetings, Postcard } from './Postcard.tsx'
import { Safety, StewardLantern, type StewardCase } from './PostcardSafety.tsx'
import { Dropdown } from '../site/Dropdown.tsx'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import { PromptBoard } from '../../../packages/ui/src/components/PromptBoard.tsx'
import type {
  LocalPromptIntent, PromptBoardEntry, PromptBoardState, PromptReportCategory,
} from '../../../packages/ui/src/contracts/localPrompt.ts'
import { pilotNames as names } from './shared.ts'
import { names as players } from './shared.ts'

const titles = {
  Books: 'The Midnight Readers',
  Indie: 'A Very Indie Christmas',
  Handmade: 'Christmas Without Money',
}
type PromptApiItem =
  | { contentId: string; hidden: true }
  | { contentId: string; promptId: 'BooksOrCocoa'; choice: 'Books' | 'Cocoa'; alias: string }
export type Card = {
  id: string
  theme: keyof typeof titles
  revision: number
  count: number
  deadline: number
  status: string
  version?: number
  readyCount: number
  ready: boolean
  sent?: boolean
  arrived?: boolean
  received?: boolean
  avoid?: string[]
  preference?: string
  recipient?: string
  style?: string
  postcard?: { art: string; greeting: string }
  owner: boolean
  eligible: boolean
  alias?: string
  state?: string
  requests?: string[]
  peers?: { alias: string; hidden: boolean; reported: boolean }[]
  appeals?: string[]
  cases?: StewardCase[] | null
  prompts?: PromptApiItem[]
}
const motifs = Object.keys(designs)
function Compose({ r, send, hide }: { r: Card; send: (art: string, greeting: string) => void; hide: () => void }) {
  const [art, setArt] = useState(r.style ?? '')
  const [greeting, setGreeting] = useState(greetings[0])
  if (!motifs.includes(art)) return <p role="alert">Refresh to check the current postcard style.</p>
  return (
    <div data-assignment>
      <div className="mail-heading">
        <h3>For {r.recipient}</h3>
        <button onClick={hide}>Hide assignment</button>
      </div>
      <p>Preferred illustration · {r.style}</p>
      <Postcard art={art} greeting={greeting}/>
      <div className="mail-options">
        <Dropdown label="Illustration" value={art} onChange={setArt} options={motifs}/>
        <Dropdown label="Greeting" value={greeting} onChange={setGreeting} options={greetings}/>
      </div>
      <p>You can send one postcard. Your room alias won’t be printed on it.</p>
      <button className="wax" onClick={() => send(art, greeting)}>Send postcard</button>
    </div>
  )
}
function Play({ r, update, hide }: { r: Card; update: (body: object) => void; hide: () => void }) {
  const [preference, prefer] = useState(r.preference ?? motifs[0])
  const [editing, edit] = useState(false)
  const [lock, confirm] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const previous = useRef<string | undefined>(undefined)
  const act = (type: string, extra = {}) => update({ type, id: r.id, revision: r.revision, ...extra })
  const open = r.recipient ? 'reveal' : r.postcard ? 'inbox' : undefined
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLButtonElement>('[data-hide], [data-assignment] button')?.focus()
    else if (previous.current && document.hasFocus())
      panel.current?.querySelector<HTMLButtonElement>(`[data-open=${previous.current}]`)?.focus()
    previous.current = open
  }, [open])
  if (r.state !== 'Approved') return null
  if (r.status === 'Complete') return (
    <div className="mail-note">
      <RobinStamp/>
      <h3>Exchange complete</h3>
      <p>Every postcard has arrived and everyone has acknowledged theirs.</p>
    </div>
  )
  if (r.status === 'Paused' || r.status === 'Hold')
    return <p className="mail-note" role="status">Exchange on hold. Sending is disabled.</p>
  if (r.status === 'Open' || r.status === 'Full')
    return r.owner ? <>
      <p>{r.count < 4 ? 'You need at least 4 approved players.' : 'Close requests to let everyone choose a postcard style.'}</p>
      <button className="wax" disabled={r.count < 4} onClick={() => confirm(true)}>Lock postcard roster</button>
      {lock && <Confirm title="Close postcard requests?" cancelLabel="Go back" acceptLabel="Close requests"
        cancel={() => confirm(false)} accept={() => { confirm(false); act('lock') }}>
        <p>Keep {r.count} approved players. Any pending requests will be declined.</p>
      </Confirm>}
    </> : <p>Waiting for the host to lock the roster.</p>
  return (
    <div className="mail-desk" ref={panel}>
      {r.status === 'Confirming' &&
        <>
          <div className="mail-heading">
            <h3>{r.ready && !editing ? 'Ready' : 'Choose a postcard style'}</h3>
            <span>{r.readyCount} of {r.count} ready</span>
          </div>
          {r.ready && !editing ? <>
            <p>You chose {r.preference}. Your Secret Santa can see this preference after the draw.</p>
            <button onClick={() => edit(true)}>Edit preference</button>
          </> : <form
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              act('ready', { preference, avoid: f.getAll('avoid') })
              edit(false)
            }}
          >
            <p>Which scene would you like to receive? This gives your Secret Santa a hint.</p>
            <Postcard art={preference}/>
            <Dropdown label="Preferred illustration" name="preference" value={preference} onChange={prefer} options={motifs}/>
            <details>
              <summary>Private exclusions</summary>
              <p>You won’t send to or receive from anyone you select. Your choices stay private. You can leave this blank.</p>
              <div className="mail-exclusions">
              {r.peers?.filter(a => !a.hidden).map((a) => (
                <label key={a.alias}>
                  <input
                    name="avoid"
                    type="checkbox"
                    value={a.alias}
                    defaultChecked={r.avoid?.includes(a.alias)}
                  />{' '}
                  {a.alias}
                </label>
              ))}
              </div>
            </details>
            <div className="row">
              <button className="wax" type="submit">Confirm preference</button>
              {editing && <button type="button" onClick={() => {
                prefer(r.preference ?? motifs[0])
                edit(false)
              }}>Cancel changes</button>}
            </div>
          </form>}
          {r.owner && <div className="mail-draw">
            <p>{r.readyCount === r.count ? 'Everyone is ready. Drawing makes these choices final.' :
              'Everyone needs to confirm before the draw.'}</p>
            <button disabled={editing || !r.ready || r.readyCount !== r.count} onClick={() => act('draw')}>
              Draw postcard names
            </button>
          </div>}
        </>}
      {r.status === 'Sending' && r.version && (
        <>
          <p className="rail-sign">Draw {r.version}</p>
          {r.sent ? (
            <div className="mail-note" role="status">{!r.postcard && <RobinStamp/>}<h3>Postcard sent</h3><p>Your postcard is in their inbox.</p></div>
          ) : r.recipient ? (
            <Compose r={r} hide={hide}
              send={(art, greeting) => act('send', { art, greeting, version: r.version })}/>
          ) : (
            <>
              {r.version > 1 && <p>The draw changed. Open your current assignment before sending.</p>}
              <button data-open="reveal" onClick={() => act('reveal')}>Open assignment</button>
            </>
          )}
          <div className="mail-incoming">
          {r.received ? (
            <strong role="status">Postcard received</strong>
          ) : r.postcard ? (
            <>
              <div className="mail-heading">
                <h3>From your Santa</h3>
                <button data-hide onClick={hide}>Hide postcard</button>
              </div>
              <Postcard {...r.postcard} />
              <p>Once you acknowledge this postcard, the illustration closes.</p>
              <button className="wax" onClick={() => act('receive', { version: r.version })}>Acknowledge postcard</button>
            </>
          ) : r.arrived ? (
            <button className="wax" data-open="inbox" onClick={() => act('inbox')}>Read postcard</button>
          ) : (
            <p>Waiting for your postcard</p>
          )}
          </div>
        </>
      )}
      <details>
        <summary>Leave exchange</summary>
        <p>Leaving ends your access and may pause the exchange.</p>
        <Button variant="wax" onClick={() => act('leave')}>
          Confirm departure
        </Button>
      </details>
    </div>
  )
}
type PromptAction = Extract<LocalPromptIntent, { type: 'promptConsent' | 'prompt' | 'hidePrompt' | 'reportPrompt' }>
type PromptNotice = 'stale' | 'cooldown' | 'limit' | 'denied' | 'offline'
type Report = { contentId: string; sent?: boolean }

function ReportAnswer({ report, close, submit }: {
  report: Report
  close: () => void
  submit: (action: PromptAction) => void
}) {
  const [category, choose] = useState<PromptReportCategory>()
  const [invalid, warn] = useState(false)
  const first = useRef<HTMLInputElement>(null)
  return <RailDialog sensitive title={report.sent ? 'Private report received' : 'Report this answer'} cancel={close}>
    {report.sent ? <>
      <p role="status">Only independent stewards can review your report. Your identity stays private.</p>
      <button onClick={close}>Done</button>
    </> : <form onSubmit={e => {
      e.preventDefault()
      if (!category) {
        warn(true)
        first.current?.focus()
        return
      }
      submit({ type: 'reportPrompt', contentId: report.contentId, category })
    }}>
      <p>Only independent stewards see reports. They won’t see your identity.</p>
      <fieldset>
        <legend>Choose a category</legend>
        {(['Harassment', 'Privacy', 'Other'] as const).map((value, i) =>
          <label key={value}>
            <input type="radio" name="category" ref={i === 0 ? first : undefined}
              checked={category === value} onChange={() => { choose(value); warn(false) }}/> {value}
          </label>)}
        {invalid && <p role="alert">Choose a category before sending.</p>}
      </fieldset>
      <div className="row">
        <button type="button" onClick={close}>Cancel</button>
        <button className="wax">Send private report</button>
      </div>
    </form>}
  </RailDialog>
}

function Prompts({ r, notice, reported, hidden, onIntent }: {
  r: Card
  notice?: PromptNotice
  reported: string[]
  hidden: boolean
  onIntent: (intent: LocalPromptIntent) => void
}) {
  if (!r.alias || r.state !== 'Approved') return null
  if (r.status === 'Paused' || r.status === 'Hold')
    return <p role="status">Board paused</p>
  if (!['Open', 'Full', 'Confirming'].includes(r.status)) return null
  if (hidden) return <button onClick={() => onIntent({ type: 'refresh' })}>Show prompts</button>
  const prompts: PromptBoardEntry[] = (r.prompts ?? []).map(item => {
    const canReport = !reported.includes(item.contentId)
    if ('hidden' in item) return { kind: 'hidden', contentId: item.contentId, canReport }
    const other = item.alias !== r.alias
    return { kind: 'visible', contentId: item.contentId, choice: item.choice, promptId: item.promptId,
      alias: item.alias, canHide: other, canReport: other && canReport }
  })
  const accepted = r.prompts !== undefined
  const postsUsed = notice === 'limit' ? 3 : prompts.filter(p => p.alias === r.alias).length
  const stale = notice === 'stale' || notice === 'denied' || notice === 'offline'
  let board: PromptBoardState
  if (stale) {
    board = { kind: 'stale-revision', headline: 'Refresh the room', canRefresh: true, prompts: [],
      explanation: notice === 'denied' ? 'This action is unavailable for this seat or answer.' :
        notice === 'offline' ? 'Could not confirm the update. Check the room before trying again.' :
        'The room changed or the report was already received.' }
  } else if (notice === 'cooldown') {
    board = { kind: 'cooldown', headline: 'Please wait before posting again', retryAfterSeconds: 60,
      explanation: 'Refresh the room after the cooldown.', prompts }
  } else if (postsUsed >= 3) {
    board = { kind: 'limit-reached', headline: 'Room limit reached', explanation: 'You’ve used all three posts.',
      postsUsed, maxPosts: 3, prompts }
  } else if (!accepted) {
    board = { kind: 'missing-board', headline: 'Prompt board unavailable',
      explanation: 'Opt in separately to see or post preset answers.' }
  } else if (r.peers?.some(p => p.hidden)) {
    board = { kind: 'blocked', headline: 'Personal block active', explanation: 'Your answers are hidden from each other.',
      hideBeforeBlockNote: 'You can still report an answer you hid before blocking.', prompts }
  } else if (!prompts.length) {
    board = { kind: 'empty', headline: 'No preset answers yet', explanation: 'Choose Books or Cocoa to go first.', prompts: [] }
  } else {
    board = { kind: 'active', headline: 'Preset prompt board', explanation: 'You can report an answer even after hiding it.', prompts }
  }
  return <PromptBoard className="prompt-board" viewerAlias={r.alias} revision={r.revision} canRefresh={false}
    consent={{ policyVersion: 1, accepted, canToggleConsent: !stale }}
    composer={{ promptId: 'BooksOrCocoa', selectedChoice: '', postsUsed, maxPosts: 3,
      canPostPrompt: accepted && !notice && postsUsed < 3 }}
    board={board} onIntent={onIntent}/>
}

const sealed = ({ recipient, style, postcard, ...other }: Card) => other
function restricted(r: Card) {
  const { prompts, ...rest } = sealed(r)
  return r.cases ? { ...rest, cases: null } : rest
}

export function Directory({ token, profile }: { token: string; profile: string }) {
  const generation = useRef(0)
  const reveal = useRef(false)
  const reviewRoom = useRef('')
  const heading = useRef<HTMLHeadingElement>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [appealed, setAppealed] = useState(false)
  const [filter, setFilter] = useState('All')
  const [detail, select] = useState(location.hash.slice(1))
  const [notice, setNotice] = useState<PromptNotice>()
  const [report, setReport] = useState<Report>()
  const [reported, setReported] = useState<string[]>([])
  const [hiddenBoard, hideBoard] = useState(false)
  function clearPrompts() {
    setNotice(undefined)
    setReport(undefined)
    setReported([])
    hideBoard(true)
  }
  function hide() {
    reveal.current = false
    setCards(current => current.map(sealed))
  }
  function conceal() {
    // A reply already in flight must never repopulate a concealed view.
    generation.current++
    reveal.current = false
    reviewRoom.current = ''
    flushSync(() => {
      clearPrompts()
      setBusy(false)
      setCards(current => current.map(restricted))
      setAppealed(false)
    })
  }
  useEffect(() => {
    const changed = () => {
      clearPrompts()
      select(location.hash.slice(1))
      void update(undefined, reviewRoom.current === location.hash.slice(1))
      heading.current?.focus()
      window.scrollTo(0, 0)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) conceal()
    }
    const hidden = () => { if (document.hidden) conceal() }
    window.addEventListener('keydown', escape)
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('blur', conceal)
    window.addEventListener('pagehide', conceal)
    window.addEventListener('hashchange', changed)
    void update(undefined, false)
    return () => {
      generation.current++
      window.removeEventListener('keydown', escape)
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('blur', conceal)
      window.removeEventListener('pagehide', conceal)
      window.removeEventListener('hashchange', changed)
    }
  }, [])
  function promptIntent(r: Card, intent: LocalPromptIntent) {
    switch (intent.type) {
      case 'refresh': return void update()
      case 'openReportPrompt': return setReport({ contentId: intent.contentId })
      case 'closeReportPrompt': return setReport(undefined)
      case 'reviewDecision': return
      default: return void update({ ...intent, id: r.id, revision: r.revision }, true, intent)
    }
  }
  async function update(body?: object, deliberate = true, prompt?: PromptAction) {
    const request = ++generation.current
    const room = location.hash.slice(1)
    const current = () => request === generation.current && room === location.hash.slice(1) && !document.hidden
    if (!prompt) setCards(cards => cards.map(restricted))
    setNotice(undefined)
    setAppealed(false)
    reviewRoom.current = deliberate ? room : ''
    reveal.current = !!body && 'type' in body && (body.type === 'reveal' || body.type === 'inbox')
    setBusy(true)
    setError('')
    try {
      const send = (command?: object) => fetch('/v1/postcards', {
        method: command ? 'POST' : 'GET',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        headers: {
          authorization: 'Bearer ' + token,
          'x-sledge-local': '1',
          'content-type': 'application/json',
        },
        body: JSON.stringify(command),
      })
      let res = await send(body)
      let result = await res.json()
      if (!current()) return
      // A paused write may mean missing coverage, a draw or the lifetime posting cap.
      const paused = prompt && res.status === 409 && result.error?.code === 'PAUSED'
      if (paused) {
        res = await send()
        result = await res.json()
        if (!current()) return
      }
      if (!res.ok) {
        const problem = result
        if (prompt) {
          setReport(undefined)
          setNotice(res.status === 429 ? 'cooldown' : res.status === 403 ? 'denied' :
            problem.error?.code === 'STALE' ? 'stale' : 'offline')
          return
        }
        setError(
          problem.error?.code === 'INFEASIBLE'
            ? 'The draw cannot protect everyone. Review preferences or exclusions before trying again.'
            : 'Room changed or unavailable. Refresh to check your options.',
        )
        setCards([])
        return
      }
      const data: Card[] = result
      // Keep only this room’s prompts. Case evidence requires explicit review.
      setCards(data.map(r => {
        if (r.id !== room) return restricted(r)
        if (r.cases && reviewRoom.current !== room) return restricted(r)
        return reveal.current ? r : sealed(r)
      }))
      hideBoard(false)
      if (paused) {
        setReport(undefined)
        if (prompt?.type === 'prompt' && data.find(r => r.id === room)?.prompts) setNotice('limit')
      } else if (prompt?.type === 'reportPrompt') {
        setReported(ids => [...ids, prompt.contentId])
        setReport(open => open && { ...open, sent: true })
      } else if (prompt?.type === 'promptConsent' && !prompt.accepted) setReported([])
      if (body && 'type' in body && body.type === 'appeal') setAppealed(true)
    } catch {
      if (!current()) return
      if (prompt) {
        setReport(undefined)
        setNotice('offline')
        return
      }
      setCards([])
      setError('Could not reach the exchange. Please retry.')
    } finally {
      if (request === generation.current) setBusy(false)
    }
  }
  const inbox = detail === 'inbox'
  const reviewing = !players[+profile] || cards.some(r => r.cases !== undefined)
  const home = '/play/' + profile
  const visible = cards.filter((r) =>
    inbox ? r.arrived || r.received : detail ? r.id === detail : filter === 'All' || filter === r.theme,
  )
  return (
    <StationShell
      current="discover"
      busy={busy}
      routes={players[+profile] ? { home, discover: home + '?discover', create: profile === '0' ? home + '#create' : undefined,
        letters: home + '#letters', profile: home + '#profile' } : { discover: home + '?discover' }}
      account={
          <Dropdown label="Playing as" value={profile} options={Object.entries(names)} disabled={busy}
            onChange={player => {
              conceal()
              location.assign('/play/' + player + '?discover' + location.hash)
            }}/>
      }
    >
      <div className={`exchange-layout directory${reviewing ? ' steward-desk' : ''}`}>
      <div className="paper">
        <fieldset disabled={busy}>
          <div className="mail-tools">
            {detail && <a href={'/play/' + profile + '?discover'}>All rooms</a>}
            {!inbox && !reviewing && <a href="#inbox">Postcard inbox</a>}
            <button onClick={() => update(undefined, reviewRoom.current === detail)}>Refresh</button>
          </div>
          <h1 tabIndex={-1} ref={heading} className={detail && !inbox ? 'mail-title' : undefined}>
            {inbox ? 'Postcard inbox' : reviewing ? 'Steward desk' : detail ? 'Room details' : 'Discover'}
          </h1>
          {!detail && (
            <Dropdown label="Interest" value={filter} onChange={setFilter} options={['All', ...Object.keys(titles)]}/>
          )}
          {error && <p role="alert">{error}</p>}
          {busy ? (
            <p role="status">Updating…</p>
          ) : !error && !visible.length ? (
            <div className="mail-empty">
              <p>{inbox ? 'No postcards yet.' : detail ? 'Room unavailable' : 'No rooms found'}</p>
              {!detail && <MountainPost/>}
            </div>
          ) : null}
          {visible.map((r) => (
            <section className={`ticket${inbox ? ' mail-envelope' : ''}`} key={r.id}>
              {inbox ? <RobinStamp/> : !reviewing && (!detail || r.status === 'Open' || r.status === 'Full') && <Poster theme={r.theme.toLowerCase()} />}
              <p className="kicker">
                {r.theme} · {r.status} · {r.count}/12
              </p>
              {detail && !inbox ? (
                <h2>{titles[r.theme]}</h2>
              ) : (
                <Button
                  onClick={() => {
                    reviewRoom.current = r.id
                    location.hash = r.id
                  }}
                >
                  {titles[r.theme]}
                </Button>
              )}
              {inbox && <p>{r.received ? 'Received' : r.status === 'Sending' ? 'Ready to read' : 'On hold'}</p>}
              {!inbox && !reviewing && <p>₹0 · In-app postcards only</p>}
              {!inbox && !reviewing && ['Open','Full'].includes(r.status) && <p>
                Request by {new Date(r.deadline).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata',
                  dateStyle: 'medium', timeStyle: 'short' })} IST
              </p>}
              {detail && !inbox && (
                <>
                  <Play key={r.revision} r={r} update={update} hide={hide} />
                  <Prompts r={r} notice={notice} reported={reported} hidden={hiddenBoard}
                    onIntent={intent => promptIntent(r, intent)}/>
                  {report && <ReportAnswer report={report} close={() => setReport(undefined)}
                    submit={action => promptIntent(r, action)}/>}
                  <Safety r={r} update={update} conceal={conceal} appealed={appealed}/>
                  {r.alias && <p>Your room alias · {r.alias}</p>}
                  {r.state && <strong role="status">{r.state}</strong>}
                  {r.status === 'Paused' && !reviewing && r.state !== 'Approved' &&
                    <p className="mail-note">Admissions paused. Rooms need two independent stewards. Refresh to check again.</p>}
                  {r.status === 'Full' && !reviewing && <p>All seats are taken.</p>}
                  {!r.eligible && !r.state && !reviewing && <p>This room isn’t available to this account.</p>}
                  {r.eligible && r.status === 'Open' && (!r.state || r.state === 'Withdrawn') && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        void update({ type: 'request', id: r.id, revision: r.revision, consent: true })
                      }}
                    >
                      <p>Your room alias is assigned when you request a seat.</p>
                      <p>Two independent stewards cover the pilot. The host reviews your request.</p>
                      <label>
                        <input type="checkbox" required /> I agree to a ₹0 postcard exchange using an alias,
                        with no contact sharing.
                      </label>
                      <Button type="submit">Request seat</Button>
                    </form>
                  )}
                  {r.state === 'Pending' && (
                    <Button onClick={() => update({ type: 'cancel', id: r.id, revision: r.revision })}>
                      Cancel request
                    </Button>
                  )}
                  {!!r.requests?.length && <h3>Seat requests</h3>}
                  {r.requests?.map((alias) => (
                    <div className="row" key={alias}>
                      <Button
                        disabled={r.count >= 12 || r.status !== 'Open'}
                        onClick={() => update({ type: 'approve', id: r.id, revision: r.revision, alias })}
                      >
                        Approve {alias}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={!['Open', 'Full'].includes(r.status)}
                        onClick={() => update({ type: 'decline', id: r.id, revision: r.revision, alias })}
                      >
                        Decline {alias}
                      </Button>
                    </div>
                  ))}
                </>
              )}
              {r.owner && ['Open', 'Full'].includes(r.status) && (
                <Button
                  variant="secondary"
                  onClick={() => update({ type: 'unlist', id: r.id, revision: r.revision })}
                >
                  Unlist room
                </Button>
              )}
            </section>
          ))}
        </fieldset>
      </div>
        {reviewing ? <aside className="side">
          <StewardLantern/>
          <h2>Independent review</h2>
          <p>Keep the case private. Hosts decide who can join. Only stewards can review reports.</p>
          <p>A different steward must hear an appeal. Restoring a room keeps every personal block in place.</p>
          <p>Local pilot · Test accounts only.</p>
        </aside> : <aside className="side">
          <PostOffice/>
          <h2>Postcard club</h2>
          <p>Send one illustrated greeting inside Sledge. No spending, addresses or contact sharing.</p>
          <p>Local pilot · Test accounts only. The host reviews requests. Rooms need 4–12 players.</p>
          {!detail && profile === '0' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const theme = new FormData(e.currentTarget).get('theme')
                setFilter('All')
                void update({ type: 'list', theme })
              }}
            >
              <Dropdown label="Room theme" name="theme" options={Object.entries(titles)} disabled={busy}/>
              <p>Requests close in two days. After locking, finish within seven days of that deadline.</p>
              <Button disabled={busy} type="submit">
                List a postcard room
              </Button>
            </form>
          )}
        </aside>}
      </div>
    </StationShell>
  )
}
