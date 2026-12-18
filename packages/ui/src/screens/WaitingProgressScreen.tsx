import { useState } from 'react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { ReadyList } from '../components/ReadyList';
import { Stamp } from '../components/Stamp';
import { TermsStrip } from '../components/TermsStrip';
import { Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import type {
  WaitingProgressIntent,
  WaitingProgressView,
} from '../contracts/wishWait';

export interface WaitingProgressScreenProps {
  view: WaitingProgressView;
  onIntent?: (intent: WaitingProgressIntent) => void;
}

function normalizeCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

/**
 * Screen 07 — Waiting room & draw progress (§7, §10, §11.3).
 * Supports RoomVM aggregate summary (participant) and HostVM full ReadyList (host),
 * neutral infeasible & forced-match privacy hold, deadline notice, and pre-draw exit confirmations.
 */
export function WaitingProgressScreen({ view, onIntent }: WaitingProgressScreenProps) {
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [endRoomDialogOpen, setEndRoomDialogOpen] = useState(false);

  if (view.kind === 'retry-error') {
    return (
      <LetterShell
        brandSubtitle="Waiting room"
        headerActions={
          <Button
            variant="ghost"
            disabled={view.busy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            Back to My letters
          </Button>
        }
      >
        <section aria-labelledby="waiting-error-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="waiting-error-heading">{view.headline}</Display>
          <Notice tone="warning" verb="Check">
            {view.message}
          </Notice>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              busy={view.busy}
              busyLabel="Retrying…"
              onClick={() => onIntent?.({ type: 'retry-waiting-status', roomId: view.roomId })}
            >
              {view.retryLabel ?? 'Retry loading status'}
            </Button>
            <Button
              variant="secondary"
              disabled={view.busy}
              onClick={() => onIntent?.({ type: 'back-to-letters' })}
            >
              Back to My letters
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  const isHost = view.viewerRole === 'playing-host' || view.viewerRole === 'non-playing-host';
  const hasParticipantSeat =
    view.viewerRole === 'playing-host' || view.viewerRole === 'participant';
  const isBusy = Boolean(view.busyAction);
  const safeActiveCount = normalizeCount(view.summary.activeCount);
  const rawReadyCount = normalizeCount(view.summary.readyCount);
  const safeReadyCount = safeActiveCount > 0 ? Math.min(safeActiveCount, rawReadyCount) : rawReadyCount;

  const showHostRoster = isHost && Array.isArray(view.roster);

  return (
    <LetterShell
      brandSubtitle="Waiting room"
      headerActions={
        <>
          <Button
            variant="ghost"
            disabled={isBusy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            My letters
          </Button>
          {isHost && view.kind !== 'sealing' ? (
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() => onIntent?.({ type: 'manage-host-room', roomId: view.roomId })}
            >
              Manage host room
            </Button>
          ) : null}
        </>
      }
      aside={
        <section aria-labelledby="waiting-terms-aside" className="sledge-fold flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="waiting-terms-aside">
                Room terms
              </Heading>
              <Secondary className="mt-1 text-pine/85">
                {view.admissionsFrozen ? 'Admissions frozen' : 'Open for joins'}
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
        <section aria-labelledby="waiting-room-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="waiting-room-heading">{view.terms.title}</Display>
              <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
                {view.viewerRole === 'non-playing-host'
                  ? 'Non-playing host · Organiser view'
                  : view.viewerRole === 'playing-host'
                    ? `Playing host${view.viewerAlias ? ` · Seat: ${view.viewerAlias}` : ''}`
                    : `Participant${view.viewerAlias ? ` · Seat: ${view.viewerAlias}` : ''}`}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <div className="sledge-perforated flex flex-wrap items-baseline justify-between gap-2 pt-4">
            <span className="text-sm leading-5 text-pine/85">
              Join &amp; wish cutoff:{' '}
              <DateLine value={view.terms.joinByIso} includeTime className="font-medium text-pine" />
            </span>
            <span className="tabular-nums rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold text-pine">
              {safeReadyCount} of {safeActiveCount} ready
            </span>
          </div>

          {view.statusNotice ? (
            <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
              {view.statusNotice.text}
            </Notice>
          ) : null}

          {view.kind === 'waiting' && view.deadlineReached ? (
            <Notice tone="warning" verb="Cutoff passed">
              The join and wish cutoff has passed. Unready friends remain on the roster until the
              host runs the draw or closes this round.
            </Notice>
          ) : null}

          {view.kind === 'sealing' ? (
            <Notice tone="protected" verb="Sealing">
              <strong className="font-semibold">{view.stageLabel}</strong> {view.stageDetail}
              {view.commitmentLabel ? ` (${view.commitmentLabel})` : ''}
            </Notice>
          ) : null}

          {view.kind === 'infeasible' ? (
            <Notice tone="warning" verb="No valid draw">
              <strong className="font-semibold">{view.headline}</strong> {view.neutralReason}{' '}
              {view.guidance}
            </Notice>
          ) : null}

          {view.kind === 'forced-hold' ? (
            <Notice tone="hold" verb="Privacy hold">
              <strong className="font-semibold">{view.headline}</strong> {view.holdReason}{' '}
              {view.guidance}
            </Notice>
          ) : null}
        </section>

        {showHostRoster ? (
          <ReadyList entries={view.roster!} hostMode={view.hostMode} />
        ) : (
          <section aria-labelledby="room-readiness-heading" className="sledge-fold flex flex-col gap-3 p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Heading as="h2" id="room-readiness-heading">
                Room readiness
              </Heading>
              <span className="tabular-nums rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold text-pine">
                {safeReadyCount} of {safeActiveCount} ready
              </span>
            </div>
            <Body measure className="text-pine/90">
              {view.kind === 'waiting' && view.progressSummary
                ? view.progressSummary
                : 'Aggregate room readiness is shown here without exposing individual wishes, exclusions, or member emails.'}
            </Body>
          </section>
        )}

        <section aria-labelledby="waiting-actions-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading as="h2" id="waiting-actions-heading">
            {view.kind === 'sealing' ? 'Publishing status' : 'Next actions'}
          </Heading>

          {view.kind === 'sealing' ? (
            <>
              <Body measure className="text-pine/90">
                Wishes and exclusions are sealed while Sledge publishes the draw commitment. Actions
                resume once letters are ready to open.
              </Body>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  disabled={isBusy && view.busyAction !== 'refreshing-status'}
                  busy={view.busyAction === 'refreshing-status'}
                  busyLabel="Checking status…"
                  onClick={() =>
                    onIntent?.({ type: 'refresh-waiting-status', roomId: view.roomId })
                  }
                >
                  Refresh status
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-3">
              {hasParticipantSeat ? (
                <Button
                  variant={isHost ? 'secondary' : 'primary'}
                  disabled={isBusy}
                  onClick={() =>
                    onIntent?.({ type: 'edit-wish-and-veto', roomId: view.roomId })
                  }
                >
                  Edit wishes &amp; exclusions
                </Button>
              ) : null}

              {isHost && view.kind === 'waiting' && view.canRunDraw ? (
                <Button
                  variant="wax"
                  disabled={isBusy && view.busyAction !== 'running-draw'}
                  busy={view.busyAction === 'running-draw'}
                  busyLabel="Running draw…"
                  onClick={() => onIntent?.({ type: 'run-draw', roomId: view.roomId })}
                >
                  Run gift draw
                </Button>
              ) : null}

              {isHost && (view.kind === 'infeasible' || view.kind === 'forced-hold') ? (
                <Button
                  variant="primary"
                  disabled={isBusy && view.busyAction !== 'reopening-editing'}
                  busy={view.busyAction === 'reopening-editing'}
                  busyLabel="Reopening…"
                  onClick={() =>
                    onIntent?.({ type: 'reopen-wish-editing', roomId: view.roomId })
                  }
                >
                  Reopen wish editing
                </Button>
              ) : null}

              <Button
                variant="secondary"
                disabled={isBusy && view.busyAction !== 'refreshing-status'}
                busy={view.busyAction === 'refreshing-status'}
                busyLabel="Checking status…"
                onClick={() =>
                  onIntent?.({ type: 'refresh-waiting-status', roomId: view.roomId })
                }
              >
                Refresh status
              </Button>

              {view.viewerRole === 'participant' ? (
                <Button
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => setLeaveDialogOpen(true)}
                >
                  Leave room
                </Button>
              ) : null}

              {isHost ? (
                <Button
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => setEndRoomDialogOpen(true)}
                >
                  End room incomplete
                </Button>
              ) : null}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={leaveDialogOpen}
        title="Leave this exchange room?"
        description="Leaving before the draw removes your seat, wish card, and exclusions from this round."
        confirmLabel="Leave room"
        cancelLabel="Stay in room"
        tone="wax"
        busy={view.busyAction === 'leaving-room'}
        busyLabel="Leaving…"
        onConfirm={() => {
          setLeaveDialogOpen(false);
          onIntent?.({ type: 'leave-room', roomId: view.roomId });
        }}
        onCancel={() => setLeaveDialogOpen(false)}
      />

      <ConfirmDialog
        open={endRoomDialogOpen}
        title="End this room incomplete?"
        description="Ending the room incomplete cancels this exchange round without running a gift draw."
        confirmLabel="End room incomplete"
        cancelLabel="Keep room active"
        tone="wax"
        busy={view.busyAction === 'ending-room'}
        busyLabel="Ending room…"
        onConfirm={() => {
          setEndRoomDialogOpen(false);
          onIntent?.({ type: 'end-room-incomplete', roomId: view.roomId });
        }}
        onCancel={() => setEndRoomDialogOpen(false)}
      />
    </LetterShell>
  );
}
