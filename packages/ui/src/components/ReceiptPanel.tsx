import { useId } from 'react';
import { Button } from './Button';
import { Notice } from './Notice';
import { Heading, Secondary } from './Typography';
import { toFiniteWhole, type Verification } from '../contracts/reveal';

export interface ReceiptPanelProps {
  verification: Verification;
  roundVersion?: number;
  heading?: string;
  headingAs?: 'h2' | 'h3' | 'h4';
  busyRetry?: boolean;
  busyReport?: boolean;
  onRetryCheck?: () => void;
  onInspectDetails?: () => void;
  onReportMismatch?: (drawNumber?: number) => void;
  className?: string;
}

/**
 * §7 ReceiptPanel rendering all 6 Verification states with icon + verb + factual text.
 * - Never claims "fair" or "gift guaranteed" on included receipts
 * - States "No public receipt for this exchange" for serverOnly
 * - Hides/omits purchase controls on historical, checking, unavailable, and mismatch
 * - Exposes a report action on mismatch
 */
export function ReceiptPanel({
  verification,
  roundVersion,
  heading = 'Draw receipt',
  headingAs = 'h2',
  busyRetry = false,
  busyReport = false,
  onRetryCheck,
  onInspectDetails,
  onReportMismatch,
  className = '',
}: ReceiptPanelProps) {
  const headingId = useId();
  const safeRound = toFiniteWhole(roundVersion);

  const renderNotice = () => {
    switch (verification.kind) {
      case 'serverOnly':
        return (
          <Notice tone="info" verb="Server record">
            No public receipt for this exchange.
            {verification.note ? ` ${verification.note}` : ''}
          </Notice>
        );
      case 'checking': {
        const safeDraw = toFiniteWhole(verification.drawNumber);
        return (
          <Notice tone="info" verb="Checking">
            Checking draw commitment receipt
            {safeDraw !== null ? ` for draw ${safeDraw}` : ''}
            {verification.networkLabel ? ` on ${verification.networkLabel}` : ''}… Shopping stays
            paused until verification finishes.
          </Notice>
        );
      }
      case 'included': {
        const safeDraw = toFiniteWhole(verification.drawNumber);
        return (
          <Notice tone="protected" verb="Verified">
            {safeDraw !== null ? `Included in draw ${safeDraw}.` : 'Included in this draw.'}{' '}
            Your letter matches the published commitment record
            {verification.networkLabel ? ` on ${verification.networkLabel}` : ''}.
          </Notice>
        );
      }
      case 'unavailable': {
        const safeDraw = toFiniteWhole(verification.drawNumber);
        return (
          <Notice tone="warning" verb="Unavailable">
            {verification.reason}
            {safeDraw !== null ? ` (Draw ${safeDraw}).` : ''} Shopping stays paused until the
            receipt check succeeds.
          </Notice>
        );
      }
      case 'historical': {
        const safeDraw = toFiniteWhole(verification.drawNumber);
        const safeSuperseding = toFiniteWhole(verification.supersededByVersion);
        return (
          <Notice tone="warning" verb="Historical">
            {safeDraw !== null ? `Included in draw ${safeDraw}, which is historical.` : 'Historical draw receipt.'}{' '}
            {verification.reason}
            {safeSuperseding !== null ? ` Superseded by version ${safeSuperseding}.` : ''} Gift
            shopping is disabled for superseded rounds.
          </Notice>
        );
      }
      case 'mismatch': {
        const safeDraw = toFiniteWhole(verification.drawNumber);
        return (
          <Notice tone="hold" verb="Mismatch">
            {verification.reason}
            {safeDraw !== null ? ` (Draw ${safeDraw}).` : ''} Gift shopping is disabled until this
            incident is reviewed.
          </Notice>
        );
      }
    }
  };

  const canRetry =
    Boolean(onRetryCheck) &&
    (verification.kind === 'unavailable' ||
      verification.kind === 'checking' ||
      verification.kind === 'mismatch' ||
      verification.kind === 'included');

  const showDetailsLink = Boolean(onInspectDetails);
  const showMismatchReport = verification.kind === 'mismatch' && Boolean(onReportMismatch);

  const safeMismatchDraw =
    verification.kind === 'mismatch'
      ? (toFiniteWhole(verification.drawNumber) ?? undefined)
      : undefined;

  return (
    <section
      aria-labelledby={headingId}
      className={['sledge-fold flex flex-col gap-4 p-5', className].filter(Boolean).join(' ')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Heading as={headingAs} id={headingId}>
          {heading}
        </Heading>
        {safeRound !== null ? (
          <Secondary className="tabular-nums text-pine/85">Version {safeRound}</Secondary>
        ) : null}
      </div>

      {renderNotice()}

      {verification.kind === 'mismatch' &&
      (verification.expectedRootPrefix || verification.observedRootPrefix) ? (
        <dl className="sledge-perforated grid grid-cols-1 gap-3 pt-4 text-sm leading-5 sm:grid-cols-2">
          {verification.expectedRootPrefix ? (
            <div className="flex flex-col gap-0.5">
              <dt className="text-pine/85">Expected root prefix</dt>
              <dd>
                <code translate="no" className="font-mono text-pine break-all">
                  {verification.expectedRootPrefix}
                </code>
              </dd>
            </div>
          ) : null}
          {verification.observedRootPrefix ? (
            <div className="flex flex-col gap-0.5">
              <dt className="text-pine/85">Observed root prefix</dt>
              <dd>
                <code translate="no" className="font-mono text-wax break-all">
                  {verification.observedRootPrefix}
                </code>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {canRetry || showDetailsLink || showMismatchReport ? (
        <div className="sledge-perforated flex flex-wrap gap-3 pt-4">
          {showMismatchReport ? (
            <Button
              variant="wax"
              busy={busyReport}
              busyLabel="Reporting…"
              disabled={busyRetry}
              onClick={() => onReportMismatch?.(safeMismatchDraw)}
            >
              Report mismatch
            </Button>
          ) : null}

          {canRetry ? (
            <Button
              variant="secondary"
              busy={busyRetry}
              busyLabel="Checking…"
              disabled={busyReport}
              onClick={() => onRetryCheck?.()}
            >
              Retry check
            </Button>
          ) : null}

          {showDetailsLink ? (
            <Button
              variant="ghost"
              disabled={busyRetry || busyReport}
              onClick={() => onInspectDetails?.()}
            >
              Receipt details
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
