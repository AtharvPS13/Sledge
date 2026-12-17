import { useId, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextField } from '../components/Fields';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { ReadyList } from '../components/ReadyList';
import { Stamp } from '../components/Stamp';
import { TermsStrip } from '../components/TermsStrip';
import { Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import type {
  HostRoomActiveView,
  HostRoomIntent,
  HostRoomView,
} from '../contracts/rooms';

export interface HostRoomScreenProps {
  view: HostRoomView;
  onIntent?: (intent: HostRoomIntent) => void;
}

function normalizePositiveInt(value: number, fallback: number, min = 0): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.floor(value));
}

function isPlausibleEmail(value: string): boolean {
  const trimmed = value.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return false;
  const domain = trimmed.slice(atIndex + 1);
  return domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.');
}

function HostPrivacyAside({
  view,
  onEditTerms,
  disableActions,
}: {
  view: HostRoomActiveView;
  onEditTerms: () => void;
  disableActions: boolean;
}) {
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="host-terms-aside" className="sledge-fold flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Heading as="h2" id="host-terms-aside">
              Room terms
            </Heading>
            <Secondary className="mt-1 text-pine/85">
              {view.admissionsFrozen ? 'Admissions frozen' : 'Open for invites'}
            </Secondary>
          </div>
          <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
        </div>

        <div className="sledge-perforated pt-4">
          <TermsStrip terms={view.terms} />
        </div>

        <div className="sledge-perforated flex flex-wrap gap-2 pt-4">
          <Button variant="secondary" disabled={disableActions} onClick={onEditTerms}>
            Edit terms
          </Button>
        </div>
      </section>

      <section aria-labelledby="host-privacy-aside" className="sledge-fold flex flex-col gap-3 p-5">
        <Heading as="h2" id="host-privacy-aside">
          Host privacy wall
        </Heading>
        <ul className="sledge-perforated flex flex-col gap-2 pt-3 text-sm leading-5 text-pine/90">
          <li>You see readiness status and unused/revoked invite records only.</li>
          <li>Wish notes, vetoes, and final recipient matches never appear on host screens.</li>
          <li>Invite links are email-bound and issued as one-time shares.</li>
        </ul>
      </section>
    </div>
  );
}

function HostLoadingSkeleton({ skeletonCount = 2 }: { skeletonCount?: number }) {
  const safeCount = Math.min(4, Math.max(1, normalizePositiveInt(skeletonCount, 2, 1)));

  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div role="status" aria-live="polite" className="sledge-fold flex flex-col gap-3 p-6">
        <Display>Host room</Display>
        <Secondary className="text-pine/85">Loading host room readiness…</Secondary>
      </div>
      <div aria-hidden="true" className="flex flex-col gap-4">
        {Array.from({ length: safeCount }, (_, index) => (
          <div key={index} className="sledge-fold flex min-h-32 flex-col gap-3 p-6">
            <div className="h-6 w-48 max-w-full rounded-[8px] bg-mist/80 motion-safe:animate-pulse" />
            <div className="h-12 w-full rounded-[12px] bg-mist/60 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Screen 04 — Host room management (invite tray, ReadyList, freeze admissions, draw CTA).
 * Never uses navigator.clipboard; copy failures render via prop-driven manual fallback box.
 * Never renders matched recipients, draw maps, wish cards, or private vetoes.
 */
export function HostRoomScreen({ view, onIntent }: HostRoomScreenProps) {
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [freezeDialogOpen, setFreezeDialogOpen] = useState(false);
  const manualLinkInputId = useId();

  if (view.kind === 'loading') {
    return (
      <LetterShell brandSubtitle="Host room">
        <HostLoadingSkeleton skeletonCount={view.skeletonCount} />
      </LetterShell>
    );
  }

  if (view.kind === 'error') {
    return (
      <LetterShell
        brandSubtitle="Host room"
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
        <section aria-labelledby="host-error-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="host-error-heading">{view.headline}</Display>
          <Notice tone="warning" verb="Check">
            {view.message}
          </Notice>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              busy={view.busy}
              busyLabel="Retrying…"
              onClick={() => onIntent?.({ type: 'retry-host-room' })}
            >
              {view.retryLabel ?? 'Retry loading room'}
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  const isAnyBusy = Boolean(view.busyAction);
  const minRequired = normalizePositiveInt(view.minParticipantsForDraw, 3, 2);
  const readyCount = view.roster.filter((entry) => entry.readyStatus === 'ready').length;
  const totalCount = view.roster.length;
  const allReady = totalCount > 0 && readyCount === totalCount;
  const enoughParticipants = totalCount >= minRequired;
  const canRunDraw = view.admissionsFrozen && enoughParticipants && allReady;

  const drawLockReason = !view.admissionsFrozen
    ? 'Freeze admissions first so the participant roster is locked before the draw.'
    : !enoughParticipants
      ? `At least ${minRequired} joined participants are needed before running the draw.`
      : !allReady
        ? 'Wait until every joined participant shows Ready before running the draw.'
        : null;

  const handleInviteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isAnyBusy || view.admissionsFrozen) return;

    const trimmed = inviteeEmail.trim();
    if (!isPlausibleEmail(trimmed)) {
      setEmailError('Enter a valid email address for this email-bound invite.');
      return;
    }

    setEmailError(undefined);
    onIntent?.({
      type: 'create-invite',
      roomId: view.roomId,
      inviteeEmail: trimmed,
    });
    setInviteeEmail('');
  };

  return (
    <LetterShell
      brandSubtitle="Host room"
      headerActions={
        <>
          <Button
            variant="ghost"
            disabled={isAnyBusy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            My letters
          </Button>
          <Button
            variant="secondary"
            disabled={isAnyBusy}
            onClick={() => onIntent?.({ type: 'edit-terms', roomId: view.roomId })}
          >
            Edit terms
          </Button>
        </>
      }
      aside={
        <HostPrivacyAside
          view={view}
          disableActions={isAnyBusy}
          onEditTerms={() => onIntent?.({ type: 'edit-terms', roomId: view.roomId })}
        />
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="host-room-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="host-room-heading">{view.terms.title}</Display>
              <Secondary className="mt-1 break-words text-pine/85">
                {view.hostMode === 'playing-host'
                  ? `Playing host${view.hostAlias ? ` · Seat: ${view.hostAlias}` : ''}`
                  : 'Non-playing host · Organiser only (no draw seat)'}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          {view.statusNotice ? (
            <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
              {view.statusNotice.text}
            </Notice>
          ) : null}

          {view.admissionsFrozen ? (
            <Notice tone="protected" verb="Locked">
              Admissions are frozen. New invites cannot be accepted while locked.
            </Notice>
          ) : null}
        </section>

        <section aria-labelledby="invite-tray-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <div>
            <Heading as="h2" id="invite-tray-heading">
              Host invite tray
            </Heading>
            <Secondary className="mt-1 text-pine/85">
              Invites are bound to the recipient’s verified inbox email. Fresh links can be shared
              once or revoked below.
            </Secondary>
          </div>

          {view.copyFallback ? (
            <div
              role="region"
              aria-label="Manual invite link copy fallback"
              className="flex flex-col gap-3 rounded-[12px] border-2 border-wax bg-paper p-4"
            >
              <Notice tone="warning" verb="Manual copy">
                {view.copyFallback.reason}
              </Notice>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={manualLinkInputId} className="text-sm leading-5 font-medium text-pine">
                  Select and copy this one-time invite link manually
                </label>
                <input
                  id={manualLinkInputId}
                  type="text"
                  readOnly
                  value={view.copyFallback.shareUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-h-12 w-full rounded-[12px] border-2 border-pine/40 bg-mist/40 px-3.5 py-2.5 text-sm leading-5 font-medium text-pine select-all"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  disabled={isAnyBusy}
                  onClick={() =>
                    onIntent?.({
                      type: 'dismiss-copy-fallback',
                      roomId: view.roomId,
                      inviteId: view.copyFallback!.inviteId,
                    })
                  }
                >
                  Dismiss copy box
                </Button>
              </div>
            </div>
          ) : null}

          <form noValidate onSubmit={handleInviteSubmit} className="sledge-perforated flex flex-col gap-4 pt-4">
            <TextField
              name="invitee-email"
              label="Friend’s inbox email"
              type="email"
              inputMode="email"
              spellCheck={false}
              disabled={view.admissionsFrozen || isAnyBusy}
              value={inviteeEmail}
              onChange={(event) => {
                setInviteeEmail(event.target.value);
                if (emailError) setEmailError(undefined);
              }}
              placeholder="e.g. friend@sledge.example…"
              audience={{
                audience: 'host',
                text: 'Used only to bind and deliver this invite; never shown to other members.',
              }}
              error={emailError}
            />

            <div className="flex flex-wrap gap-3">
              <Button
                type="submit"
                variant="primary"
                disabled={view.admissionsFrozen || isAnyBusy}
                busy={view.busyAction === 'creating-invite'}
                busyLabel="Creating invite…"
              >
                Send email invite
              </Button>
            </div>
          </form>

          <div className="sledge-perforated flex flex-col gap-3 pt-4">
            <Heading as="h3">Issued invites</Heading>

            {view.invites.length === 0 ? (
              <Secondary className="text-pine/85">
                No invite links issued yet. Send an email-bound invite above when ready.
              </Secondary>
            ) : (
              <ul aria-label="Host invites" className="flex flex-col gap-3">
                {view.invites.map((invite) => {
                  const isRevoked = invite.status === 'revoked';
                  return (
                    <li
                      key={invite.inviteId}
                      className="flex flex-col gap-3 rounded-[12px] border border-pine/25 bg-paper p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold break-words text-pine">{invite.label}</p>
                          <Secondary className="mt-0.5 text-pine/85">
                            Created <DateLine value={invite.createdAtIso} includeTime /> · Expires{' '}
                            <DateLine value={invite.expiresAtIso} includeTime />
                          </Secondary>
                          {isRevoked && invite.revokedAtIso ? (
                            <Secondary className="mt-0.5 text-wax">
                              Revoked <DateLine value={invite.revokedAtIso} includeTime />
                            </Secondary>
                          ) : null}
                        </div>

                        <span
                          className={[
                            'inline-flex shrink-0 rounded-[8px] border px-2.5 py-1 text-sm leading-5 font-medium',
                            isRevoked
                              ? 'border-wax bg-paper text-wax'
                              : 'border-pine/30 bg-mist text-pine',
                          ].join(' ')}
                        >
                          {isRevoked ? 'Revoked' : 'Unused'}
                        </span>
                      </div>

                      {!isRevoked ? (
                        <div className="flex flex-wrap items-center gap-3">
                          {invite.shareUrl ? (
                            <Button
                              variant="secondary"
                              disabled={isAnyBusy}
                              onClick={() =>
                                onIntent?.({
                                  type: 'request-copy-invite',
                                  roomId: view.roomId,
                                  inviteId: invite.inviteId,
                                  shareUrl: invite.shareUrl!,
                                })
                              }
                            >
                              Copy invite link
                            </Button>
                          ) : (
                            <Secondary className="text-pine/85">
                              One-time link already issued; revoke to replace.
                            </Secondary>
                          )}

                          <Button
                            variant="ghost"
                            disabled={isAnyBusy}
                            busy={view.busyAction === 'revoking-invite'}
                            busyLabel="Revoking…"
                            onClick={() =>
                              onIntent?.({
                                type: 'revoke-invite',
                                roomId: view.roomId,
                                inviteId: invite.inviteId,
                              })
                            }
                          >
                            Revoke
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <ReadyList entries={view.roster} hostMode={view.hostMode} />

        <section aria-labelledby="draw-controls-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading as="h2" id="draw-controls-heading">
            Admissions &amp; gift draw
          </Heading>

          {drawLockReason ? (
            <Body measure className="text-pine/90">
              {drawLockReason}
            </Body>
          ) : (
            <Notice tone="info" verb="Draw ready">
              All {totalCount} participants are ready and admissions are frozen. You can run the
              draw now.
            </Notice>
          )}

          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              disabled={view.admissionsFrozen || isAnyBusy}
              busy={view.busyAction === 'freezing-admissions'}
              busyLabel="Freezing admissions…"
              onClick={() => setFreezeDialogOpen(true)}
            >
              {view.admissionsFrozen ? 'Admissions frozen' : 'Freeze admissions'}
            </Button>

            <Button
              variant="wax"
              disabled={!canRunDraw || (isAnyBusy && view.busyAction !== 'running-draw')}
              busy={view.busyAction === 'running-draw'}
              busyLabel="Running draw…"
              onClick={() => onIntent?.({ type: 'run-draw', roomId: view.roomId })}
            >
              Run gift draw
            </Button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={freezeDialogOpen}
        title="Freeze room admissions?"
        description="Freezing admissions locks the roster so no more pending invites can join before the draw."
        confirmLabel="Freeze admissions"
        cancelLabel="Keep room open"
        tone="primary"
        busy={view.busyAction === 'freezing-admissions'}
        busyLabel="Freezing admissions…"
        onConfirm={() => {
          setFreezeDialogOpen(false);
          onIntent?.({ type: 'freeze-admissions', roomId: view.roomId });
        }}
        onCancel={() => setFreezeDialogOpen(false)}
      />
    </LetterShell>
  );
}
