import { useEffect, useState, useRef } from 'react'
import { StationShell } from '../site/Station.tsx'
import { Poster } from '../site/Discover.tsx'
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
const motifs = ['Stars', 'Pines', 'Moon']
function Postcard({ art, greeting }: { art: string; greeting: string }) {
  return (
    <div className="ticket">
      <svg viewBox="0 0 240 108" role="img" aria-label={art}>
        <rect width="240" height="108" rx="9" fill="#14352f" />
        <circle cx="170" cy="34" r="21" fill="#f7cb66" />
        {art === 'Moon' && <circle cx="179" cy="29" r="19" fill="#14352f" />}
        {(art === 'Stars' ? [34, 72, 110, 208, 140] : [43, 113]).map((x, i) => (
          <path
            key={x}
            fill="#fff9e9"
            transform={'translate(' + x + ' ' + (18 + (i % 3) * 12) + ')'}
            d="M0 -7 L2 -2 7 0 2 2 0 7 -2 2 -7 0 -2 -2Z"
          />
        ))}
        <path d="M0 90 Q50 60 120 83 T240 78 V108 H0Z" fill="#dcece9" />
        {(art === 'Pines' ? [22, 45, 68, 95, 115, 199, 221] : [46, 79]).map((x) => (
          <path
            key={x}
            transform={'translate(' + x + ' 84)'}
            d="M0 -44 L-10 -25 -5 -25 -17 -5 -3 -5 -3 0 3 0 3 -5 17 -5 5 -25 10 -25Z"
            fill="#fff9e9"
          />
        ))}
      </svg>
      <h2>{greeting}</h2>
    </div>
  )
}
function Play({ r, update }: { r: Card; update: (body?: object) => void }) {
  const [art, setArt] = useState(r.style ?? 'Stars')
  const [greeting, setGreeting] = useState('Warm wishes')
  const act = (type: string, extra = {}) => update({ type, id: r.id, revision: r.revision, ...extra })
  if (r.state !== 'Approved') return null
  if (r.status === 'Complete') return <p>Exchange complete</p>
  if (r.status === 'Paused' || r.status === 'Hold') return <p>Exchange on hold. Sending is disabled.</p>
  if (r.status === 'Open' || r.status === 'Full')
    return r.owner ? (
      <Button disabled={r.count < 4} onClick={() => act('lock')}>
        Lock postcard roster
      </Button>
    ) : (
      <p>Waiting for the host to lock the roster.</p>
    )
  return (
    <>
      {r.status === 'Confirming' && (
        <>
          <h2>Choose a postcard style</h2>
          <p>
            {r.readyCount} of {r.count} ready
          </p>
          {r.ready && <strong>Ready</strong>}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              act('ready', { preference: f.get('preference'), avoid: f.getAll('avoid') })
            }}
          >
            <label>
              Preferred illustration
              <select name="preference" defaultValue={r.preference}>
                {motifs.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <details>
              <summary>Private exclusions</summary>
              {r.peers?.map((a) => (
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
            </details>
            <Button type="submit">Confirm preference</Button>
          </form>
          {r.owner && (
            <Button disabled={r.readyCount !== r.count} onClick={() => act('draw')}>
              Draw postcard names
            </Button>
          )}
        </>
      )}
      {r.status === 'Sending' && (
        <>
          <p>Draw {r.version}</p>
          {r.sent ? (
            <strong>Postcard sent</strong>
          ) : r.recipient ? (
            <section>
              <h2>For {r.recipient}</h2>
              <p>Preferred illustration · {r.style}</p>
              <label>
                Illustration
                <select value={art} onChange={(e) => setArt(e.target.value)}>
                  {motifs.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                Greeting
                <select value={greeting} onChange={(e) => setGreeting(e.target.value)}>
                  {['Warm wishes', 'Happy holidays', 'Sending cheer'].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <Postcard art={art} greeting={greeting} />
              <Button onClick={() => act('send', { art, greeting, version: r.version })}>
                Send postcard
              </Button>
              <Button variant="secondary" onClick={() => update()}>
                Hide assignment
              </Button>
            </section>
          ) : (
            <Button onClick={() => act('reveal')}>Open assignment</Button>
          )}
          {r.received ? (
            <strong>Postcard received</strong>
          ) : r.postcard ? (
            <section>
              <h2>From your Santa</h2>
              <Postcard {...r.postcard} />
              <Button onClick={() => act('receive', { version: r.version })}>Acknowledge postcard</Button>
            </section>
          ) : r.arrived ? (
            <Button onClick={() => act('inbox')}>Read postcard</Button>
          ) : (
            <p>Waiting for your postcard</p>
          )}
        </>
      )}
      <details>
        <summary>Leave exchange</summary>
        <p>Leaving ends your access and may pause the exchange.</p>
        <Button variant="wax" onClick={() => act('leave')}>
          Confirm departure
        </Button>
      </details>
    </>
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
            <label>
              Room alias to report
              <select value={peer.alias} onChange={(e) => pick(e.target.value)}>
                {r.peers?.map((p) => (
                  <option key={p.alias}>{p.alias}</option>
                ))}
              </select>
            </label>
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
                <label>
                  Category
                  <select name="category">
                    <option>Harassment</option>
                    <option>Privacy</option>
                    <option>Other</option>
                  </select>
                </label>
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
              <label>
                Decision
                <select name="action">
                  <option>Quarantine</option>
                  <option>Suspend</option>
                  <option>Restore</option>
                </select>
              </label>
              <label>
                Reason
                <select name="reason" required defaultValue="">
                  <option value="">Choose a reason</option>
                  <option>Safety</option>
                  <option>Evidence reviewed</option>
                  <option>Appeal upheld</option>
                </select>
              </label>
              <Button type="submit">Record decision</Button>
            </>
          )}
        </form>
      ))}
    </>
  )
}
export function Directory({ token, profile }: { token: string; profile: string }) {
  const generation = useRef(0)
  const [cards, setCards] = useState<Card[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [detail, select] = useState(location.hash.slice(1))
  useEffect(() => {
    const changed = () => {
      select(location.hash.slice(1))
      void update()
    }
    function hide() {
      generation.current++
      setCards((current) => current.map(({ recipient, style, postcard, ...other }) => other))
    }
    window.addEventListener('blur', hide)
    window.addEventListener('pagehide', hide)
    window.addEventListener('hashchange', changed)
    void update()
    return () => {
      window.removeEventListener('blur', hide)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('hashchange', changed)
    }
  }, [])
  async function update(body?: object) {
    const request = ++generation.current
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
        setError(
          problem.error?.code === 'INFEASIBLE'
            ? 'The draw cannot protect everyone. Review preferences or exclusions before trying again.'
            : 'Room changed or unavailable. Refresh to check your options.',
        )
        setCards([])
        return
      }
      const data: Card[] = await res.json()
      if (request !== generation.current || document.hidden)
        setCards(data.map(({ recipient, style, postcard, ...r }) => r))
      else setCards(data)
    } catch {
      setCards([])
      setError('Could not reach the exchange. Please retry.')
    } finally {
      setBusy(false)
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
          <label>
            Playing as{' '}
            <select
              value={profile}
              onChange={(e) => location.assign('/play/' + e.target.value + '?discover' + location.hash)}
            >
              {names.map((name, i) => (
                <option value={i} key={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
      }
    >
      <div className="exchange-layout directory">
        <div className="side">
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
              <label>
                Room theme
                <select name="theme">
                  {Object.entries(titles).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <p>Requests close in two days. After locking, finish within seven days of that deadline.</p>
              <Button disabled={busy} type="submit">
                List a postcard room
              </Button>
            </form>
          )}
        </div>
      <div className="paper">
        <fieldset disabled={busy}>
          <a href="#inbox">Postcard inbox</a>
          <h1>{inbox ? 'Postcard inbox' : detail ? 'Room details' : 'Discover'}</h1>
          {detail ? (
            <a href={'/play/' + profile + '?discover'}>All rooms</a>
          ) : (
            <label>
              Interest
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                {['All', ...Object.keys(titles)].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          <Button variant="secondary" onClick={() => update()}>
            Refresh
          </Button>
          {error && <p role="alert">{error}</p>}
          {busy ? (
            <p role="status">Updating…</p>
          ) : !error && !visible.length ? (
            <p>{inbox ? 'No postcards yet.' : detail ? 'Room unavailable' : 'No rooms found'}</p>
          ) : null}
          {visible.map((r) => (
            <section className="ticket" key={r.id}>
              {(!detail || r.status === 'Open' || r.status === 'Full') && <Poster theme={r.theme.toLowerCase()} />}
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
              {inbox && <p>{r.received ? 'Received' : 'Ready to read'}</p>}
              <p>₹0 · In-app postcards only</p>
              <p>
                Request by {new Date(r.deadline).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </p>
              {detail && !inbox && (
                <>
                  <Play r={r} update={update} />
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
      </div>
    </StationShell>
  )
}
