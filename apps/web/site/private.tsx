import { useEffect, useState, type FormEvent, type ComponentType, type ReactNode } from 'react'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import type { createEntryController, EntryView } from '../entry.ts'
import type { createController, View } from '../controller.ts'
import type { ThemePreviewCard } from '../../../packages/ui/src/contracts/themes.ts'
export function privateScreens({
  desk,
  room,
  read,
  isHost,
  Invitations,
  follow,
  clearInvite,
}: {
  desk: ReturnType<typeof createEntryController>
  room: ReturnType<typeof createController>
  read: () => View
  isHost: () => boolean
  Invitations: ComponentType
  follow: () => void
  clearInvite: () => void
}) {
  const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
  function form(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    return new FormData(e.currentTarget)
  }
  function Letters({ entry, select }: { entry: EntryView; select: (id: string) => void }) {
    const letters = entry.rooms?.filter((r) => r.role !== 'non-playing-host' && r.activeVersion !== null)
    return (
      <>
        <h1>Letters</h1>
        <p>Open a room to reveal your recipient privately. Shopping stays paused during a repair.</p>
        {letters?.length === 0 && !entry.nextCursor && <p>No private letters yet.</p>}
        {letters?.map((r) => (
          <Button key={r.id} onClick={() => select(r.id)}>
            {r.title} · {r.phase}
          </Button>
        ))}
        {entry.nextCursor && <Button onClick={() => desk.resume(true)}>More rooms</Button>}
      </>
    )
  }

  function Profile({ identity, children }: { identity: string, children?: ReactNode }) {
    const [confirm, setConfirm] = useState<ReturnType<typeof room.prepareDeletion>>()
    const cancel = () => {
      setConfirm(undefined)
      room.suspend()
    }
    useEffect(() => {
      if (!confirm) return
      function clear() {
        if (!read().busy) cancel()
      }
      window.addEventListener('blur', clear)
      return () => window.removeEventListener('blur', clear)
    }, [confirm])
    return (
      <>
        <h1>Profile</h1>
        <p>{identity}</p>
        {!confirm && children}
        <h2>Privacy and account</h2>
        <p>
          Wishes and exclusions are set separately in each room. Hide your letter before sharing your screen.
        </p>
        <p>
          Deletion disables access immediately and queues cleanup. It can pause other players’ purchases. Sign
          in again first if your session is older than five minutes.
        </p>
        {!confirm ? (
          <Button
            variant="wax"
            onClick={() => {
              const submit = room.prepareDeletion()
              void room.resume()
              setConfirm(() => submit)
            }}
          >
            Delete account
          </Button>
        ) : (
          <form
            onSubmit={async (e) => {
              const data = form(e)
              await confirm({ confirm: data.has('consent'), untrackedPurchase: data.has('ordered') })
              setConfirm(undefined)
            }}
          >
            <label>
              <input type="checkbox" name="ordered" /> I have an unrecorded order
            </label>
            <label>
              <input type="checkbox" name="consent" required /> Disable my account and remove my data
            </label>
            <div className="row">
              <Button variant="wax" type="submit">
                Confirm deletion
              </Button>
              <Button type="button" variant="secondary" onClick={cancel}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </>
    )
  }

  function Withdrawal() {
    return (
      <p role="status">
        {read().withdrawn === 'pending'
          ? 'The remaining draw is being repaired. Stop shopping.'
          : read().withdrawn === 'hold'
            ? 'Shopping is paused for the group.'
            : 'Your room access has ended.'}
      </p>
    )
  }

  function Create({ template }: { template?: ThemePreviewCard }) {
    return (
      <form
        onSubmit={async (e) => {
          const data = form(e)
          const date = (name: string) => new Date(data.get(name) + 'T18:00:00+05:30').toISOString()
          await desk.create({
            title: String(data.get('title')),
            budgetINR: Number(data.get('budget')),
            plays: !data.has('organise'),
            settlement: 'server-only',
            giftMode:
              data.get('mode') === 'handmade'
                ? 'handmade'
                : data.get('mode') === 'digital'
                  ? 'digital'
                  : data.get('mode') === 'either'
                    ? 'either'
                    : 'bought',
            joinBy: date('join'),
            sendBy: date('send'),
            openAt: date('open'),
          })
          follow()
        }}
      >
        <p className="kicker">Secret gift exchange · 4–12 players</p>
        <h1>Start a gift exchange</h1>
        <p>Gather at least four players, collect their wishes and draw names in private.</p>
        <label>
          Room name
          <input name="title" required maxLength={60} defaultValue={template?.title ?? 'Winter gift club'} />
        </label>
        <label>
          Gift budget including shipping (₹)
          <input type="number" name="budget" min="0" max="100000" required defaultValue={template?.sampleTerms.budgetInr ?? 700} />
        </label>
        <label>
          Gift type
          <select name="mode" defaultValue={template?.sampleTerms.giftMode}>
            <option value="bought">Purchased</option>
            <option value="handmade">Handmade</option>
            <option value="digital">Digital</option>
            <option value="either">Flexible</option>
          </select>
        </label>
        <label>
          <input type="checkbox" name="organise" /> Organise without taking part in the draw
        </label>
        <fieldset>
          <legend>Schedule · 6 pm IST</legend>
          <div className="row">
            {['join', 'send', 'open'].map((name, i) => (
              <label key={name}>
                {['Join by', 'Send by', 'Open gifts'][i]}
                <input
                  type="date"
                  name={name}
                  required
                  min={day(1)}
                  max={day(29)}
                  defaultValue={day([2, 7, 10][i])}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit">Create room</Button>
      </form>
    )
  }

  function Wishes({ done }: { done: () => void }) {
    const r = read().room!
    const host = isHost(),
      id = r.id
    if (r.role !== 'participant') return null
    return (
      <form
        onSubmit={async (e) => {
          const data = form(e)
          const wish = data
            .getAll('wish')
            .map((x) => String(x).trim())
            .filter(Boolean)
          await room.act({
            type: 'saveCard',
            revision: r.revision,
            draft: { wish, avoidSeatIds: data.getAll('avoid').map(String) },
          })
          const saved = read()
          if (saved.room && !saved.error && saved.room.revision > r.revision)
            await room.act({ type: 'ready', revision: saved.room.revision, consent: true })
          if (read().room?.self.ready) done()
          if (host && read().room?.self.ready) await room.enter(id, 'host')
        }}
      >
        <h2>Your wish list</h2>
        <label>
          Gift wish
          <input
            name="wish"
            maxLength={100}
            defaultValue={r.ownDraft?.wish[0]}
            placeholder="Something you’d like to receive"
          />
        </label>
        <label>
          Second idea
          <input name="wish" maxLength={100} defaultValue={r.ownDraft?.wish[1]} />
        </label>
        <label>
          Third idea
          <input name="wish" maxLength={100} defaultValue={r.ownDraft?.wish[2]} />
        </label>
        <details>
          <summary>Private exclusions</summary>
          <p>Don’t pair me in either direction with</p>
          {r.roster?.map((p) => (
            <label key={p.seat}>
              <input
                type="checkbox"
                name="avoid"
                value={p.seat}
                defaultChecked={r.ownDraft?.avoidSeatIds.includes(p.seat)}
              />{' '}
              {p.display}
            </label>
          ))}
        </details>
        <p>Confirm that you’re ready to take part on these terms.</p>
        <Button type="submit">Save and confirm</Button>
      </form>
    )
  }

  function Exchange() {
    const r = read().room!
    const host = isHost(),
      id = r.id
    const l = read().letter
    const revision = r.revision
    const incoming = r.role === 'participant' && r.incoming
    return (
      <>
        {r.self.notice?.type === 'CHECK_AGAIN' && (
          <p role="status">Your assignment changed. Check your new letter before buying.</p>
        )}
        {!l ? (
          <Button onClick={() => room.act({ type: 'open', revision })}>Open my letter</Button>
        ) : (
          <section className="ticket">
            <p className="kicker">Your private recipient</p>
            <h2>{l.recipient.display}</h2>
            {l.recipient.wish.map((w) => (
              <p key={w}>{w}</p>
            ))}
            <p role="status">{l.progress === 'sent' ? 'Gift sent' : 'Gift status · ' + l.progress}</p>
            {r.mode !== 'server-only' && <p role="status">Receipt · {l.verification}</p>}
            {l.can.includes('check') && (
              <Button
                onClick={() =>
                  room.act({ type: 'check', revision, version: l.version, assignmentId: l.assignmentId })
                }
              >
                Check receipt
              </Button>
            )}
            {read().canOrder ? (
              <p role="status">Reserved. You can order this gift now.</p>
            ) : (
              !['bought', 'sent'].includes(l.progress) && (
                <p>Wait for a confirmed reservation before ordering.</p>
              )
            )}
            <div className="row">
              {(['ack', 'reserve', 'bought', 'sent'] as const).map(
                (type, i) =>
                  l.can.includes(type) && (
                    <Button
                      key={type}
                      onClick={() =>
                        room.act({ type, revision, version: l.version, assignmentId: l.assignmentId })
                      }
                    >
                      {['Confirm recipient', 'Reserve gift', 'Mark bought', 'Mark sent'][i]}
                    </Button>
                  ),
              )}
              <Button variant="secondary" onClick={room.hide}>
                Hide letter
              </Button>
            </div>
          </section>
        )}
        {incoming ? (
          <Button onClick={() => room.act({ type: 'received', revision, ...incoming })}>
            Confirm delivery
          </Button>
        ) : (
          host && (
            <Button variant="secondary" onClick={() => room.act({ type: 'checkIncoming', revision })}>
              Check delivery
            </Button>
          )
        )}
      </>
    )
  }

  function Room() {
    const [leaving, setLeaving] = useState(false)
    const [editing, setEditing] = useState(false)
    const r = read().room!
    const host = isHost(),
      id = r.id
    const { active, ready } = r.summary
    const confirm = r.phase === 'confirming'
    const revision = r.revision
    return (
      <>
        <p className="kicker">{r.activeVersion ? 'Draw ' + r.activeVersion : 'Private exchange'}</p>
        <h1>{r.title}</h1>
        <p>
          ₹{r.budgetINR} including shipping · {r.giftMode} ·{' '}
          {r.role === 'non-playing-host' ? 'Organiser' : host ? 'Host and player' : 'Player'}
        </p>
        <details>
          <summary>Schedule and draw details</summary>
          <p>
            Join by {new Date(r.joinBy).toLocaleString()}. Send by {new Date(r.sendBy).toLocaleString()}. Open
            gifts {new Date(r.openAt).toLocaleString()}.
          </p>
          <p>Room terms are fixed. Everyone confirms after the guest list locks.</p>
        </details>
        <p>
          {r.mode === 'server-only'
            ? 'Server-only draw · no blockchain receipt'
            : 'Devnet draw · check your letter before ordering'}
        </p>
        {read().verification && <p role="status">Receipt status · {read().verification}</p>}
        {r.self.notice?.type === 'UNCHANGED' && (
          <p role="status">Your recipient stayed the same after the repair.</p>
        )}
        <div className="row">
          <strong>{active} players</strong>
          {confirm && <strong>{ready} ready</strong>}
          <Button variant="secondary" onClick={room.refresh}>
            Refresh
          </Button>
        </div>
        {r.role !== 'participant' && r.readiness && (
          <ul>
            {r.readiness.map((p) => (
              <li key={p.seat}>
                {p.display}
                {p.ready ? ' · Ready' : ''}
              </li>
            ))}
          </ul>
        )}
        {r.phase === 'open' &&
          (host ? (
            <>
              <Invitations />
              <p>
                Lock the list once everyone has joined. Unused invitations will expire. Everyone then has two
                hours to confirm.
              </p>
              <Button
                variant="wax"
                disabled={active < 4}
                onClick={async () => {
                  clearInvite()
                  await room.act({ type: 'freeze', revision })
                  if (r.role !== 'non-playing-host' && read().room?.phase === 'confirming')
                    await room.enter(id, 'player')
                }}
              >
                Lock guest list
              </Button>
            </>
          ) : (
            <>
              <h2>Waiting for the host</h2>
              <p>The host can lock the list once everyone has joined.</p>
            </>
          ))}
        {confirm &&
          (r.role === 'non-playing-host' ||
          (r.self.ready && !editing && !(host && r.role === 'participant')) ? (
            <>
              <h2>{r.role === 'non-playing-host' ? 'Organiser' : 'You’re ready'}</h2>
              <p>Everyone must confirm their wish list before the host can draw.</p>
              {r.role !== 'non-playing-host' && (
                <Button
                  variant="secondary"
                  onClick={() => (host ? room.enter(id, 'player') : setEditing(true))}
                >
                  Edit wishes
                </Button>
              )}
              {host && (
                <Button
                  disabled={active !== ready}
                  onClick={async () => {
                    await room.act({ type: 'draw', revision })
                    if (r.role !== 'non-playing-host' && read().room?.activeVersion)
                      await room.enter(id, 'player')
                  }}
                >
                  Draw names
                </Button>
              )}
            </>
          ) : r.role === 'participant' ? (
            <Wishes done={() => setEditing(false)} />
          ) : (
            <Button onClick={() => room.enter(id, 'player')}>Write my wish list</Button>
          ))}
        {r.phase === 'active' &&
          (r.role === 'non-playing-host' ? (
            <p>Draw complete. Only players can open letters.</p>
          ) : (
            <Exchange />
          ))}
        {r.phase === 'hold' && <h2>Shopping paused. A safe repair isn’t available.</h2>}
        {['repairing', 'pending'].includes(r.phase) && <h2>Updating the draw. Please wait before buying.</h2>}
        {r.phase === 'closed' && <h2>Exchange complete</h2>}
        {!['closed', 'expired'].includes(r.phase) && r.can.some((x) => x === 'leave') && (
          <>
            {!leaving ? (
              <Button variant="ghost" onClick={() => setLeaving(true)}>
                Leave room
              </Button>
            ) : (
              <form
                onSubmit={(e) => {
                  const data = form(e)
                  void room.act({
                    type: 'leave',
                    revision,
                    confirm: true,
                    untrackedPurchase: data.has('ordered'),
                  })
                }}
              >
                <p>
                  {host && (r.phase === 'open' || r.phase === 'confirming')
                    ? 'Leaving as host closes this room for everyone and cancels invitations.'
                    : 'Leaving ends your access and may pause everyone’s purchases.'}
                </p>
                <label>
                  <input name="ordered" type="checkbox" /> I already placed an unrecorded order
                </label>
                <div className="row">
                  <Button variant="wax" type="submit">
                    Confirm withdrawal
                  </Button>
                  <Button variant="secondary" onClick={() => setLeaving(false)}>
                    Stay
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
        {r.can.some((x) => x === 'report') && (
          <details>
            <summary>Report an issue</summary>
            <form
              onSubmit={(e) => {
                const data = form(e)
                const reason = data.get('reason')
                void room.act({
                  type: 'report',
                  revision,
                  target:
                    data.get('target') === 'letter'
                      ? 'letter'
                      : data.get('target') === 'incoming'
                        ? 'incoming'
                        : 'room',
                  reason:
                    reason === 'privacy-concern' ||
                    reason === 'receipt-mismatch' ||
                    reason === 'unwanted-invite'
                      ? reason
                      : reason === 'harassment-or-abuse'
                        ? reason
                        : 'other',
                })
              }}
            >
              <label>
                Report about
                <select name="target">
                  <option value="room">Room</option>
                  {read().letter && <option value="letter">My letter</option>}
                  {r.role === 'participant' && r.incoming && (
                    <option value="incoming">Incoming delivery</option>
                  )}
                </select>
              </label>
              <label>
                Reason
                <select name="reason">
                  <option value="privacy-concern">Privacy concern</option>
                  <option value="harassment-or-abuse">Harassment or abuse</option>
                  <option value="receipt-mismatch">Receipt mismatch</option>
                  <option value="unwanted-invite">Unwanted invitation</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <Button type="submit">Send report</Button>
            </form>
          </details>
        )}

        {r.phase === 'expired' && <h2>Room expired</h2>}
      </>
    )
  }

  return { Create, Room, Letters, Profile, Withdrawal }
}
