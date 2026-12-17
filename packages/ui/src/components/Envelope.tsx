import { useEffect, useId, useRef } from 'react';
import { Button } from './Button';
import { Notice } from './Notice';
import { Stamp } from './Stamp';
import { Body, Greeting, Heading, Secondary } from './Typography';
import {
  toFiniteWhole,
  type AssignmentVM,
  type RevealLetterBusyAction,
} from '../contracts/reveal';

export interface EnvelopeProps {
  assignment: AssignmentVM;
  postmarkDateLabel: string;
  viewerAlias?: string;
  busyAction?: RevealLetterBusyAction;
  onOpen?: (roundVersion: number) => void;
  onHide?: () => void;
  onRefresh?: () => void;
  onReportMismatch?: (roundVersion: number, drawNumber?: number) => void;
  className?: string;
}

function EnvelopeFlapGraphic({ opened }: { opened: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={[
        'relative overflow-hidden rounded-t-[10px] border-b border-pine/20 bg-mist/60 px-4 py-3',
        opened && 'sledge-envelope-flap-open',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <svg
        viewBox="0 0 320 44"
        width="320"
        height="44"
        className="mx-auto block h-8 w-full max-w-[280px] text-pine/45"
        fill="none"
      >
        {opened ? (
          <path
            d="M8 38 160 6 312 38"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M8 6 160 38 312 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}

/**
 * §7 Envelope component for U5 Screen 08.
 * - Requires deliberate button activation ("Open privately")
 * - Animates with compositor-only 220ms flap lift + 160ms paper slide (instant under reduced motion)
 * - Moves focus to the revealed recipient heading on open, and restores focus to "Open privately" on hide
 * - Never mounts recipient or wish DOM when sealed, pending, paused, stale, gone, or mismatch
 */
export function Envelope({
  assignment,
  postmarkDateLabel,
  viewerAlias,
  busyAction,
  onOpen,
  onHide,
  onRefresh,
  onReportMismatch,
  className = '',
}: EnvelopeProps) {
  const headingId = useId();
  const openActionRef = useRef<HTMLDivElement>(null);
  const revealedHeadingRef = useRef<HTMLHeadingElement>(null);
  const prevKindRef = useRef<AssignmentVM['kind']>(assignment.kind);

  useEffect(() => {
    const previousKind = prevKindRef.current;
    prevKindRef.current = assignment.kind;

    if (previousKind !== 'open' && assignment.kind === 'open') {
      revealedHeadingRef.current?.focus();
    } else if (previousKind === 'open' && assignment.kind === 'sealed') {
      openActionRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }
  }, [assignment.kind]);

  const isBusy = Boolean(busyAction);

  if (assignment.kind === 'open') {
    const safeRound = toFiniteWhole(assignment.roundVersion) ?? 1;
    const greetingText = assignment.recipient.greetingLine ?? 'For your winter post,';

    return (
      <section
        key={assignment.kind}
        aria-labelledby={headingId}
        className={['sledge-fold overflow-hidden p-0', className].filter(Boolean).join(' ')}
      >
        <EnvelopeFlapGraphic opened />

        <div className="sledge-letter-slide flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Secondary className="text-pine/85">
                {viewerAlias ? `To ${viewerAlias} · ` : ''}Round version {safeRound}
              </Secondary>
              <Greeting className="mt-2 text-pine">{greetingText}</Greeting>
              <h2
                id={headingId}
                ref={revealedHeadingRef}
                tabIndex={-1}
                className="mt-2 scroll-mt-20 text-[1.5rem] leading-[2rem] font-semibold tracking-tight text-pine outline-none break-words [overflow-wrap:anywhere] focus-visible:outline-3 focus-visible:outline-wax focus-visible:outline-offset-2"
              >
                You are giving to {assignment.recipient.displayAlias}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Button
                variant="secondary"
                disabled={isBusy && busyAction !== 'hiding-letter'}
                busy={busyAction === 'hiding-letter'}
                busyLabel="Hiding…"
                onClick={() => onHide?.()}
              >
                Hide
              </Button>
            </div>
          </div>

          <div className="sledge-perforated flex flex-wrap items-center justify-between gap-3 pt-4">
            <Secondary className="text-pine/85">
              Keep this name private while others may be near your screen.
            </Secondary>
            <Stamp dateLabel={postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>
        </div>
      </section>
    );
  }

  if (assignment.kind === 'sealed') {
    const safeRound = toFiniteWhole(assignment.roundVersion) ?? 1;

    return (
      <section
        key={assignment.kind}
        aria-labelledby={headingId}
        className={['sledge-fold overflow-hidden p-0', className].filter(Boolean).join(' ')}
      >
        <EnvelopeFlapGraphic opened={false} />

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Secondary className="text-pine/85">
                {viewerAlias ? `Addressed to ${viewerAlias} · ` : ''}Sealed round {safeRound}
              </Secondary>
              <Heading as="h2" id={headingId} className="mt-2">
                Somewhere, a friend wrote this for you.
              </Heading>
              <Body measure className="mt-2 text-pine/90">
                {assignment.sealedHint ??
                  'Open only when nobody is looking over your shoulder. You can hide the name again anytime.'}
              </Body>
            </div>
            <Stamp dateLabel={postmarkDateLabel} officeLabel="WINTER OFFICE" variant="wax-seal" decorative />
          </div>

          <div ref={openActionRef} className="sledge-perforated flex flex-wrap items-center justify-between gap-3 pt-4">
            <Button
              variant="wax"
              disabled={!assignment.canOpen || (isBusy && busyAction !== 'opening-letter')}
              busy={busyAction === 'opening-letter'}
              busyLabel="Opening…"
              onClick={() => onOpen?.(safeRound)}
            >
              Open privately
            </Button>
            {!assignment.canOpen ? (
              <Secondary className="text-pine/85">
                This letter is not ready to open yet.
              </Secondary>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  if (assignment.kind === 'mismatch') {
    const safeRound = toFiniteWhole(assignment.roundVersion) ?? 1;
    const safeDraw = toFiniteWhole(assignment.verification.drawNumber) ?? undefined;

    return (
      <section
        key={assignment.kind}
        aria-labelledby={headingId}
        className={['sledge-fold overflow-hidden p-0', className].filter(Boolean).join(' ')}
      >
        <EnvelopeFlapGraphic opened={false} />

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Secondary className="text-pine/85">Round version {safeRound}</Secondary>
              <Heading as="h2" id={headingId} className="mt-1">
                Letter held after receipt mismatch
              </Heading>
            </div>
            <Stamp dateLabel={postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <Notice tone="hold" verb="Mismatch">
            {assignment.verification.reason} Recipient details remain hidden and gift shopping is
            disabled until this check is resolved.
          </Notice>

          <div className="sledge-perforated flex flex-wrap items-center gap-3 pt-4">
            <Button
              variant="wax"
              disabled={isBusy && busyAction !== 'reporting-mismatch'}
              busy={busyAction === 'reporting-mismatch'}
              busyLabel="Reporting…"
              onClick={() => onReportMismatch?.(safeRound, safeDraw)}
            >
              Report mismatch
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (assignment.kind === 'stale') {
    const safeStale = toFiniteWhole(assignment.staleVersion) ?? 1;
    const safeLatest = toFiniteWhole(assignment.latestVersion) ?? safeStale + 1;

    return (
      <section
        key={assignment.kind}
        aria-labelledby={headingId}
        className={['sledge-fold overflow-hidden p-0', className].filter(Boolean).join(' ')}
      >
        <EnvelopeFlapGraphic opened={false} />

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Secondary className="text-pine/85">
                Version {safeStale} replaced by version {safeLatest}
              </Secondary>
              <Heading as="h2" id={headingId} className="mt-1">
                {assignment.headline}
              </Heading>
            </div>
            <Stamp dateLabel={postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <Notice tone="warning" verb="Outdated">
            {assignment.reason}
          </Notice>

          <div className="sledge-perforated flex flex-wrap items-center gap-3 pt-4">
            <Button
              variant="primary"
              disabled={isBusy && busyAction !== 'refreshing-letter'}
              busy={busyAction === 'refreshing-letter'}
              busyLabel="Checking…"
              onClick={() => onRefresh?.()}
            >
              Load version {safeLatest}
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (assignment.kind === 'pending') {
    const safeRound = toFiniteWhole(assignment.roundVersion) ?? 1;

    return (
      <section
        key={assignment.kind}
        aria-labelledby={headingId}
        className={['sledge-fold overflow-hidden p-0', className].filter(Boolean).join(' ')}
      >
        <EnvelopeFlapGraphic opened={false} />

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Secondary className="text-pine/85">Round version {safeRound}</Secondary>
              <Heading as="h2" id={headingId} className="mt-1">
                {assignment.headline}
              </Heading>
            </div>
            <Stamp dateLabel={postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <Notice tone="info" verb="Pending">
            {assignment.reason}
          </Notice>

          {onRefresh ? (
            <div className="sledge-perforated flex flex-wrap items-center gap-3 pt-4">
              <Button
                variant="secondary"
                disabled={isBusy && busyAction !== 'refreshing-letter'}
                busy={busyAction === 'refreshing-letter'}
                busyLabel="Checking…"
                onClick={() => onRefresh()}
              >
                Check status
              </Button>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  if (assignment.kind === 'paused') {
    const safeRound = toFiniteWhole(assignment.roundVersion) ?? 1;

    return (
      <section
        key={assignment.kind}
        aria-labelledby={headingId}
        className={['sledge-fold overflow-hidden p-0', className].filter(Boolean).join(' ')}
      >
        <EnvelopeFlapGraphic opened={false} />

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Secondary className="text-pine/85">
                Round version {safeRound}
                {assignment.offline ? ' · Offline' : ''}
              </Secondary>
              <Heading as="h2" id={headingId} className="mt-1">
                {assignment.headline}
              </Heading>
            </div>
            <Stamp dateLabel={postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <Notice tone="hold" verb={assignment.offline ? 'Offline' : 'Paused'}>
            {assignment.reason}
          </Notice>

          {onRefresh ? (
            <div className="sledge-perforated flex flex-wrap items-center gap-3 pt-4">
              <Button
                variant="secondary"
                disabled={isBusy && busyAction !== 'refreshing-letter'}
                busy={busyAction === 'refreshing-letter'}
                busyLabel="Checking…"
                onClick={() => onRefresh()}
              >
                Retry connection
              </Button>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section
      key={assignment.kind}
      aria-labelledby={headingId}
      className={['sledge-fold overflow-hidden p-0', className].filter(Boolean).join(' ')}
    >
      <EnvelopeFlapGraphic opened={false} />

      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <Heading as="h2" id={headingId}>
          {assignment.headline}
        </Heading>
        <Notice tone="info" verb="Closed">
          {assignment.reason}
        </Notice>
      </div>
    </section>
  );
}
