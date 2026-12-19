import { useEffect, useState, useRef } from 'react'
import { StationShell } from '../site/Station.tsx'
import { Poster } from '../site/Discover.tsx'
import { Confirm, PostOffice } from '../site/Booking.tsx'
import { RobinStamp } from '../site/Story.tsx'
import { designs, greetings, Postcard } from './Postcard.tsx'
import { Dropdown } from '../site/Dropdown.tsx'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import { pilotNames as names } from './shared.ts'
import { names as players } from './shared.ts'

const titles = {
  Books: 'The Midnight Readers',
  Indie: 'A Very Indie Christmas',
  Handmade: 'Christmas Without Money',
}
type Card = {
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
  cases?: {
    id: string
    category: string
    alias: string
    action?: string
    appealed: boolean
    canReview: boolean
  }[]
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
function Safety({ r, update }: { r: Card; update: (body: object) => void }) {
  const [target, pick] = useState('')
  const peer = r.peers?.find((p) => p.alias === target) ?? r.peers?.[0]
  const ref = { id: r.id, revision: r.revision }
  return (
    <>
      {peer && (
        <details>
          <summary>Safety and help</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              update({
                ...ref,
                type: 'report',
                alias: peer.alias,
                category: new FormData(e.currentTarget).get('category'),
              })
            }}
          >
            <Dropdown label="Room alias to report" value={peer.alias} onChange={pick}
              options={r.peers?.map(p => p.alias) ?? []}/>
            {peer.hidden ? (
              <p>Hidden</p>
            ) : (
              <Button
                variant="secondary"
                onClick={() => update({ ...ref, type: 'block', alias: peer.alias })}
              >
                Hide and block
              </Button>
            )}
            {peer.reported ? (
              <p role="status">Report recorded</p>
            ) : (
              <>
                <Dropdown label="Category" name="category" options={['Harassment', 'Privacy', 'Other']}/>
                <Button type="submit">Report privately</Button>
              </>
            )}
          </form>
        </details>
      )}
      {r.appeals?.map((caseId) => (
        <Button key={caseId} onClick={() => update({ ...ref, type: 'appeal', caseId })}>
          Appeal decision
        </Button>
      ))}
      {r.cases?.map((c) => (
        <form
          key={c.id}
          onSubmit={(e) => {
            e.preventDefault()
            update({
              ...ref,
              type: 'review',
              caseId: c.id,
              ...Object.fromEntries(new FormData(e.currentTarget)),
            })
          }}
        >
          <strong>
            {c.alias} · {c.category} · {c.action ?? 'Open'}
          </strong>
          {c.appealed && <p>Independent appeal</p>}
          {c.canReview && (
            <>
              <Dropdown label="Decision" name="action" options={['Quarantine', 'Suspend', 'Restore']}/>
              <Dropdown label="Reason" name="reason" required
                options={[['', 'Choose a reason'], 'Safety', 'Evidence reviewed', 'Appeal upheld']}/>
              <Button type="submit">Record decision</Button>
            </>
          )}
        </form>
      ))}
    </>
  )
}
const sealed = ({ recipient, style, postcard, ...other }: Card) => other

export function Directory({ token, profile }: { token: string; profile: string }) {
  const generation = useRef(0)
  const reveal = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [detail, select] = useState(location.hash.slice(1))
  function hide() {
    reveal.current = false
    setCards(current => current.map(sealed))
  }
  useEffect(() => {
    const changed = () => {
      select(location.hash.slice(1))
      void update()
      heading.current?.focus()
      window.scrollTo(0, 0)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) hide()
    }
    window.addEventListener('keydown', escape)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('blur', hide)
    window.addEventListener('pagehide', hide)
    window.addEventListener('hashchange', changed)
    void update()
    return () => {
      generation.current++
      window.removeEventListener('keydown', escape)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('blur', hide)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('hashchange', changed)
    }
  }, [])
  async function update(body?: object) {
    const request = ++generation.current
    hide()
    reveal.current = !!body && 'type' in body && (body.type === 'reveal' || body.type === 'inbox')
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/v1/postcards', {
        method: body ? 'POST' : 'GET',
        headers: {
          authorization: 'Bearer ' + token,
          'x-sledge-local': '1',
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const problem = await res.json()
        if (request !== generation.current) return
        setError(
          problem.error?.code === 'INFEASIBLE'
            ? 'The draw cannot protect everyone. Review preferences or exclusions before trying again.'
            : 'Room changed or unavailable. Refresh to check your options.',
        )
        setCards([])
        return
      }
      const data: Card[] = await res.json()
      if (request !== generation.current) return
      setCards(reveal.current && !document.hidden ? data : data.map(sealed))
    } catch {
      if (request !== generation.current) return
      setCards([])
      setError('Could not reach the exchange. Please retry.')
    } finally {
      if (request === generation.current) setBusy(false)
    }
  }
  const inbox = detail === 'inbox'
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
              hide()
              location.assign('/play/' + player + '?discover' + location.hash)
            }}/>
      }
    >
      <div className="exchange-layout directory">
      <div className="paper">
        <fieldset disabled={busy}>
          <div className="mail-tools">
            {detail && <a href={'/play/' + profile + '?discover'}>All rooms</a>}
            {!inbox && <a href="#inbox">Postcard inbox</a>}
            <button onClick={() => update()}>Refresh</button>
          </div>
          <h1 tabIndex={-1} ref={heading} className={detail && !inbox ? 'mail-title' : undefined}>
            {inbox ? 'Postcard inbox' : detail ? 'Room details' : 'Discover'}
          </h1>
          {!detail && (
            <Dropdown label="Interest" value={filter} onChange={setFilter} options={['All', ...Object.keys(titles)]}/>
          )}
          {error && <p role="alert">{error}</p>}
          {busy ? (
            <p role="status">Updating…</p>
          ) : !error && !visible.length ? (
            <p>{inbox ? 'No postcards yet.' : detail ? 'Room unavailable' : 'No rooms found'}</p>
          ) : null}
          {visible.map((r) => (
            <section className={`ticket${inbox ? ' mail-envelope' : ''}`} key={r.id}>
              {inbox ? <RobinStamp/> : (!detail || r.status === 'Open' || r.status === 'Full') && <Poster theme={r.theme.toLowerCase()} />}
              <p className="kicker">
                {r.theme} · {r.status} · {r.count}/12
              </p>
              {detail && !inbox ? (
                <h2>{titles[r.theme]}</h2>
              ) : (
                <Button
                  onClick={() => {
                    location.hash = r.id
                  }}
                >
                  {titles[r.theme]}
                </Button>
              )}
              {inbox && <p>{r.received ? 'Received' : r.status === 'Sending' ? 'Ready to read' : 'On hold'}</p>}
              {!inbox && <p>₹0 · In-app postcards only</p>}
              {!inbox && ['Open','Full'].includes(r.status) && <p>
                Request by {new Date(r.deadline).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata',
                  dateStyle: 'medium', timeStyle: 'short' })} IST
              </p>}
              {detail && !inbox && (
                <>
                  <Play key={r.revision} r={r} update={update} hide={hide} />
                  <Safety r={r} update={update} />
                  {r.alias && <p>Your room alias · {r.alias}</p>}
                  {r.state && <strong role="status">{r.state}</strong>}
                  {r.status === 'Paused' && <p>Admissions paused. Refresh for the latest decision.</p>}
                  {r.status === 'Full' && <p>All seats are taken.</p>}
                  {!r.eligible && !r.state && <p>This room isn’t available to this account.</p>}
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
        <aside className="side">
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
        </aside>
      </div>
    </StationShell>
  )
}
