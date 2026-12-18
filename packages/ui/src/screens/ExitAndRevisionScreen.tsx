import { useState } from 'react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { Stamp } from '../components/Stamp';
import { TermsStrip } from '../components/TermsStrip';
import { Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import type {
  ExitAndRevisionIntent,
  ExitAndRevisionView,
} from '../contracts/purchaseExit';
import { toFiniteWhole } from '../contracts/reveal';

export interface ExitAndRevisionScreenProps {
  view: ExitAndRevisionView;
  onIntent?: (intent: ExitAndRevisionIntent) => void;
}

/**
 * Screen 11 — Voluntary exit & round revision states (§7, §10, §11.3, #29).
 * - Voluntary exit flow with ConfirmDialog before leaving
 * - Blocked exit notice when gift is already bought/sent/received
 * - Withdrawn player confirmation (`exited`)
 * - Revised-protected unchanged notice for locked buyers
 * - Revised-reassigned sealed state with zero old/superseded recipient DOM
 * - Neutral protection-hold state with zero leaker, locked-buyer, pair, or candidate-count DOM
 */
export function ExitAndRevisionScreen({ view, onIntent }: ExitAndRevisionScreenProps) {
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const isBusy = Boolean(view.busyAction);
  const safeRound = toFiniteWhole(view.roundVersion) ?? 1;
  const safePrev =
    view.kind === 'revised-protected-unchanged' || view.kind === 'revised-sealed'
      ? toFiniteWhole(view.previousVersion)
      : null;

  const brandSubtitle =
    view.kind === 'exit-prompt' || view.kind === 'exit-blocked' || view.kind === 'exited'
      ? 'Leave exchange'
      : 'Round update';

  return (
    <LetterShell
      brandSubtitle={brandSubtitle}
      headerActions={
        <>
          {view.kind === 'exit-prompt' || view.kind === 'exit-blocked' ? (
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() =>
                onIntent?.({
                  type: 'open-purchase-progress',
                  roomId: view.roomId,
                  roundVersion: safeRound,
                })
              }
            >
              Back to purchase progress
            </Button>
          ) : null}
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
        <section aria-labelledby="exit-terms-aside" className="sledge-fold flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="exit-terms-aside">
                Room terms
              </Heading>
              <Secondary className="mt-1 tabular-nums text-pine/85">
                Version {safeRound}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>
          <div className="sledge-perforated pt-4">
            <TermsStrip terms={view.terms} />
          </div>
        </section>
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="exit-revision-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="exit-revision-heading">{view.terms.title}</Display>
              <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
                {view.viewerRole === 'playing-host' ? 'Playing host' : 'Participant'} · Seat:{' '}
                {view.viewerAlias} · Version {safeRound}
                {safePrev !== null ? ` (from version ${safePrev})` : ''}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          {view.statusNotice ? (
            <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
              {view.statusNotice.text}
            </Notice>
          ) : null}

          {view.kind === 'exit-prompt' ? (
            <Notice tone="warning" verb="Exit check">
              <span className="block font-semibold">{view.headline}</span>
              {view.impactSummary}
            </Notice>
          ) : null}

          {view.kind === 'exit-blocked' ? (
            <Notice tone="hold" verb="Exit blocked">
              <span className="block font-semibold">{view.headline}</span>
              {view.blockedReason} {view.guidance}
            </Notice>
          ) : null}

          {view.kind === 'exited' ? (
            <Notice tone="info" verb="Withdrawn">
              <span className="block font-semibold">{view.headline}</span>
              {view.confirmationMessage}
            </Notice>
          ) : null}

          {view.kind === 'revised-protected-unchanged' ? (
            <Notice tone="protected" verb="Protected — unchanged">
              <span className="block font-semibold">{view.headline}</span>
              {view.unchangedReason}
            </Notice>
          ) : null}

          {view.kind === 'revised-sealed' ? (
            <Notice tone="info" verb="Reassigned — sealed">
              <span className="block font-semibold">{view.headline}</span>
              {view.reason}
            </Notice>
          ) : null}

          {view.kind === 'protection-hold' ? (
            <Notice tone="hold" verb="Protection hold">
              <span className="block font-semibold">{view.headline}</span>
              {view.neutralReason} {view.guidance}
            </Notice>
          ) : null}
        </section>

        <section aria-labelledby="exit-actions-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading as="h2" id="exit-actions-heading">
            Next steps
          </Heading>

          {view.kind === 'exit-prompt' ? (
            <>
              <Body measure className="text-pine/90">
                Current gift stage: <strong className="font-semibold">{view.stage}</strong>. Leaving
                this exchange withdraws your seat and updates affected round letters privately
                without naming you to other participants.
              </Body>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="wax"
                  disabled={isBusy && view.busyAction !== 'exiting-round'}
                  busy={view.busyAction === 'exiting-round'}
                  busyLabel="Leaving exchange…"
                  onClick={() => setExitDialogOpen(true)}
                >
                  Leave exchange round
                </Button>
                <Button
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() =>
                    onIntent?.({
                      type: 'open-purchase-progress',
                      roomId: view.roomId,
                      roundVersion: safeRound,
                    })
                  }
                >
                  Keep seat and return
                </Button>
              </div>
            </>
          ) : null}

          {view.kind === 'exit-blocked' ? (
            <>
              <Body measure className="text-pine/90">
                Current gift stage: <strong className="font-semibold">{view.stage}</strong>. Your
                assignment remains purchase-protected while fulfilment completes.
              </Body>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  disabled={isBusy}
                  onClick={() =>
                    onIntent?.({
                      type: 'open-purchase-progress',
                      roomId: view.roomId,
                      roundVersion: safeRound,
                    })
                  }
                >
                  Return to purchase progress
                </Button>
                <Button
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => onIntent?.({ type: 'back-to-letters' })}
                >
                  Back to My letters
                </Button>
              </div>
            </>
          ) : null}

          {view.kind === 'exited' ? (
            <>
              {view.exitedAtIso ? (
                <Secondary className="text-pine/85">
                  Withdrawn on{' '}
                  <DateLine value={view.exitedAtIso} includeTime className="font-medium text-pine" />
                </Secondary>
              ) : null}
              <Body measure className="text-pine/90">
                Your seat and wish card have been removed from version {safeRound}. You will not
                receive or send a gift in this round.
              </Body>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  disabled={isBusy}
                  onClick={() => onIntent?.({ type: 'back-to-letters' })}
                >
                  Back to My letters
                </Button>
              </div>
            </>
          ) : null}

          {view.kind === 'revised-protected-unchanged' ? (
            <>
              <Body measure className="text-pine/90">
                {view.requiresAck && !view.ackCompleted
                  ? `Acknowledge round version ${safeRound} before continuing with your protected gift.`
                  : `Your protected assignment at stage "${view.stage}" carried forward unchanged into version ${safeRound}.`}
              </Body>
              <div className="flex flex-wrap gap-3">
                {view.requiresAck && !view.ackCompleted ? (
                  <Button
                    variant="primary"
                    disabled={isBusy && view.busyAction !== 'acknowledging-version'}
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
                ) : null}
                <Button
                  variant={view.requiresAck && !view.ackCompleted ? 'secondary' : 'primary'}
                  disabled={isBusy}
                  onClick={() =>
                    onIntent?.({
                      type: 'open-purchase-progress',
                      roomId: view.roomId,
                      roundVersion: safeRound,
                    })
                  }
                >
                  Open purchase progress
                </Button>
                <Button
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => onIntent?.({ type: 'back-to-letter', roomId: view.roomId })}
                >
                  View open letter
                </Button>
              </div>
            </>
          ) : null}

          {view.kind === 'revised-sealed' ? (
            <>
              <Body measure className="text-pine/90">
                {view.sealedHint ??
                  'Your updated letter is sealed so earlier details stay cleared until you open it privately.'}
              </Body>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  disabled={!view.canOpenLetter || (isBusy && view.busyAction !== 'opening-letter')}
                  busy={view.busyAction === 'opening-letter'}
                  busyLabel="Opening letter…"
                  onClick={() =>
                    onIntent?.({
                      type: 'open-revised-letter',
                      roomId: view.roomId,
                      roundVersion: safeRound,
                    })
                  }
                >
                  Open new sealed letter
                </Button>
                <Button
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => onIntent?.({ type: 'back-to-letters' })}
                >
                  Back to My letters
                </Button>
              </div>
            </>
          ) : null}

          {view.kind === 'protection-hold' ? (
            <>
              <Body measure className="text-pine/90">
                Shopping and new reveals stay paused until the round completes safely without
                exposing private exclusions or protected purchases.
              </Body>
              <div className="flex flex-wrap gap-3">
                {view.canRefresh !== false ? (
                  <Button
                    variant="primary"
                    disabled={isBusy && view.busyAction !== 'refreshing-status'}
                    busy={view.busyAction === 'refreshing-status'}
                    busyLabel="Checking status…"
                    onClick={() =>
                      onIntent?.({
                        type: 'refresh-round-status',
                        roomId: view.roomId,
                      })
                    }
                  >
                    Refresh round status
                  </Button>
                ) : null}
                <Button
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => onIntent?.({ type: 'back-to-letters' })}
                >
                  Back to My letters
                </Button>
              </div>
            </>
          ) : null}
        </section>
      </div>

      <ConfirmDialog
        open={exitDialogOpen}
        title="Leave this exchange round?"
        description="Leaving removes your seat and wish from this round and triggers a protected update for affected participants. You cannot undo this once submitted."
        confirmLabel="Confirm exit"
        cancelLabel="Stay in exchange"
        tone="wax"
        busy={view.busyAction === 'exiting-round'}
        busyLabel="Leaving exchange…"
        onConfirm={() => {
          setExitDialogOpen(false);
          onIntent?.({
            type: 'confirm-exit-round',
            roomId: view.roomId,
            roundVersion: safeRound,
          });
        }}
        onCancel={() => setExitDialogOpen(false)}
      />
    </LetterShell>
  );
}
