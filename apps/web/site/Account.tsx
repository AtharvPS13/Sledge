import { followPointer } from './Scenery.tsx'
import { Play } from './Play.tsx'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { createController, View } from '../controller.ts'
import { RailDialog } from './Booking.tsx'
import { Dropdown } from './Dropdown.tsx'

type Room = ReturnType<typeof createController>

// A leather case from the luggage rack, with a brass clasp and the station's winged star.
function Luggage() {
  return (
    <svg className="luggage" {...followPointer} viewBox="0 0 340 244" aria-hidden="true">
      <g fill="#f7d294">
        <path d="M46 56l3 10 8 3-8 2-3 10-3-10-8-2 8-3zm247-36 2 8 7 2-7 2-2 8-2-8-7-2 7-2zm-42 27 1 5 5 1-5 1-1 6-1-6-5-1 5-1zM107 9l2 6 5 2-5 1-2 7-1-7-6-1 6-2z"/>
        <circle cx="25" cy="119" r="2.4"/><circle cx="72" cy="42" r="2"/>
        <circle cx="304" cy="77" r="2.5"/><circle cx="223" cy="19" r="2"/>
      </g>
      <ellipse cx="171" cy="218" rx="146" ry="12" fill="#132d59"/>
      <g fill="none" strokeLinecap="round">
        <path d="m84 96-9-31c-8-29 34-38 38-10" stroke="#fff0c9" strokeWidth="14"/>
        <path d="m84 96-9-31c-8-29 34-38 38-10" stroke="#c83e29" strokeWidth="14" strokeDasharray="7 8" strokeLinecap="butt"/>
        <path d="M135 87V60q0-10 11-10h49q11 0 11 10v27" stroke="#71382c" strokeWidth="14"/>
        <path d="M135 74V60q0-10 11-10h49q11 0 11 10v14" stroke="#d88144" strokeWidth="6"/>
      </g>
      <g>
        <rect x="41" y="82" width="258" height="136" rx="14" fill="#6c2928"/>
        <rect x="41" y="76" width="258" height="132" rx="14" fill="#b82540"/>
        <path fill="#d95b34" d="M41 121V90q0-14 14-14h230q14 0 14 14v31z"/>
        <path d="M41 122h258" stroke="#6d2828" strokeWidth="5"/>
        <rect x="49" y="84" width="242" height="116" rx="8" fill="none" stroke="#f7bd75" strokeWidth="1.5" strokeDasharray="5 4"/>
        <path d="M41 106q30 0 30-30H55q-14 0-14 14zm0 72q30 0 30 30H55q-14 0-14-14zm258-72q-30 0-30-30h16q14 0 14 14zm0 72q-30 0-30 30h16q14 0 14-14z" fill="#eeae58"/>
        <path d="M91 76h20v137H91zm138 0h20v137h-20z" fill="#612d29"/>
        <path d="M94 76v124m151 0V76" stroke="#d98b4e" strokeWidth="2"/>
        <path d="M88 110h26v25H88zm138 0h26v25h-26z" fill="none" stroke="#ffce75" strokeWidth="5"/>
        <path d="M101 122v16m138-16v16" stroke="#ffce75" strokeWidth="4"/>
        <path d="M147 103h46v34h-46z" fill="#f3ad53"/>
        <path d="M151 106h38v12h-38z" fill="#ffe4a1"/>
        <path d="M158 153v-16c0-20 24-20 24 0v16" fill="none" stroke="#593326" strokeWidth="8"/>
        <path d="M158 150v-14c0-19 24-19 24 0v14" fill="none" stroke="#ffdb91" strokeWidth="5"/>
        <path fill="#f6b64f" d="M148 145h44v32l-22 11-22-11z"/>
        <path fill="#512727" d="M167 163a5 5 0 1 1 6 0l2 9h-10z"/>
      </g>
      <g transform="rotate(22 227 70)">
        <path stroke="#fbd891" strokeWidth="3" fill="none" d="M207 59q28-21 36 24"/>
        <g className="bag-tag">
          <path d="m227 90 15-13 15 13v41h-30z" fill="#fff1cb"/>
          <circle cx="242" cy="87" r="3" fill="#653430"/>
          <path fill="#132d59" d="m242 96 3 10 9 3-9 2-3 11-3-11-9-2 9-3z"/>
        </g>
      </g>
      <g transform="translate(257 163) rotate(-10)">
        <ellipse cx="18" cy="17" rx="38" ry="22" fill="#ffdfa1"/>
        <ellipse cx="18" cy="17" rx="34" ry="18" fill="#132d59"/>
        <path fill="#ffeab9" d="m17 2 4 11 11 4-11 3-4 12-3-12-12-3 12-4zm-28 11h16l-4 3h-9zm39 0h16l-3 3h-9z"/>
      </g>
    </svg>
  )
}

export function PurchaseQuestion() {
  return (
    <fieldset className="purchase-question">
      <legend>Have you placed an order you haven’t recorded in Sledge?</legend>
      <label><input type="radio" name="ordered" value="yes" required/> Yes, I have</label>
      <label><input type="radio" name="ordered" value="no" required/> No, I haven’t</label>
    </fieldset>
  )
}

const liveries = [
  ['first-light', 'First Light'],
  ['snow', 'Snowlight'],
  ['pine', 'Pine and cranberry'],
] as const

// Keep the preference on this signed-in shell. Navigating between its screens
// preserves it, while a new document or a new account gets the default.
function Liveries() {
  const choices = useRef<HTMLFieldSetElement>(null)
  const [selected, select] = useState('first-light')
  useLayoutEffect(() => {
    select(choices.current?.closest<HTMLElement>('.rail')?.dataset.livery ?? 'first-light')
  }, [])
  function apply(value: string) {
    const shell = choices.current?.closest<HTMLElement>('.rail')
    if (!shell) return
    if (value === 'first-light') delete shell.dataset.livery
    else shell.dataset.livery = value
    select(value)
  }
  return (
    <fieldset ref={choices} className="liveries" aria-describedby="livery-help">
      <legend>Station colours</legend>
      <p id="livery-help">These colours are yours alone. Reload or sign out to return to First Light.</p>
      <div className="livery-options">
        {liveries.map(([id, name]) => (
          <label key={id}>
            <svg viewBox="0 0 160 60" aria-hidden="true" data-sample={id}>
              <rect width="160" height="60" fill="var(--sky)"/>
              <circle cx="121" cy="17" r="10" fill="var(--sun)"/>
              <path fill="var(--ridge)" d="M0 38 33 9l12 11L62 3l42 34 33-17 23 14v26H0Z"/>
              <path fill="var(--snow)" d="M18 22 33 9l12 11-10-4-4 6-3-4Zm27-2L62 3l22 18-18-8-5 7-5-6Z"/>
              <path fill="var(--wood)" d="M0 47h160v13H0zM8 51l7-13h-4l8-16 8 16h-4l7 13Zm119 3 9-17h-4l10-20 10 20h-4l9 17Z"/>
              <path fill="var(--snow)" d="M0 49q44-6 81 1t79-2v12H0Z"/>
              <g className="sample-train">
                <path fill="var(--train)" d="M35 49V32h68q12 0 19 17Z"/>
                <path fill="var(--sun)" d="M40 36h9v6h-9zm14 0h9v6h-9zm14 0h9v6h-9zm14 0h9v6h-9zm15 0h7q5 0 9 6H97Z"/>
                <path stroke="var(--wood)" strokeWidth="3" strokeLinecap="round" d="M34 50h87m-75 3h5m51 0h5"/>
              </g>
            </svg>
            <input type="radio" name="livery" value={id} checked={selected === id}
              onChange={() => apply(id)}/>
            {name}
          </label>
        ))}
      </div>
      <button data-action="secondary" type="button" disabled={selected === 'first-light'} onClick={() => {
        apply('first-light')
        choices.current?.querySelector('input')?.focus()
      }}>Reset colours</button>
    </fieldset>
  )
}

export function Profile({ identity, room, recentLogin, switchAccount, children }: {
  identity: string
  room: Room
  recentLogin?: () => boolean
  switchAccount?: () => void
  children?: ReactNode
}) {
  const [remove, prepare] = useState<ReturnType<Room['prepareDeletion']>>()
  const [renew, requireLogin] = useState(false)
  function cancel() {
    prepare(undefined)
    room.suspend()
  }
  function begin() {
    if (recentLogin && !recentLogin()) return requireLogin(true)
    const submit = room.prepareDeletion()
    void room.resume()
    prepare(() => submit)
  }
  return (
    <div className="booking account-page">
      <div className="booking-plate">
        <div className="rail-sign">Alpine Express <span>№ 024</span></div>
        <Luggage/>
        <p>Your pass is saved to your account. Friends see the name you use in their room.</p>
      </div>
      <div className="booking-page">
        <h1>Profile</h1>
        {children}
        <Liveries/>
        <Play/>
        {switchAccount && <p><a href="/receipts.html" target="_blank" rel="noopener noreferrer">
          Check sample draw receipts on Solana Devnet ↗
        </a></p>}
        <h2>Account</h2>
        <p>{identity}</p>
        {switchAccount && <button data-action="secondary" onClick={switchAccount}>Switch account</button>}
        <div className="account-help">
          <details>
            <summary>Privacy and room safety</summary>
            <p>Set wishes and exclusions in each room. Hide your letter before sharing your screen.
              Use “Report an issue” in the room to flag a room, an open letter or an incoming gift.</p>
          </details>
          {switchAccount && <details>
            <summary>Help with sign-in</summary>
            <p>Use the inbox that received your invitation. To reset a password, choose “Switch account”,
              then “Forgot your password?” on the sign-in page. After signing in, paste your original link
              under “Join by invitation” on Departures.</p>
            <p>Sign out on a shared device. Signing out or switching accounts clears your pass from this tab.</p>
          </details>}
        </div>
        <p>To leave just one exchange, open it and choose “Leave room”.</p>
        <button data-action="negative" className="delete-link" onClick={begin}>Delete account</button>
      </div>
      {renew && <RailDialog title="Sign in again to continue" cancel={() => requireLogin(false)}>
        <p>Deleting an account requires a sign-in within the last five minutes. Your pass will clear.
          Return to Profile after signing in to review the request.</p>
        <button data-action="secondary" onClick={() => requireLogin(false)}>Cancel</button>
        <button data-action="primary" className="wax" onClick={switchAccount}>Sign in again</button>
      </RailDialog>}
      {remove && <RailDialog title="Delete this account?" cancel={cancel} sensitive>
        <p><strong>{identity}</strong></p>
        <p>You’ll lose access to every exchange. Shopping may pause for other players.
          Data cleanup takes time. Your sign-in provider keeps its own account.</p>
        <form onSubmit={e => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const ordered = data.get('ordered')
          if (!data.has('consent') || (ordered !== 'yes' && ordered !== 'no')) return
          if (recentLogin && !recentLogin()) {
            cancel()
            return requireLogin(true)
          }
          prepare(undefined)
          void remove({ confirm: true, untrackedPurchase: ordered === 'yes' })
        }}>
          <PurchaseQuestion/>
          <label className="delete-consent"><input type="checkbox" name="consent" required/>
            Disable this account and request data cleanup.</label>
          <div className="row">
            <button data-action="secondary" type="button" onClick={cancel}>Cancel</button>
            <button data-action="negative" className="wax">Confirm deletion</button>
          </div>
        </form>
      </RailDialog>}
    </div>
  )
}

const reasons = [
  ['privacy-concern', 'Privacy concern'], ['harassment-or-abuse', 'Harassment or abuse'],
  ['receipt-mismatch', 'Receipt mismatch'], ['unwanted-invite', 'Unwanted invitation'], ['other', 'Other'],
] as const

export function Report({ room, view }: { room: Room; view: View }) {
  const [open, show] = useState(false)
  const r = view.room!
  const incoming = r.role === 'participant' && r.incoming
  return (
    <div className="report-desk">
      <button type="button" onClick={() => show(true)}>Report an issue</button>
      {open && <RailDialog title="Report an issue" cancel={() => show(false)} sensitive>
        <p>Choose what happened. Only authorized reviewers can read the report.
          Your wish text stays out of it.</p>
        <form onSubmit={e => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const reason = reasons.find(([key]) => key === data.get('reason'))?.[0]
          const target = data.get('target')
          if (!reason || (target !== 'room' && target !== 'letter' && target !== 'incoming')) return
          show(false)
          void room.act({ type: 'report', revision: r.revision, target, reason })
        }}>
          <Dropdown label="Report about" name="target" options={Object.entries({
            room: 'Room', ...(view.letter && { letter: 'My letter' }),
            ...(incoming && { incoming: 'Incoming delivery' }),
          })}/>
          <Dropdown label="Reason" name="reason" options={reasons}/>
          <div className="row">
            <button data-action="secondary" type="button" onClick={() => show(false)}>Cancel</button>
            <button data-action="primary" className="wax">Send report</button>
          </div>
        </form>
      </RailDialog>}
    </div>
  )
}

export function ReportReceipt({ view, retry }: { view: View; retry: () => void }) {
  const receipt = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (view.caseId && !view.busy) receipt.current?.focus()
  }, [view.caseId, view.busy])
  if (!view.caseId) return null
  return (
    <div className="report-receipt" ref={receipt} tabIndex={-1}>
      <p role="status">Report received</p>
      <p>Case reference: <bdi data-case="" translate="no">{view.caseId}</bdi></p>
      {view.error && <>
        <p>Your report went through. Only the room failed to refresh.</p>
        <button data-action="secondary" onClick={retry}>Refresh room</button>
      </>}
    </div>
  )
}
