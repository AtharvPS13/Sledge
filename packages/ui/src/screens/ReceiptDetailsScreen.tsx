import { useState } from 'react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { ReceiptPanel } from '../components/ReceiptPanel';
import { Stamp } from '../components/Stamp';
import { SETTLEMENT_MODE_LABELS } from '../components/TermsStrip';
import { Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import {
  toFiniteWhole,
  type ReceiptDetailsIntent,
  type ReceiptDetailsView,
} from '../contracts/reveal';

export interface ReceiptDetailsScreenProps {
  view: ReceiptDetailsView;
  onIntent?: (intent: ReceiptDetailsIntent) => void;
}

/**
 * Screen 09 — Receipt details & verification metadata (§7, §11.1).
 * - Gated to opened assignments only (locked view never mounts receipt metadata)
 * - Displays network, round version, draw number, root prefix, and optional public record ref
 * - Guards local receipt export behind ConfirmDialog warning never to paste into public explorers
 */
export function ReceiptDetailsScreen({ view, onIntent }: ReceiptDetailsScreenProps) {
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  if (view.kind === 'locked') {
    return (
      <LetterShell
        brandSubtitle="Receipt details"
        headerActions={
          <>
            <Button
              variant="secondary"
              onClick={() => onIntent?.({ type: 'back-to-letter', roomId: view.roomId })}
            >
              Back to letter
            </Button>
            <Button variant="ghost" onClick={() => onIntent?.({ type: 'back-to-letters' })}>
              My letters
            </Button>
          </>
        }
      >
        <section aria-labelledby="receipt-locked-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="receipt-locked-heading">{view.roomTitle}</Display>
              {view.viewerAlias ? (
                <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
                  Seat: {view.viewerAlias}
                </Secondary>
              ) : null}
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <Notice tone="info" verb="Open letter first">
            {view.reason}
          </Notice>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              onClick={() => onIntent?.({ type: 'back-to-letter', roomId: view.roomId })}
            >
              Back to letter
            </Button>
            <Button variant="secondary" onClick={() => onIntent?.({ type: 'back-to-letters' })}>
              My letters
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  const isBusy = Boolean(view.busyAction);
  const safeRound = toFiniteWhole(view.roundVersion) ?? 1;
  const safeDraw =
    view.verification.kind === 'serverOnly'
      ? null
      : toFiniteWhole(view.verification.drawNumber);
  const settlementLabel = SETTLEMENT_MODE_LABELS[view.settlementMode];
  const canRetry = view.verification.kind !== 'serverOnly';

  return (
    <LetterShell
      brandSubtitle="Receipt details"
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
            variant="ghost"
            disabled={isBusy}
            onClick={() => onIntent?.({ type: 'back-to-letters' })}
          >
            My letters
          </Button>
        </>
      }
      aside={
        <section aria-labelledby="receipt-privacy-aside" className="sledge-fold flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="receipt-privacy-aside">
                Privacy note
              </Heading>
              <Secondary className="mt-1 text-pine/85">Local receipt safety</Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>
          <Body className="sledge-perforated pt-4 text-sm leading-5 text-pine/90">
            Your receipt proves round inclusion without exposing your match. Never paste an exported
            local receipt or salt into public explorers or group chats.
          </Body>
        </section>
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="receipt-room-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="receipt-room-heading">{view.roomTitle}</Display>
              <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
                Seat: {view.viewerAlias} · Version {safeRound}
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

        <ReceiptPanel
          verification={view.verification}
          roundVersion={safeRound}
          busyRetry={view.busyAction === 'retrying-check'}
          busyReport={view.busyAction === 'reporting-mismatch'}
          onRetryCheck={
            canRetry
              ? () =>
                  onIntent?.({
                    type: 'retry-receipt-check',
                    roomId: view.roomId,
                    roundVersion: safeRound,
                  })
              : undefined
          }
          onReportMismatch={
            view.verification.kind === 'mismatch'
              ? (drawNumber) =>
                  onIntent?.({
                    type: 'report-mismatch',
                    roomId: view.roomId,
                    roundVersion: safeRound,
                    drawNumber,
                  })
              : undefined
          }
        />

        <section aria-labelledby="receipt-metadata-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading as="h2" id="receipt-metadata-heading">
            Commitment metadata
          </Heading>

          <dl className="sledge-perforated grid grid-cols-1 gap-x-4 gap-y-3 pt-4 text-base leading-6 sm:grid-cols-2">
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm leading-5 text-pine/85">Commitment mode</dt>
              <dd className="font-medium text-pine">{settlementLabel}</dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="text-sm leading-5 text-pine/85">Network</dt>
              <dd className="font-medium text-pine">{view.networkLabel}</dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="text-sm leading-5 text-pine/85">Round version</dt>
              <dd className="tabular-nums font-medium text-pine">Version {safeRound}</dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="text-sm leading-5 text-pine/85">Draw number</dt>
              <dd className="tabular-nums font-medium text-pine">
                {view.verification.kind === 'serverOnly'
                  ? 'Server-only exchange'
                  : safeDraw !== null
                    ? `Draw ${safeDraw}`
                    : 'Not yet assigned'}
              </dd>
            </div>

            {view.rootPrefix ? (
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <dt className="text-sm leading-5 text-pine/85">Root prefix</dt>
                <dd>
                  <code translate="no" className="font-mono text-sm text-pine break-all">
                    {view.rootPrefix}
                  </code>
                </dd>
              </div>
            ) : null}

            {view.publicRecordRef ? (
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <dt className="text-sm leading-5 text-pine/85">Public record reference</dt>
                <dd>
                  <code translate="no" className="font-mono text-sm text-pine break-all">
                    {view.publicRecordRef}
                  </code>
                </dd>
              </div>
            ) : null}

            {view.checkedAtIso ? (
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <dt className="text-sm leading-5 text-pine/85">Last checked</dt>
                <dd className="text-pine">
                  <DateLine value={view.checkedAtIso} includeTime />
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="sledge-perforated flex flex-wrap gap-3 pt-4">
            {view.publicRecordRef ? (
              <Button
                variant="secondary"
                disabled={isBusy}
                onClick={() =>
                  onIntent?.({
                    type: 'open-public-record',
                    roomId: view.roomId,
                    roundVersion: safeRound,
                    publicRecordRef: view.publicRecordRef!,
                  })
                }
              >
                Inspect public record
              </Button>
            ) : null}

            {view.localExportAvailable ? (
              <Button
                variant="secondary"
                disabled={isBusy && view.busyAction !== 'exporting-receipt'}
                busy={view.busyAction === 'exporting-receipt'}
                busyLabel="Exporting…"
                onClick={() => setExportDialogOpen(true)}
              >
                Export local receipt
              </Button>
            ) : null}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={exportDialogOpen}
        title="Export local receipt?"
        description="Save this receipt only for your own records. Never paste your local receipt or salt into public block explorers, group chats, or third-party verifier pages."
        confirmLabel="Export local receipt"
        cancelLabel="Cancel export"
        tone="wax"
        busy={view.busyAction === 'exporting-receipt'}
        busyLabel="Exporting…"
        onConfirm={() => {
          setExportDialogOpen(false);
          onIntent?.({
            type: 'export-local-receipt',
            roomId: view.roomId,
            roundVersion: safeRound,
          });
        }}
        onCancel={() => setExportDialogOpen(false)}
      />
    </LetterShell>
  );
}
