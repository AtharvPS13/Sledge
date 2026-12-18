import { useEffect, useState } from 'react'
import { LetterShell } from '../../../packages/ui/src/components/LetterShell.tsx'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import { pilotNames as names } from './shared.ts'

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
    window.addEventListener('hashchange', changed)
    void update()
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  async function update(body?: object) {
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
        setError('Room changed or unavailable. Refresh to check your options.')
        setCards([])
        return
      }
      setCards(await res.json())
    } catch {
      setCards([])
      setError('Could not reach the exchange. Please retry.')
    } finally {
      setBusy(false)
    }
  }
  const visible = cards.filter((r) => (detail ? r.id === detail : filter === 'All' || filter === r.theme))
  return (
    <LetterShell
      brandSubtitle="Public rooms"
      headerActions={
        <>
          <a href={'/play/' + profile}>My rooms</a>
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
        </>
      }
      aside={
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
              <p>Requests close in two days.</p>
              <Button disabled={busy} type="submit">
                List a postcard room
              </Button>
            </form>
          )}
        </div>
      }
    >
      <div className="paper">
        <fieldset disabled={busy}>
          <h1>{detail ? 'Room details' : 'Discover'}</h1>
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
            <p>{detail ? 'Room unavailable' : 'No rooms found'}</p>
          ) : null}
          {visible.map((r) => (
            <section className="ticket" key={r.id}>
              <p className="kicker">
                {r.theme} · {r.status} · {r.count}/12
              </p>
              {detail ? (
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
              <p>₹0 · In-app postcards only</p>
              <p>
                Request by {new Date(r.deadline).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </p>
              {detail && (
                <>
                  <Safety r={r} update={update} />
                  {r.alias && <p>Your room alias · {r.alias}</p>}
                  {r.state && <strong role="status">{r.state}</strong>}
                  {r.eligible && r.status === 'Open' && (!r.state || r.state === 'Withdrawn') && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        void update({ type: 'request', id: r.id, revision: r.revision, consent: true })
                      }}
                    >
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
                  {r.requests?.map((alias) => (
                    <div className="row" key={alias}>
                      <Button
                        disabled={r.count >= 12}
                        onClick={() => update({ type: 'approve', id: r.id, revision: r.revision, alias })}
                      >
                        Approve {alias}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => update({ type: 'decline', id: r.id, revision: r.revision, alias })}
                      >
                        Decline {alias}
                      </Button>
                    </div>
                  ))}
                </>
              )}
              {r.owner && (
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
    </LetterShell>
  )
}
