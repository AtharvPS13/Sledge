import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { AudienceHint } from '../components/Fields';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { PromptBoard } from '../components/PromptBoard';
import { Stamp } from '../components/Stamp';
import { Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import {
  toFinitePromptCount,
  type LocalPromptIntent,
  type LocalPromptRoomView,
  type LocalPromptSafetyNotice,
  type PromptCaseEvidence,
  type PromptReportCategory,
  type PromptReportSheetState,
  type PromptReviewAction,
  type PromptReviewReason,
} from '../contracts/localPrompt';

export interface LocalPromptRoomScreenProps {
  view: LocalPromptRoomView;
  onIntent?: (intent: LocalPromptIntent) => void;
}

const REPORT_CATEGORIES: ReadonlyArray<{
  value: PromptReportCategory;
  label: string;
  description: string;
}> = [
  {
    value: 'Harassment',
    label: 'Harassment',
    description: 'Abusive or targeted misuse of preset room responses.',
  },
  {
    value: 'Privacy',
    label: 'Privacy',
    description: 'Suspected privacy boundary violation in this room.',
  },
  {
    value: 'Other',
    label: 'Other',
    description: 'Any other issue needing independent reviewer attention.',
  },
] as const;

const REVIEW_ACTIONS: readonly PromptReviewAction[] = ['Quarantine', 'Suspend', 'Restore'];
const REVIEW_REASONS: readonly PromptReviewReason[] = [
  'Safety',
  'Evidence reviewed',
  'Appeal upheld',
];

function renderSafetyNotice(
  notice: LocalPromptSafetyNotice,
  onIntent?: (intent: LocalPromptIntent) => void,
) {
  if (notice.kind === 'refresh-conflict') {
    return (
      <Notice
        tone="warning"
        verb={notice.verb}
        action={
          notice.canRefresh ? (
            <Button variant="secondary" onClick={() => onIntent?.({ type: 'refresh' })}>
              {notice.refreshLabel ?? 'Refresh room'}
            </Button>
          ) : undefined
        }
      >
        {notice.message}
      </Notice>
    );
  }
  return (
    <Notice tone="warning" verb={notice.verb}>
      {notice.message}
    </Notice>
  );
}

/**
 * Private B12 prompt report sheet reusing Sledge safety primitives
 * without any free-text input, upload, link, or reporter identity.
 */
function PromptReportDrawer({
  state,
  onSubmit,
  onClose,
}: {
  state: PromptReportSheetState;
  onSubmit: (contentId: string, category: PromptReportCategory) => void;
  onClose: () => void;
}) {
  const headingId = useId();
  const categoryErrorId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const firstRadioRef = useRef<HTMLInputElement>(null);

  const initialCategory = state.kind === 'open' ? state.selectedCategory : '';
  const [category, setCategory] = useState<PromptReportCategory | ''>(initialCategory);
  const [localError, setLocalError] = useState<string | undefined>();

  useEffect(() => {
    if (state.kind === 'open') {
      setCategory(state.selectedCategory);
      setLocalError(state.error);
    } else {
      setLocalError(undefined);
    }
  }, [state]);

  const isDialog = state.kind !== 'closed' && state.presentation !== 'panel';
  const isBusy = state.kind === 'open' && Boolean(state.busy);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isDialog) {
      if (!dialog.open) {
        const active = document.activeElement;
        if (active instanceof HTMLElement && active !== document.body) {
          previousFocusRef.current = active;
        }
        dialog.showModal();
      }
      if (!dialog.contains(document.activeElement)) {
        const firstFocusable = dialog.querySelector<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        (firstFocusable ?? dialog).focus();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
    const trigger = previousFocusRef.current;
    if (trigger && trigger.isConnected) {
      trigger.focus();
    }
    previousFocusRef.current = null;
  }, [isDialog]);

  useEffect(() => {
    return () => {
      const dialog = dialogRef.current;
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  if (state.kind === 'closed') {
    return <dialog ref={dialogRef} aria-hidden="true" className="hidden" />;
  }

  const handleClose = () => {
    if (!isBusy) {
      onClose();
    }
  };

  let body: React.ReactNode;

  if (state.kind === 'submitted') {
    body = (
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <Heading as="h2" id={headingId}>
            Private report received
          </Heading>
          <span
            translate="no"
            className="shrink-0 rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold tabular-nums text-pine"
          >
            {state.redactedCaseRef}
          </span>
        </div>

        <Notice tone="protected" verb="Report logged">
          {state.confirmationMessage}
        </Notice>

        <dl className="sledge-perforated grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm leading-5 text-pine/80">Category</dt>
            <dd className="text-base leading-6 font-medium text-pine">{state.category}</dd>
          </div>
          <div>
            <dt className="text-sm leading-5 text-pine/80">Content ID</dt>
            <dd className="break-all text-sm leading-5 font-medium tabular-nums text-pine">
              {state.contentId}
            </dd>
          </div>
          {state.submittedAtIso ? (
            <div className="sm:col-span-2">
              <dt className="text-sm leading-5 text-pine/80">Logged at</dt>
              <dd className="text-base leading-6 text-pine">
                <DateLine value={state.submittedAtIso} includeTime />
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="sledge-perforated flex flex-wrap justify-end gap-3 pt-4">
          <Button variant="primary" onClick={handleClose}>
            Done
          </Button>
        </div>
      </div>
    );
  } else {
    const errorMessage = state.error ?? localError;
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (isBusy) return;
      if (!category) {
        setLocalError('Choose a category before sending this private report.');
        firstRadioRef.current?.focus();
        return;
      }
      setLocalError(undefined);
      onSubmit(state.contentId, category);
    };

    body = (
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Heading as="h2" id={headingId}>
            Report preset prompt answer
          </Heading>
          <Secondary className="break-all tabular-nums text-pine/85">
            Content ID: <span className="font-medium text-pine">{state.contentId}</span>
            {state.entryKind === 'visible' && state.targetAlias
              ? ` · Alias: ${state.targetAlias}`
              : ' · Hidden entry placeholder'}
          </Secondary>
          <div>
            <AudienceHint
              audience="private"
              text="One private case per reporter per answer. Assigned reviewers see preset evidence without reporter identity."
            />
          </div>
          <Body className="text-sm leading-5 text-pine/90">
            A report alone does not suspend anyone.
          </Body>
        </div>

        <fieldset
          aria-describedby={errorMessage ? categoryErrorId : undefined}
          className="m-0 flex flex-col gap-2 border-0 p-0"
        >
          <legend className="text-base leading-6 font-medium text-pine">
            Report category <span aria-hidden="true" className="text-wax">*</span>
          </legend>

          <div className="grid grid-cols-1 gap-2">
            {REPORT_CATEGORIES.map((option, index) => {
              const checked = category === option.value;
              const labelId = `${headingId}-cat-${option.value}-label`;
              const descId = `${headingId}-cat-${option.value}-desc`;
              return (
                <label
                  key={option.value}
                  className={[
                    'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-2.5 touch-manipulation',
                    checked
                      ? 'border-pine bg-mist/60'
                      : 'border-pine/25 bg-paper hover:border-pine/60',
                    isBusy ? 'cursor-not-allowed opacity-70' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <input
                    ref={index === 0 ? firstRadioRef : undefined}
                    type="radio"
                    name="prompt-report-category"
                    value={option.value}
                    checked={checked}
                    disabled={isBusy}
                    aria-labelledby={labelId}
                    aria-describedby={descId}
                    aria-invalid={Boolean(errorMessage) || undefined}
                    onChange={() => {
                      setCategory(option.value);
                      setLocalError(undefined);
                    }}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-pine"
                  />
                  <span className="min-w-0">
                    <span id={labelId} className="block text-base leading-6 font-semibold text-pine">
                      {option.label}
                    </span>
                    <span id={descId} className="block text-sm leading-5 text-pine/85">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          {errorMessage ? (
            <p
              id={categoryErrorId}
              role="alert"
              className="text-sm leading-5 font-medium text-wax"
            >
              {errorMessage}
            </p>
          ) : null}
        </fieldset>

        <div className="sledge-perforated flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" disabled={isBusy} onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" variant="wax" busy={isBusy} busyLabel="Sending report…">
            Send private report
          </Button>
        </div>
      </form>
    );
  }

  if (isDialog) {
    return (
      <dialog
        ref={dialogRef}
        aria-modal="true"
        aria-labelledby={headingId}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            handleClose();
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          handleClose();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            handleClose();
          }
        }}
        className="m-auto w-[min(calc(100%-2rem),34rem)] overscroll-contain rounded-[12px] border-2 border-pine bg-paper p-6 text-pine shadow-none"
      >
        {body}
      </dialog>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      className="sledge-fold border-2 border-pine/40 p-5 sm:p-6"
    >
      {body}
    </section>
  );
}

function CaseReviewSection({
  caseReview,
  onIntent,
}: {
  caseReview: PromptCaseEvidence;
  onIntent?: (intent: LocalPromptIntent) => void;
}) {
  const headingId = useId();
  const reasonErrorId = useId();
  const firstReasonRef = useRef<HTMLInputElement>(null);

  const [selectedAction, setSelectedAction] = useState<PromptReviewAction>(
    caseReview.selectedAction || caseReview.action || 'Quarantine',
  );
  const [selectedReason, setSelectedReason] = useState<PromptReviewReason | ''>(
    caseReview.selectedReason ?? '',
  );
  const [localReasonError, setLocalReasonError] = useState<string | undefined>(
    caseReview.reasonError,
  );

  useEffect(() => {
    setSelectedAction(caseReview.selectedAction || caseReview.action || 'Quarantine');
    setSelectedReason(caseReview.selectedReason ?? '');
    setLocalReasonError(caseReview.reasonError);
  }, [
    caseReview.caseId,
    caseReview.action,
    caseReview.selectedAction,
    caseReview.selectedReason,
    caseReview.reasonError,
  ]);

  const reasonError = localReasonError ?? caseReview.reasonError;

  const handleReviewSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!caseReview.canReview || caseReview.busy) return;
    if (!selectedReason) {
      setLocalReasonError('Choose a preset review reason before submitting.');
      firstReasonRef.current?.focus();
      return;
    }
    setLocalReasonError(undefined);
    onIntent?.({
      type: 'reviewDecision',
      caseId: caseReview.caseId,
      action: selectedAction,
      reason: selectedReason,
    });
  };

  return (
    <section aria-labelledby={headingId} className="sledge-fold flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <Heading as="h2" id={headingId}>
          Preset prompt case review
        </Heading>
        <div>
          <AudienceHint
            audience="private"
            text="Assigned reviewers see preset prompt evidence only—reporter identity is never exposed."
          />
        </div>
      </div>

      <dl className="sledge-perforated grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm leading-5 text-pine/80">Target alias</dt>
          <dd className="break-words [overflow-wrap:anywhere] text-base leading-6 font-semibold text-pine">
            {caseReview.alias}
          </dd>
        </div>
        <div>
          <dt className="text-sm leading-5 text-pine/80">Preset evidence</dt>
          <dd className="text-base leading-6 font-medium text-pine">
            {caseReview.promptId}: {caseReview.choice}
          </dd>
        </div>
        <div>
          <dt className="text-sm leading-5 text-pine/80">Category</dt>
          <dd className="text-base leading-6 font-medium text-pine">{caseReview.category}</dd>
        </div>
        <div>
          <dt className="text-sm leading-5 text-pine/80">Appeal status</dt>
          <dd className="text-base leading-6 font-medium text-pine">
            {caseReview.appealed ? 'Appealed (independent steward required)' : 'Initial review'}
          </dd>
        </div>
        <div>
          <dt className="text-sm leading-5 text-pine/80">Current action</dt>
          <dd className="text-base leading-6 font-medium text-pine">
            {caseReview.action ?? 'None recorded yet'}
          </dd>
        </div>
        <div>
          <dt className="text-sm leading-5 text-pine/80">Content ID</dt>
          <dd className="break-all text-sm leading-5 tabular-nums text-pine">
            {caseReview.contentId}
          </dd>
        </div>
      </dl>

      {!caseReview.canReview ? (
        <Notice tone="warning" verb="Review unavailable">
          {caseReview.restrictionNotice ??
            'Current capabilities do not permit deciding this case.'}
        </Notice>
      ) : (
        <form noValidate onSubmit={handleReviewSubmit} className="sledge-perforated flex flex-col gap-4 pt-4">
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="text-base leading-6 font-medium text-pine">Review action</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {REVIEW_ACTIONS.map((action) => {
                const checked = selectedAction === action;
                return (
                  <label
                    key={action}
                    className={[
                      'flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[12px] border-2 px-3.5 py-2.5 touch-manipulation',
                      checked
                        ? 'border-pine bg-mist/60'
                        : 'border-pine/25 bg-paper hover:border-pine/60',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name="case-review-action"
                      value={action}
                      checked={checked}
                      disabled={Boolean(caseReview.busy)}
                      onChange={() => setSelectedAction(action)}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-pine"
                    />
                    <span className="text-base leading-6 font-medium text-pine">{action}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset
            aria-describedby={reasonError ? reasonErrorId : undefined}
            className="m-0 flex flex-col gap-2 border-0 p-0"
          >
            <legend className="text-base leading-6 font-medium text-pine">
              Preset reason <span aria-hidden="true" className="text-wax">*</span>
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {REVIEW_REASONS.map((reason, index) => {
                const checked = selectedReason === reason;
                return (
                  <label
                    key={reason}
                    className={[
                      'flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[12px] border-2 px-3.5 py-2.5 touch-manipulation',
                      checked
                        ? 'border-pine bg-mist/60'
                        : 'border-pine/25 bg-paper hover:border-pine/60',
                    ].join(' ')}
                  >
                    <input
                      ref={index === 0 ? firstReasonRef : undefined}
                      type="radio"
                      name="case-review-reason"
                      value={reason}
                      checked={checked}
                      disabled={Boolean(caseReview.busy)}
                      aria-invalid={Boolean(reasonError) || undefined}
                      onChange={() => {
                        setSelectedReason(reason);
                        setLocalReasonError(undefined);
                      }}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-pine"
                    />
                    <span className="text-base leading-6 font-medium text-pine">{reason}</span>
                  </label>
                );
              })}
            </div>
            {reasonError ? (
              <p
                id={reasonErrorId}
                role="alert"
                className="text-sm leading-5 font-medium text-wax"
              >
                {reasonError}
              </p>
            ) : null}
          </fieldset>

          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              variant="primary"
              busy={Boolean(caseReview.busy)}
              busyLabel="Recording…"
            >
              Record review decision
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

/**
 * U9 Local Postcard Prompt Room screen (#164):
 * Composes LetterShell, PromptBoard, private preset reporting, and reused case review views
 * strictly from typed view-model state and explicit capability flags.
 */
export function LocalPromptRoomScreen({ view, onIntent }: LocalPromptRoomScreenProps) {
  const safeRevision = toFinitePromptCount(view.revision, 0);
  const safePostsUsed = toFinitePromptCount(view.composer.postsUsed, 0);
  const safeMaxPosts = Math.max(1, toFinitePromptCount(view.composer.maxPosts, 3));

  return (
    <LetterShell
      brandSubtitle="Local postcard pilot"
      headerActions={
        view.canRefresh ? (
          <Button variant="secondary" onClick={() => onIntent?.({ type: 'refresh' })}>
            Refresh room
          </Button>
        ) : undefined
      }
      aside={
        <section
          aria-labelledby="prompt-aside-heading"
          className="sledge-fold flex flex-col gap-4 p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="prompt-aside-heading">
                Local pilot rules
              </Heading>
              <Secondary className="mt-1 tabular-nums text-pine/85">
                Policy v{view.consent.policyVersion} · Rev {safeRevision}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="LOCAL PILOT" decorative />
          </div>

          <dl className="sledge-perforated flex flex-col gap-2.5 pt-4 text-sm leading-5">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-pine/80">Room alias</dt>
              <dd className="break-words [overflow-wrap:anywhere] font-semibold text-pine">
                {view.viewerAlias}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-pine/80">Consent</dt>
              <dd className="font-semibold text-pine">
                {view.consent.accepted ? 'Opted in' : 'Opted out'}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-pine/80">Posts used</dt>
              <dd className="font-semibold tabular-nums text-pine">
                {safePostsUsed} / {safeMaxPosts}
              </dd>
            </div>
          </dl>

          <div className="sledge-perforated pt-4">
            <Body className="text-sm leading-5 text-pine/85">
              Zero free text, links, file uploads, or public identity. A report alone does not
              suspend anyone.
            </Body>
          </div>
        </section>
      }
    >
      <div className="flex flex-col gap-6">
        <section
          aria-labelledby="local-prompt-heading"
          className="sledge-fold flex flex-col gap-4 p-5 sm:p-6"
        >
          <Display id="local-prompt-heading">{view.roomTitle}</Display>
          <Secondary className="break-words [overflow-wrap:anywhere] text-pine/85">
            Local preset postcard room · Alias:{' '}
            <strong className="font-semibold text-pine">{view.viewerAlias}</strong>
          </Secondary>

          {view.statusNotice ? (
            <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
              {view.statusNotice.text}
            </Notice>
          ) : null}

          {view.safetyNotice ? renderSafetyNotice(view.safetyNotice, onIntent) : null}
        </section>

        <PromptBoard
          viewerAlias={view.viewerAlias}
          revision={safeRevision}
          canRefresh={view.canRefresh}
          consent={view.consent}
          composer={view.composer}
          board={view.board}
          onIntent={onIntent}
        />

        {view.caseReview ? (
          <CaseReviewSection caseReview={view.caseReview} onIntent={onIntent} />
        ) : null}

        <PromptReportDrawer
          state={view.reportSheet}
          onClose={() => onIntent?.({ type: 'closeReportPrompt' })}
          onSubmit={(contentId, category) =>
            onIntent?.({ type: 'reportPrompt', contentId, category })
          }
        />
      </div>
    </LetterShell>
  );
}
