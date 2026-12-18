import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { ReportSheet } from '../components/ReportSheet';
import { Stamp } from '../components/Stamp';
import { Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import {
  toFiniteCount,
  type SafetyIntent,
  type SafetySectionFocus,
  type SafetySurfacesView,
} from '../contracts/safety';

export interface SafetySurfacesScreenProps {
  view: SafetySurfacesView;
  onIntent?: (intent: SafetyIntent) => void;
}

function formatRoomCountLabel(count: number): string {
  return count === 1 ? '1 active room' : `${count} active rooms`;
}

function sectionHighlightClass(
  activeFocus: SafetySectionFocus | undefined,
  section: SafetySectionFocus,
): string {
  return activeFocus === section
    ? 'sledge-fold border-2 border-pine p-5 sm:p-6'
    : 'sledge-fold p-5 sm:p-6';
}

/**
 * Screen 13 — Safety, privacy, account deletion & help surfaces (§7, #30).
 * - Account & verified inbox summary (active views only)
 * - Plain-language privacy promises (immutable public receipts; no address/phone/wallet collection)
 * - Account deletion: eligible (+ ConfirmDialog), blocked by active rooms, retry-error, and signed-out deleted confirmation
 * - Scannable Help Q&A and accessible ReportSheet trigger/panel/dialog
 */
export function SafetySurfacesScreen({ view, onIntent }: SafetySurfacesScreenProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const reportTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (view.kind === 'safety-deleted' || view.deletion.kind !== 'eligible') {
      setDeleteDialogOpen(false);
    }
  }, [view]);

  if (view.kind === 'safety-deleted') {
    return (
      <LetterShell
        brandSubtitle="Account deleted"
        aside={
          <section aria-labelledby="deleted-aside-heading" className="sledge-fold flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Heading as="h2" id="deleted-aside-heading">
                  Session ended
                </Heading>
                <Secondary className="mt-1 text-pine/85">
                  Signed out on this device.
                </Secondary>
              </div>
              <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
            </div>
            <div className="sledge-perforated pt-4">
              <Body className="text-sm leading-5 text-pine/85">
                Any public round receipts already recorded remain immutable, with no link to your inbox or personal contact details.
              </Body>
            </div>
          </section>
        }
      >
        <div className="flex flex-col gap-6">
          <section aria-labelledby="safety-deleted-heading" className="sledge-fold flex flex-col gap-4 p-6">
            <Display id="safety-deleted-heading">{view.deletion.headline}</Display>

            <Notice tone="protected" verb="Signed out">
              {view.deletion.confirmationMessage}
            </Notice>

            {view.deletion.deletedAtIso ? (
              <Secondary className="text-pine/85">
                <DateLine value={view.deletion.deletedAtIso} includeTime prefix="Completed" />
              </Secondary>
            ) : null}

            <div className="sledge-perforated flex flex-wrap gap-3 pt-4">
              <Button variant="primary" onClick={() => onIntent?.({ type: 'return-to-welcome' })}>
                Return to welcome
              </Button>
            </div>
          </section>

          {view.privacyPromises && view.privacyPromises.length > 0 ? (
            <section aria-labelledby="deleted-privacy-heading" className="sledge-fold flex flex-col gap-3 p-5 sm:p-6">
              <Heading as="h2" id="deleted-privacy-heading">
                What stays true after deletion
              </Heading>
              <ul className="flex flex-col gap-3">
                {view.privacyPromises.map((promise) => (
                  <li key={promise.id} className="sledge-perforated pt-3 first:border-t-0 first:pt-0">
                    <p className="text-base leading-6 font-semibold text-pine">{promise.title}</p>
                    <Body className="mt-0.5 text-pine/90">{promise.summary}</Body>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </LetterShell>
    );
  }

  const isBusy = Boolean(view.busyAction);
  const safeAccountActiveRooms = toFiniteCount(view.account.activeRoomCount, 0);
  const safeDeletionActiveRooms = toFiniteCount(view.deletion.activeRoomCount, 0);

  return (
    <LetterShell
      brandSubtitle="Safety & account"
      headerActions={
        <>
          <Button
            variant="ghost"
            disabled={isBusy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            My letters
          </Button>
          <Button
            variant="secondary"
            busy={view.busyAction === 'signing-out'}
            disabled={isBusy && view.busyAction !== 'signing-out'}
            busyLabel="Signing out…"
            onClick={() => onIntent?.({ type: 'sign-out' })}
          >
            Sign out
          </Button>
        </>
      }
      aside={
        <section aria-labelledby="safety-aside-heading" className="sledge-fold flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="safety-aside-heading">
                Data held
              </Heading>
              <Secondary className="mt-1 tabular-nums text-pine/85">
                {formatRoomCountLabel(safeAccountActiveRooms)}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>
          <div className="sledge-perforated flex flex-col gap-2 pt-4">
            <p className="text-sm leading-5 font-semibold text-pine">Never collected</p>
            <Body className="text-sm leading-5 text-pine/85">
              Mailing addresses, phone numbers, payment cards, and wallet keys are never asked for or stored.
            </Body>
          </div>
        </section>
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="safety-screen-heading" className={sectionHighlightClass(view.highlightedSection, 'overview')}>
          <div className="flex flex-col gap-4">
            <Display id="safety-screen-heading">Safety, privacy &amp; account</Display>

            {view.statusNotice ? (
              <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
                {view.statusNotice.text}
              </Notice>
            ) : null}

            <dl className="sledge-perforated grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3">
              <div className="min-w-0">
                <dt className="text-sm leading-5 text-pine/80">Display alias</dt>
                <dd className="break-words [overflow-wrap:anywhere] text-base leading-6 font-semibold text-pine">
                  {view.account.displayAlias}
                </dd>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <dt className="text-sm leading-5 text-pine/80">Verified inbox</dt>
                <dd
                  translate="no"
                  className="break-words [overflow-wrap:anywhere] text-base leading-6 font-medium text-pine"
                >
                  {view.account.inboxLabel}
                </dd>
              </div>
              <div className="min-w-0 sm:col-span-3">
                <dt className="text-sm leading-5 text-pine/80">Room status</dt>
                <dd className="text-base leading-6 font-medium tabular-nums text-pine">
                  {formatRoomCountLabel(safeAccountActiveRooms)}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section
          id="safety-privacy"
          aria-labelledby="safety-privacy-heading"
          className={sectionHighlightClass(view.highlightedSection, 'privacy')}
        >
          <div className="flex flex-col gap-3">
            <Heading as="h2" id="safety-privacy-heading">
              Privacy promises
            </Heading>
            <ul className="flex flex-col gap-3">
              {view.privacyPromises.map((promise) => (
                <li key={promise.id} className="sledge-perforated pt-3 first:border-t-0 first:pt-0">
                  <p className="text-base leading-6 font-semibold text-pine">{promise.title}</p>
                  <Body className="mt-0.5 text-pine/90">{promise.summary}</Body>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="safety-report"
          aria-labelledby="safety-report-heading"
          className={sectionHighlightClass(view.highlightedSection, 'report')}
        >
          <div className="flex flex-col gap-4">
            <div>
              <Heading as="h2" id="safety-report-heading">
                Report an issue
              </Heading>
              <Body className="mt-1 text-pine/90">
                Flag a receipt mismatch, unwanted invite, or privacy concern. Reports never reveal your room&apos;s secret draw.
              </Body>
            </div>

            {view.reportSheet.kind === 'closed' || view.reportSheet.presentation === 'dialog' ? (
              <div
                ref={(node) => {
                  reportTriggerRef.current = node?.querySelector('button') ?? null;
                }}
                className="flex flex-wrap gap-3"
              >
                <Button
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => onIntent?.({ type: 'open-report-sheet' })}
                >
                  {view.reportSheet.kind === 'closed'
                    ? (view.reportSheet.triggerLabel ?? 'Report an issue')
                    : 'Open report sheet'}
                </Button>
              </div>
            ) : null}

            <ReportSheet
              state={view.reportSheet}
              returnFocusRef={reportTriggerRef}
              onClose={() => onIntent?.({ type: 'close-report-sheet' })}
              onSubmit={(payload) =>
                onIntent?.({
                  type: 'submit-report',
                  category: payload.category,
                  summary: payload.summary,
                  ...(payload.roomContextLabel ? { roomContextLabel: payload.roomContextLabel } : {}),
                })
              }
            />
          </div>
        </section>

        <section
          key={view.deletion.kind}
          id="safety-deletion"
          aria-labelledby="safety-deletion-heading"
          className={sectionHighlightClass(view.highlightedSection, 'deletion')}
        >
          <div className="flex flex-col gap-4">
            <Heading as="h2" id="safety-deletion-heading">
              Account deletion
            </Heading>

            {view.deletion.kind === 'eligible' ? (
              <>
                <p className="text-base leading-6 font-semibold text-pine">
                  {view.deletion.headline}
                </p>
                <Body className="text-pine/90">{view.deletion.explanation}</Body>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="wax"
                    busy={view.busyAction === 'deleting-account'}
                    disabled={isBusy && view.busyAction !== 'deleting-account'}
                    busyLabel="Deleting account…"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    Delete account
                  </Button>
                </div>

                <ConfirmDialog
                  open={deleteDialogOpen}
                  tone="wax"
                  title={view.deletion.confirmTitle}
                  description={view.deletion.confirmDescription}
                  confirmLabel={view.deletion.confirmLabel}
                  cancelLabel="Keep account"
                  busy={view.busyAction === 'deleting-account'}
                  busyLabel="Deleting account…"
                  onCancel={() => setDeleteDialogOpen(false)}
                  onConfirm={() => {
                    setDeleteDialogOpen(false);
                    onIntent?.({ type: 'confirm-delete-account' });
                  }}
                />
              </>
            ) : view.deletion.kind === 'blocked' ? (
              <>
                <Notice tone="hold" verb="Deletion blocked">
                  {view.deletion.blockedReason} ({formatRoomCountLabel(safeDeletionActiveRooms)})
                </Notice>
                <Body className="text-pine/90">{view.deletion.guidance}</Body>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    disabled={isBusy}
                    onClick={() => onIntent?.({ type: 'open-active-rooms' })}
                  >
                    View active rooms
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Notice tone="warning" verb={view.deletion.headline}>
                  {view.deletion.message}
                </Notice>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="wax"
                    busy={view.busyAction === 'deleting-account'}
                    disabled={isBusy && view.busyAction !== 'deleting-account'}
                    busyLabel="Retrying deletion…"
                    onClick={() => onIntent?.({ type: 'retry-delete-account' })}
                  >
                    {view.deletion.retryLabel ?? 'Retry account deletion'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </section>

        <section
          id="safety-help"
          aria-labelledby="safety-help-heading"
          className={sectionHighlightClass(view.highlightedSection, 'help')}
        >
          <div className="flex flex-col gap-3">
            <Heading as="h2" id="safety-help-heading">
              Help &amp; quick answers
            </Heading>
            <dl className="flex flex-col gap-3">
              {view.helpTopics.map((topic) => (
                <div key={topic.id} className="sledge-perforated pt-3 first:border-t-0 first:pt-0">
                  <dt className="text-base leading-6 font-semibold text-pine">{topic.question}</dt>
                  <dd className="mt-1 text-base leading-6 text-pine/90">{topic.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
    </LetterShell>
  );
}
