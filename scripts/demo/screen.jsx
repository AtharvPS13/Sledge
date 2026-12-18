import { createRoot } from 'react-dom/client'
import { RevealLetterScreen, ExitAndRevisionScreen, PurchaseProgressScreen } from '../../packages/ui/src/index'
import { U5_REVEAL_FIXTURES as letters } from '../../packages/ui/src/fixtures/u5Reveal'
import { U6_PURCHASE_EXIT_FIXTURES as gifts } from '../../packages/ui/src/fixtures/u6PurchaseExit'

// Isolate each shot. Use the actual screens without the gallery navigation or its sample proof badges.
const id = window.scene
const fixture = letters[id] ?? gifts[id === 'sent' ? 'purchaseReceivedComplete' : id]
const view = structuredClone(fixture.view)
const verification = { kind: 'serverOnly', note: 'Server-controlled draw' }
view.terms.settlementMode = 'server-only'
view.viewerRole = 'participant'
view.viewerAlias = 'Member 8'
if (id.startsWith('exit')) view.viewerAlias = 'Member 4'
if (id === 'exitPrompt') Object.assign(view, { stage: 'unreserved', lockStatus: 'unlocked' })
if (id === 'revisionProtectedUnchanged') Object.assign(view, { viewerAlias: 'Member 2', stage: 'reserved' })
if (view.assignment?.kind === 'open') {
  const a = view.assignment
  a.recipient.displayAlias = a.roundVersion === 1 ? 'Member 5' : 'Member 7'
  a.receipt.verification = verification
  a.receipt.canInspectDetails = false
}
if (view.kind === 'purchase-progress') {
  view.verification = verification
  const reserved = id === 'purchaseReservedProtected'
  view.viewerAlias = reserved ? 'Member 2' : 'Member 8'
  view.recipient.displayAlias = reserved ? 'Member 8' : 'Member 7'
  if (!reserved) {
    view.roundVersion = 2
    view.wish = letters.openV2NeedsAck.view.assignment.wish
  }
  if (id === 'sent') Object.assign(view, { stage: 'sent', stageUpdatedAtIso: '2026-12-22T08:45:00Z' })
}
const Screen = letters[id] ? RevealLetterScreen :
  view.kind === 'purchase-progress' ? PurchaseProgressScreen : ExitAndRevisionScreen
createRoot(document.getElementById('root')).render(<Screen view={view} />)
