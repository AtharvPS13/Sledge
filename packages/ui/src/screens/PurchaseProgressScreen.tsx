import { useState } from 'react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FulfilmentStepper } from '../components/FulfilmentStepper';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { ReceiptPanel } from '../components/ReceiptPanel';
import { Stamp } from '../components/Stamp';
import { TermsStrip } from '../components/TermsStrip';
import { Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import { WishCard } from '../components/WishCard';
import type {
  FulfilmentStage,
  PurchaseLockStatus,
  PurchaseProgressBusyAction,
  PurchaseProgressIntent,
  PurchaseProgressView,
} from '../contracts/purchaseExit';
import { toFiniteWhole, type Verification } from '../contracts/reveal';
import type { GiftMode } from '../contracts/rooms';

export interface PurchaseProgressScreenProps {
  view: PurchaseProgressView;
  onIntent?: (intent: PurchaseProgressIntent) => void;
}

type LockableStage = 'bought' | 'sent' | 'received';

interface NextActionMeta {
  readonly nextStage: Exclude<FulfilmentStage, 'unreserved'>;
  readonly buttonLabel: string;
  readonly busyKey: PurchaseProgressBusyAction;
  readonly busyLabel: string;
  readonly requiresConfirm: boolean;
  readonly dialogTitle?: string;
  readonly dialogDescription?: string;
  readonly dialogConfirmLabel?: string;
}

function getNextAction(stage: FulfilmentStage, giftMode: GiftMode): NextActionMeta | null {
  switch (stage) {
    case 'unreserved':
      return {
        nextStage: 'reserved',
        buttonLabel: 'Reserve gift to lock match',
        busyKey: 'marking-reserved',
        busyLabel: 'Locking reservation…',
        requiresConfirm: false,
      };
    case 'reserved':
      if (giftMode === 'handmade') {
        return {
          nextStage: 'sent',
          buttonLabel: 'Confirm gift sent',
          busyKey: 'marking-sent',
          busyLabel: 'Locking sent status…',
          requiresConfirm: true,
          dialogTitle: 'Lock gift as sent?',
          dialogDescription:
            'Marking your handmade gift sent confirms dispatch and keeps your assignment locked against round repair. Continue only after sending.',
          dialogConfirmLabel: 'Lock as sent',
        };
      }
      return {
        nextStage: 'bought',
        buttonLabel: 'Confirm gift bought',
        busyKey: 'marking-bought',
        busyLabel: 'Locking purchase…',
        requiresConfirm: true,
        dialogTitle: 'Lock gift as bought?',
        dialogDescription:
          'Locking your gift as bought activates purchase protection so your match stays locked against round repair. Continue only after buying.',
        dialogConfirmLabel: 'Lock as bought',
      };
    case 'bought':
      return {
        nextStage: 'sent',
        buttonLabel: 'Confirm gift sent',
        busyKey: 'marking-sent',
        busyLabel: 'Locking sent status…',
        requiresConfirm: true,
        dialogTitle: 'Lock gift as sent?',
        dialogDescription:
          'Marking this gift sent records dispatch and keeps your assignment locked against round repair. Continue only after sending.',
        dialogConfirmLabel: 'Lock as sent',
      };
    case 'sent':
      return {
        nextStage: 'received',
        buttonLabel: 'Confirm gift received',
        busyKey: 'marking-received',
        busyLabel: 'Confirming delivery…',
        requiresConfirm: true,
        dialogTitle: 'Confirm gift received?',
        dialogDescription:
          'Confirming delivery marks your gift exchange complete for this round.',
        dialogConfirmLabel: 'Confirm received',
      };
    case 'received':
      return null;
  }
}

function LockStatusIcon({ lockStatus }: { lockStatus: PurchaseLockStatus }) {
  if (lockStatus === 'protected') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
        <path
          d="M10 2.5 16 5v4.8c0 3.7-2.5 6.8-6 7.7-3.5-.9-6-4-6-7.7V5l6-2.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="m7.3 10.2 1.8 1.8 3.6-3.7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (lockStatus === 'pending') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
        <circle
          cx="10"
          cy="10"
          r="7.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeDasharray="3.2 2.2"
        />
        <path
          d="M10 6.2V10l2.6 1.8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
      <rect x="4.5" y="9" width="11" height="8" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M7 9V6.8a3 3 0 0 1 5.6-1.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

const LOCK_BADGE_CONFIG: Record<
  PurchaseLockStatus,
  {
    readonly container: string;
    readonly surface?: 'pine';
    readonly verb: string;
    readonly detail: string;
  }
> = {
  unlocked: {
    container: 'border-2 border-solid border-pine/35 bg-paper text-pine',
    verb: 'Unlocked — reserve before buying',
    detail:
      'Your assignment is not locked yet. Reserve your gift first, or lock Bought/Sent after purchasing.',
  },
  pending: {
    container: 'border-2 border-dashed border-pine bg-mist text-pine',
    verb: 'Pending lock — wait before buying',
    detail:
      'Your lock request is still being recorded. Wait for confirmation before spending or sending.',
  },
  protected: {
    container: 'border-2 border-solid border-brass bg-pine text-paper',
    surface: 'pine',
    verb: 'Protected — locked against repair',
    detail:
      'Your assignment is purchase-protected so you will not be reassigned while fulfilling this gift.',
  },
};

/**
 * Screen 10 — Purchase & fulfilment progress (§7, §11.1, #29).
 * - Displays viewer's own revealed assignment fulfilment milestones (standard & handmade paths)
 * - Distinguishes unlocked / pending / protected states with icon, border pattern, surface, and explicit text (grayscale-safe)
 * - Requires ConfirmDialog before locking bought, sent, or received
 * - Disables spending controls when verification is checking/unavailable/historical, ack is pending, lock is pending, or busy
 * - Never mounts recipient or wish content if an unexpected runtime mismatch verification arrives
 */
export function PurchaseProgressScreen({ view, onIntent }: PurchaseProgressScreenProps) {
  const [confirmStage, setConfirmStage] = useState<LockableStage | null>(null);
  const isBusy = Boolean(view.busyAction);
  const safeRound = toFiniteWhole(view.roundVersion) ?? 1;

  // Defense-in-depth: PurchaseProgressView excludes VerificationMismatch at compile time,
  // and this runtime guard guarantees recipient/wish never mount if malformed data arrives.
  const runtimeVerification = view.verification as Verification;
  if (runtimeVerification.kind === 'mismatch') {
    return (
      <LetterShell
        brandSubtitle="Purchase progress"
        headerActions={
          <Button
            variant="ghost"
            disabled={isBusy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            My letters
          </Button>
        }
      >
        <section aria-labelledby="purchase-mismatch-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="purchase-mismatch-heading">{view.terms.title}</Display>
          <ReceiptPanel
            verification={runtimeVerification}
            roundVersion={safeRound}
            onInspectDetails={() =>
              onIntent?.({
                type: 'open-receipt-details',
                roomId: view.roomId,
                roundVersion: safeRound,
              })
            }
          />
        </section>
      </LetterShell>
    );
  }

  const verificationReady =
    view.verification.kind === 'included' || view.verification.kind === 'serverOnly';
  const ackPending = view.requiresAck && !view.ackCompleted;
  const lockPending = view.lockStatus === 'pending';
  const spendingDisabled = !verificationReady || ackPending || lockPending || isBusy;

  const nextAction = getNextAction(view.stage, view.terms.giftMode);
  const lockMeta = LOCK_BADGE_CONFIG[view.lockStatus];

  const activeDialogMeta =
    confirmStage !== null && nextAction && nextAction.nextStage === confirmStage
      ? nextAction
      : null;

  return (
    <LetterShell
      brandSubtitle="Purchase progress"
      headerActions={
        <>
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => onIntent?.({ type: 'back-to-letter', roomId: view.roomId })}
          >
            Back to letter
          </Button>
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() =>
              onIntent?.({
                type: 'open-receipt-details',
                roomId: view.roomId,
                roundVersion: safeRound,
              })
            }
          >
            Receipt details
          </Button>
          <Button
            variant="ghost"
            disabled={isBusy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            My letters
          </Button>
        </>
      }
      aside={
        <section aria-labelledby="purchase-terms-aside" className="sledge-fold flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="purchase-terms-aside">
                Room terms
              </Heading>
              <Secondary className="mt-1 text-pine/85">Version {safeRound}</Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>
          <div className="sledge-perforated pt-4">
            <TermsStrip terms={view.terms} />
          </div>
        </section>
      }
      stickyAction={
        <>
          <Secondary className="text-pine/90">{lockMeta.verb}</Secondary>
          <Button
            variant="secondary"
            disabled={isBusy && view.busyAction !== 'hiding-letter'}
            busy={view.busyAction === 'hiding-letter'}
            busyLabel="Hiding…"
            onClick={() => onIntent?.({ type: 'hide-letter', roomId: view.roomId })}
          >
            Hide letter
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="purchase-room-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="purchase-room-heading">{view.terms.title}</Display>
              <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
                {view.viewerRole === 'playing-host' ? 'Playing host' : 'Participant'} · Seat:{' '}
                {view.viewerAlias} · Version {safeRound}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <div
            role="status"
            aria-live="polite"
            data-surface={lockMeta.surface}
            className={`flex items-start gap-3 rounded-[12px] p-4 ${lockMeta.container}`}
          >
            <span className="mt-0.5 shrink-0">
              <LockStatusIcon lockStatus={view.lockStatus} />
            </span>
            <div className="min-w-0 flex-1 text-base leading-6">
              <p className="font-semibold">{lockMeta.verb}</p>
              <p
                className={
                  view.lockStatus === 'protected'
                    ? 'mt-1 text-sm leading-5 text-paper/90'
                    : 'mt-1 text-sm leading-5 text-pine/90'
                }
              >
                {lockMeta.detail}
              </p>
            </div>
          </div>

          {view.stageUpdatedAtIso ? (
            <Secondary className="text-pine/85">
              Last fulfilment update:{' '}
              <DateLine value={view.stageUpdatedAtIso} includeTime className="font-medium text-pine" />
            </Secondary>
          ) : null}

          {view.statusNotice ? (
            <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
              {view.statusNotice.text}
            </Notice>
          ) : null}

          {!verificationReady ? (
            <Notice tone="warning" verb="Spending paused">
              Spending and fulfilment locks are disabled while the draw receipt is{' '}
              {view.verification.kind}. Wait for a verified receipt before buying or locking.
            </Notice>
          ) : null}

          {ackPending ? (
            <Notice
              tone="warning"
              verb="Confirmation needed"
              action={
                <Button
                  variant="primary"
                  disabled={!verificationReady || (isBusy && view.busyAction !== 'acknowledging-version')}
                  busy={view.busyAction === 'acknowledging-version'}
                  busyLabel="Confirming…"
                  onClick={() =>
                    onIntent?.({
                      type: 'ack-version',
                      roomId: view.roomId,
                      roundVersion: safeRound,
                      assignmentId: view.assignmentId,
                    })
                  }
                >
                  Acknowledge version {safeRound}
                </Button>
              }
            >
              Acknowledge round version {safeRound} before reserving or buying your gift.
            </Notice>
          ) : null}
        </section>

        <FulfilmentStepper stage={view.stage} giftMode={view.terms.giftMode} />

        <section aria-labelledby="purchase-actions-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading as="h2" id="purchase-actions-heading">
            Fulfilment actions
          </Heading>

          {view.stage === 'received' ? (
            <Notice tone="protected" verb="Complete">
              Delivery is confirmed for {view.recipient.displayAlias}. No further spending steps are
              needed for version {safeRound}.
            </Notice>
          ) : (
            <Body measure className="text-pine/90">
              {view.stage === 'unreserved'
                ? 'Reserve your assignment before shopping so round updates pause instead of silently swapping your match.'
                : view.terms.giftMode === 'handmade'
                  ? 'Confirm each milestone only after completing it. Locking Sent or Received opens a confirmation check.'
                  : 'Confirm each milestone only after completing it. Locking Bought, Sent, or Received opens a confirmation check.'}
            </Body>
          )}

          <div className="flex flex-wrap gap-3">
            {nextAction ? (
              <Button
                variant="primary"
                disabled={spendingDisabled && view.busyAction !== nextAction.busyKey}
                busy={view.busyAction === nextAction.busyKey}
                busyLabel={nextAction.busyLabel}
                onClick={() => {
                  if (nextAction.requiresConfirm) {
                    setConfirmStage(nextAction.nextStage as LockableStage);
                    return;
                  }
                  onIntent?.({
                    type: 'advance-fulfilment',
                    roomId: view.roomId,
                    roundVersion: safeRound,
                    assignmentId: view.assignmentId,
                    nextStage: nextAction.nextStage,
                  });
                }}
              >
                {nextAction.buttonLabel}
              </Button>
            ) : null}

            {view.canExitRound ? (
              <Button
                variant="ghost"
                disabled={isBusy}
                onClick={() => onIntent?.({ type: 'open-exit-flow', roomId: view.roomId })}
              >
                Exit exchange round
              </Button>
            ) : null}
          </div>
        </section>

        <WishCard
          wish={view.wish}
          recipientAlias={view.recipient.displayAlias}
          heading="Recipient wish card"
        />

        <ReceiptPanel
          verification={view.verification}
          roundVersion={safeRound}
          busyRetry={view.busyAction === 'checking-receipt'}
          onRetryCheck={
            view.verification.kind !== 'serverOnly'
              ? () =>
                  onIntent?.({
                    type: 'check-receipt',
                    roomId: view.roomId,
                    roundVersion: safeRound,
                  })
              : undefined
          }
          onInspectDetails={() =>
            onIntent?.({
              type: 'open-receipt-details',
              roomId: view.roomId,
              roundVersion: safeRound,
            })
          }
        />
      </div>

      <ConfirmDialog
        open={activeDialogMeta !== null}
        title={activeDialogMeta?.dialogTitle ?? 'Confirm milestone?'}
        description={activeDialogMeta?.dialogDescription ?? ''}
        confirmLabel={activeDialogMeta?.dialogConfirmLabel ?? 'Confirm'}
        cancelLabel="Keep current stage"
        tone="primary"
        busy={activeDialogMeta ? view.busyAction === activeDialogMeta.busyKey : false}
        busyLabel={activeDialogMeta?.busyLabel}
        onConfirm={() => {
          if (!activeDialogMeta) return;
          const stageToLock = activeDialogMeta.nextStage;
          setConfirmStage(null);
          onIntent?.({
            type: 'advance-fulfilment',
            roomId: view.roomId,
            roundVersion: safeRound,
            assignmentId: view.assignmentId,
            nextStage: stageToLock,
          });
        }}
        onCancel={() => setConfirmStage(null)}
      />
    </LetterShell>
  );
}
