import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { RailDialog } from '../site/Booking.tsx'
import { Dropdown } from '../site/Dropdown.tsx'
import type { Card } from './Directory.tsx'

export type StewardCase = {
  id: string
  alias: string
  category: string
  prompt?: { promptId: 'BooksOrCocoa'; choice: 'Books' | 'Cocoa'; contentId: string }
  action?: 'Quarantine' | 'Suspend' | 'Restore'
  appealed: boolean
  canReview: boolean
}
type Props = {
  r: Card
  update: (body?: object) => void
  conceal: () => void
  appealed: boolean
}

function ParticipantHelp({ r, update, close }: Pick<Props, 'r' | 'update'> & { close: () => void }) {
  const [target, pick] = useState('')
  const [category, choose] = useState('')
  const [blocking, confirm] = useState(false)
  const peer = r.peers?.find(p => p.alias === target)
  const ref = { id: r.id, revision: r.revision, alias: target }
  const block = useRef<HTMLButtonElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (blocking) back.current?.focus()
  }, [blocking])
  return <RailDialog sensitive title={blocking ? 'Block this player?' : 'Safety and help'} cancel={close}>
    {blocking && peer ? <>
      <p>You and <bdi>{peer.alias}</bdi> won’t be paired. If you’re already paired, sending will pause for the room.</p>
      <p>This block also applies to future postcard rooms.</p>
      <div className="row">
        <button data-action="secondary" ref={back} onClick={() => {
          flushSync(() => confirm(false))
          block.current?.focus()
        }}>Go back</button>
        <button data-action="negative" className="wax" onClick={() => {
          confirm(false)
          update({ type: 'block', ...ref })
        }}>Confirm block</button>
      </div>
    </> : <>
      <p>Only independent stewards see reports. Reporting alone won’t pause the exchange.</p>
      <form onSubmit={e => {
        e.preventDefault()
        if (peer && !peer.reported && category) update({ type: 'report', ...ref, category })
      }}>
        <Dropdown label="Room alias to report" name="alias" required value={target}
          onChange={alias => { pick(alias); choose('') }}
          options={[['', 'Choose a player'], ...r.peers?.map(p => p.alias) ?? []]}/>
        {peer && (peer.hidden ? <strong role="status">Hidden</strong> :
          <button data-action="negative" ref={block} type="button" onClick={() => confirm(true)}>Hide and block</button>)}
        {peer?.reported ? <p role="status">Report recorded</p> :
          <Dropdown label="Category" name="category" value={category} onChange={choose} required disabled={!peer}
            options={[['', 'Choose a category'], 'Harassment', 'Privacy', 'Other']}/>}
        <div className="row">
          <button data-action="secondary" type="button" onClick={close}>Close</button>
          {!peer?.reported && <button data-action="primary" className="wax" type="submit">Report privately</button>}
        </div>
      </form>
    </>}
  </RailDialog>
}

function CaseQueue({ cases, r, update }: Pick<Props, 'r' | 'update'> & { cases: StewardCase[] }) {
  const [selected, select] = useState<number>()
  const back = useRef<HTMLButtonElement>(null)
  const queue = useRef<HTMLDivElement>(null)
  const index = cases.length === 1 ? 0 : selected
  if (index === undefined) return <div className="case-list" ref={queue}>
    {cases.map((c, i) => <div key={c.id} className="mail-heading">
      <span>{c.category} · {c.appealed ? 'Independent appeal' : c.action ?? 'Open'}</span>
      <button data-action="secondary" onClick={() => {
        flushSync(() => select(i))
        back.current?.focus()
      }}>View case {i + 1}</button>
    </div>)}
  </div>
  const c = cases[index]
  return <>
    {cases.length > 1 && <button data-action="secondary" ref={back} onClick={() => {
      flushSync(() => select(undefined))
      queue.current?.querySelectorAll('button')[index]?.focus()
    }}>Back to reports</button>}
    <form className="case-file" aria-label={`Case ${index + 1}`} key={c.id} onSubmit={e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      const action = data.get('action'), reason = data.get('reason')
      if (action && reason && c.canReview)
        update({ type: 'review', id: r.id, revision: r.revision, caseId: c.id, action, reason })
    }}>
      <div className="mail-heading">
        <span>Case {index + 1} · {c.category}</span>
        <strong>{c.appealed ? 'Independent appeal' : c.action ? 'Reviewed' : 'Open'}</strong>
      </div>
      <p>Reported alias: <bdi>{c.alias}</bdi></p>
      {c.prompt && <div className="prompt-evidence" data-testid={`case-prompt-evidence-${c.id}`}>
        <p>Preset prompt evidence: <span translate="no">{c.prompt.promptId}</span> · <strong>{c.prompt.choice}</strong></p>
        <p>Content ID: <bdi translate="no">{c.prompt.contentId}</bdi></p>
      </div>}
      {c.action && <p role="status">Decision recorded: {c.action}</p>}
      {c.canReview ? <>
        <div className="mail-options">
          <Dropdown label="Decision" name="action" required
            options={[['', 'Choose a decision'], 'Quarantine', 'Suspend', 'Restore']}/>
          <Dropdown label="Reason" name="reason" required
            options={[['', 'Choose a reason'], 'Safety', 'Evidence reviewed', 'Appeal upheld']}/>
        </div>
        <p>Quarantine and suspension pause the exchange. Restore lifts this restriction only.</p>
        <button data-action="primary" className="wax">Record decision</button>
      </> : <p>Another steward must decide this appeal.</p>}
    </form>
  </>
}

function Cases({ r, update, conceal }: Omit<Props, 'appealed'>) {
  const panel = useRef<HTMLDivElement>(null)
  const hidden = r.cases === null
  useLayoutEffect(() => {
    if (document.activeElement === document.body && document.hasFocus())
      panel.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [hidden])
  return <div className="steward-cases" ref={panel}>
    {hidden ? <>
      <p role="status">Case details hidden.</p>
      <button data-action="secondary" onClick={() => update()}>Review cases</button>
    </> : !r.cases?.length ? <h3>No cases to review.</h3> : <>
      <div className="mail-heading">
        <h3>Restricted reports</h3>
        <button onClick={conceal}>Hide cases</button>
      </div>
      <CaseQueue cases={r.cases} key={r.revision} r={r} update={update}/>
    </>}
  </div>
}

export function Safety({ r, update, conceal, appealed }: Props) {
  const [open, show] = useState(false)
  const close = useCallback(() => flushSync(() => show(false)), [])
  if (r.cases !== undefined && !r.owner && !r.state)
    return <Cases r={r} update={update} conceal={conceal}/>
  if (r.state !== 'Approved') return null
  return <>
    {!!r.appeals?.length && <div className="mail-note appeal">
      <h3>Request another review</h3>
      <p>A steward has paused the room. A different steward can review the decision.</p>
      {r.appeals.map((caseId, i) =>
        <button data-action="secondary" key={caseId} onClick={() => update({ id: r.id, revision: r.revision, type: 'appeal', caseId })}>
          Appeal decision{r.appeals!.length > 1 ? ` ${i + 1}` : ''}
        </button>)}
    </div>}
    {appealed && <p role="status">Appeal sent for independent review.</p>}
    {!!r.peers?.length && <div className="postcard-help">
      <button onClick={() => { conceal(); show(true) }}>Safety and help</button>
      {open && <ParticipantHelp r={r} update={update} close={close}/>}
    </div>}
  </>
}

export function StewardLantern() {
  return <svg className="steward-lantern" aria-hidden="true" viewBox="0 0 264 220" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <path id="glint" d="M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10Z" fill="#ffe5aa"/>
      <g id="fir">
        <path fill="#28655b" d="M3 1Q22-8 37 0q-4-11-27-15 16-3 37 6-12-18-32-22 38 0 58 44L26 8Z"/>
        <path stroke="#b2bd88" d="M17-25 64 9M20-11 59 7M17 0l43 7" strokeWidth="1.8"/>
        <path fill="#bfd9ce" d="M7-32q23-5 43 8l-23-4 2 3Z"/>
      </g>
    </defs>
    <ellipse cx="131" cy="195" rx="113" ry="15" fill="#081f2a"/>
    <g data-layer="boughs">
      <use href="#fir" transform="translate(10 152) rotate(14) scale(1.45)"/>
      <use href="#fir" transform="translate(57 179) rotate(6)"/>
      <use href="#fir" transform="translate(253 134) scale(-1.24 1.24) rotate(22)"/>
      <use href="#fir" transform="translate(233 177) scale(-1.35 1.1)"/>
    </g>
    <g data-layer="handle">
      <path fill="none" stroke="#d69948" strokeWidth="6" d="M94 86C63-16 200-16 170 86"/>
      <path fill="none" stroke="#ffdc91" strokeWidth="2" d="M96 86C65-14 198-14 168 86"/>
      <path fill="#813423" d="M110 54h44V38h-44Z"/>
      <path fill="#cb4827" d="M111 54h25V38h-25Z"/>
      <path fill="#ffda8e" d="M105 35h54v5h-54Z"/>
    </g>
    <g data-layer="glass">
      <path fill="#c87732" d="M80 78h105l-13 89H91Z"/>
      <path fill="#ffbd57" d="M87 81h90l-9 79H97Z"/>
      <path fill="#ffdc87" d="M90 87h42v70H99Z"/>
      <path fill="#fffbcb" d="M133 99q2 22 14 27 4-5 2-13 19 36-17 40-30-3-18-30 10-11 19-24Z"/>
      <path stroke="#7c361f" fill="none" strokeWidth="5" d="m85 80 49 40 44-40m-84 82 40-42 35 42"/>
    </g>
    <g data-layer="enamel">
      <path fill="#9c3021" d="M67 78q11-19 45-28h40q34 8 45 28Z"/>
      <path fill="#dd512c" d="M67 78q11-19 45-28h22L98 78Z"/>
      <path fill="#fff3d6" d="M70 72q17-20 43-24h38q14 3 26 10l-23-2-17 4-18-4-18 9-4-4Z"/>
      <path fill="#f4bd61" d="M65 76h134v7H65zm19 84h96v7H84Z"/>
      <path fill="#a4301d" d="M94 167h76l14 20H80Z"/>
      <path fill="#eb542b" d="M94 167h24l-9 20H80Z"/>
      <path fill="#efa24d" d="M75 187h114v7H75Z"/>
      <circle cx="153" cy="178" r="6.5" fill="#ffe0a3"/>
      <path stroke="#803720" strokeWidth="2.5" d="M150 180l6-5"/>
    </g>
    <g data-layer="winter">
      <circle fill="#d74326" cx="54" cy="167" r="8"/><circle fill="#ee7140" cx="66" cy="159" r="7"/>
      <circle fill="#b83a29" cx="67" cy="174" r="9"/>
      <use href="#glint" transform="translate(44 75)"/>
      <use href="#glint" transform="translate(203 38) scale(.7)"/>
      <use href="#glint" transform="translate(224 96) scale(1.1)"/>
      <use href="#glint" transform="translate(65 40) scale(.58)"/>
    </g>
  </svg>
}
