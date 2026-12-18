import { Button } from '../components/Button';
import { Envelope } from '../components/Envelope';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { ReceiptPanel } from '../components/ReceiptPanel';
import { Stamp } from '../components/Stamp';
import { TermsStrip } from '../components/TermsStrip';
import { Display, Heading, Secondary } from '../components/Typography';
import { WishCard } from '../components/WishCard';
import {
  toFiniteWhole,
  type RevealLetterIntent,
  type RevealLetterView,
} from '../contracts/reveal';

export interface RevealLetterScreenProps {
  view: RevealLetterView;
  onIntent?: (intent: RevealLetterIntent) => void;
}

/**
 * Screen 08 — Open the letter (§7, §11.1, §11.3).
 * - Deliberate envelope reveal with focus move to recipient heading and prominent Hide controls
 * - Never mounts recipient, wish, or receipt details when sealed, pending, paused, stale, gone, or mismatch
 * - Disables purchasing/ack-version controls on historical, checking, unavailable, and mismatch states
 */
export function RevealLetterScreen({ view, onIntent }: RevealLetterScreenProps) {
  const isBusy = Boolean(view.busyAction);
  const { assignment } = view;
  const isOpen = assignment.kind === 'open';
  const safeOpenRound = isOpen ? (toFiniteWhole(assignment.roundVersion) ?? 1) : null;

  const canAckPurchase =
    isOpen &&
    (assignment.receipt.verification.kind === 'included' ||
      assignment.receipt.verification.kind === 'serverOnly');

  const showAckAction = isOpen && assignment.requiresAck && !assignment.ackCompleted && canAckPurchase;

  return (
    <LetterShell
      brandSubtitle="Open letter"
      headerActions={
        <>
          <Button
            variant="ghost"
            disabled={isBusy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            My letters
          </Button>
          {isOpen && safeOpenRound !== null ? (
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() =>
                onIntent?.({
                  type: 'open-receipt-details',
                  roomId: view.roomId,
                  roundVersion: safeOpenRound,
                })
              }
            >
              Receipt details
            </Button>
          ) : null}
        </>
      }
      aside={
        <section aria-labelledby="reveal-terms-aside" className="sledge-fold flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="reveal-terms-aside">
                Room terms
              </Heading>
              <Secondary className="mt-1 text-pine/85">Exchange rules &amp; dates</Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>
          <div className="sledge-perforated pt-4">
            <TermsStrip terms={view.terms} />
          </div>
        </section>
      }
      stickyAction={
        isOpen && safeOpenRound !== null ? (
          <>
            <Secondary className="text-pine/90">
              {assignment.ackCompleted
                ? assignment.ackSummary ?? `Version ${safeOpenRound} acknowledged.`
                : assignment.requiresAck && !canAckPurchase
                  ? 'Confirming terms waits until the receipt check is current.'
                  : 'Hide this letter whenever someone is nearby.'}
            </Secondary>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={isBusy && view.busyAction !== 'hiding-letter'}
                busy={view.busyAction === 'hiding-letter'}
                busyLabel="Hiding…"
                onClick={() => onIntent?.({ type: 'hide-letter', roomId: view.roomId })}
              >
                Hide letter
              </Button>
              {showAckAction ? (
                <Button
                  variant="primary"
                  disabled={isBusy && view.busyAction !== 'acknowledging-version'}
                  busy={view.busyAction === 'acknowledging-version'}
                  busyLabel="Confirming…"
                  onClick={() =>
                    onIntent?.({
                      type: 'ack-version',
                      roomId: view.roomId,
                      roundVersion: safeOpenRound,
                      assignmentId: assignment.assignmentId,
                    })
                  }
                >
                  Acknowledge v{safeOpenRound}
                </Button>
              ) : null}
            </div>
          </>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="reveal-room-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="reveal-room-heading">{view.terms.title}</Display>
              <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
                {view.viewerRole === 'playing-host' ? 'Playing host' : 'Participant'} · Seat:{' '}
                {view.viewerAlias}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          {view.statusNotice ? (
            <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
              {view.statusNotice.text}
            </Notice>
          ) : null}
        </section>

        <Envelope
          assignment={assignment}
          postmarkDateLabel={view.postmarkDateLabel}
          viewerAlias={view.viewerAlias}
          busyAction={view.busyAction}
          onOpen={(roundVersion) =>
            onIntent?.({ type: 'open-letter', roomId: view.roomId, roundVersion })
          }
          onHide={() => onIntent?.({ type: 'hide-letter', roomId: view.roomId })}
          onRefresh={() => onIntent?.({ type: 'refresh-letter', roomId: view.roomId })}
          onReportMismatch={(roundVersion, drawNumber) =>
            onIntent?.({
              type: 'report-mismatch',
              roomId: view.roomId,
              roundVersion,
              drawNumber,
            })
          }
        />

        {isOpen && safeOpenRound !== null ? (
          <>
            {assignment.requiresAck ? (
              <Notice
                tone={assignment.ackCompleted ? 'protected' : canAckPurchase ? 'warning' : 'info'}
                verb={assignment.ackCompleted ? 'Confirmed' : 'Updated terms'}
                action={
                  showAckAction ? (
                    <Button
                      variant="primary"
                      disabled={isBusy && view.busyAction !== 'acknowledging-version'}
                      busy={view.busyAction === 'acknowledging-version'}
                      busyLabel="Confirming…"
                      onClick={() =>
                        onIntent?.({
                          type: 'ack-version',
                          roomId: view.roomId,
                          roundVersion: safeOpenRound,
                          assignmentId: assignment.assignmentId,
                        })
                      }
                    >
                      Acknowledge v{safeOpenRound}
                    </Button>
                  ) : undefined
                }
              >
                {assignment.ackCompleted
                  ? assignment.ackSummary ??
                    `You acknowledged round version ${safeOpenRound} before shopping.`
                  : canAckPurchase
                    ? assignment.ackSummary ??
                      `Room details updated for version ${safeOpenRound}. Acknowledge this version before buying a gift.`
                    : 'Gift confirmation is paused while the receipt status is pending or historical.'}
              </Notice>
            ) : null}

            <WishCard
              wish={assignment.wish}
              recipientAlias={assignment.recipient.displayAlias}
              heading="Gift wish card"
            />

            <ReceiptPanel
              verification={assignment.receipt.verification}
              roundVersion={safeOpenRound}
              busyRetry={view.busyAction === 'checking-receipt'}
              onRetryCheck={
                assignment.receipt.verification.kind !== 'serverOnly'
                  ? () =>
                      onIntent?.({
                        type: 'check-receipt',
                        roomId: view.roomId,
                        roundVersion: safeOpenRound,
                      })
                  : undefined
              }
              onInspectDetails={() =>
                onIntent?.({
                  type: 'open-receipt-details',
                  roomId: view.roomId,
                  roundVersion: safeOpenRound,
                })
              }
            />
          </>
        ) : null}
      </div>
    </LetterShell>
  );
}
