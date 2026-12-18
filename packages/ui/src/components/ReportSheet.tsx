import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { Button } from './Button';
import { AudienceHint, TextArea } from './Fields';
import { Notice } from './Notice';
import { Body, DateLine, Heading, Secondary } from './Typography';
import {
  toFinitePositiveLimit,
  type ReportCategory,
  type ReportCategoryOption,
  type ReportSheetState,
  type ReportValidationErrors,
} from '../contracts/safety';

export const REPORT_CATEGORY_OPTIONS: readonly ReportCategoryOption[] = [
  {
    value: 'receipt-mismatch',
    label: 'Receipt mismatch',
    description: 'Published draw commitment does not match your letter.',
  },
  {
    value: 'unwanted-invite',
    label: 'Unwanted invite',
    description: 'Unexpected or repeated invitation to a room.',
  },
  {
    value: 'harassment-or-abuse',
    label: 'Harassment or abuse',
    description: 'Harmful wish note or off-platform conduct.',
  },
  {
    value: 'privacy-concern',
    label: 'Privacy concern',
    description: 'Suspected disclosure of room secrets or personal details.',
  },
  {
    value: 'other',
    label: 'Other safety issue',
    description: 'Any other issue needing a safety review.',
  },
] as const;

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  'receipt-mismatch': 'Receipt mismatch',
  'unwanted-invite': 'Unwanted invite',
  'harassment-or-abuse': 'Harassment or abuse',
  'privacy-concern': 'Privacy concern',
  other: 'Other safety issue',
};

export interface ReportSheetProps {
  state: ReportSheetState;
  onSubmit?: (payload: {
    category: ReportCategory;
    summary: string;
    roomContextLabel?: string;
  }) => void;
  onClose?: () => void;
  /** Optional fallback element to restore focus to when a modal dialog closes. */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

function getValidationError(
  category: ReportCategory | '',
  summary: string,
  maxChars: number,
): ReportValidationErrors {
  const errors: { category?: string; summary?: string } = {};
  if (!category) {
    errors.category = 'Choose the category that best fits this report.';
  }
  const trimmed = summary.trim();
  if (!trimmed) {
    errors.summary = 'Write a brief plain-text summary before sending.';
  } else if (summary.length > maxChars) {
    errors.summary = `Keep the summary within ${maxChars} characters.`;
  }
  return errors;
}

/**
 * Accessible safety & incident report sheet (§7, #30).
 * Supports inline panel or modal <dialog> presentation, Escape focus restoration,
 * category radios, capped plain-text summary, AudienceHint, and validation error
 * preservation across busy transitions.
 */
export function ReportSheet({ state, onSubmit, onClose, returnFocusRef }: ReportSheetProps) {
  const headingId = useId();
  const categoryErrorId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const firstCategoryRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLTextAreaElement>(null);

  const initialCategory = state.kind === 'open' ? state.draft.category : '';
  const initialSummary = state.kind === 'open' ? state.draft.summary : '';

  const [category, setCategory] = useState<ReportCategory | ''>(initialCategory);
  const [summary, setSummary] = useState<string>(initialSummary);
  const [localErrors, setLocalErrors] = useState<ReportValidationErrors>({});
  const prevOpenDraftRef = useRef<{ category: ReportCategory | ''; summary: string } | null>(
    state.kind === 'open' ? { category: state.draft.category, summary: state.draft.summary } : null,
  );

  // Sync draft only when the caller swaps in a different draft; never wipe localErrors on busy changes.
  useEffect(() => {
    if (state.kind !== 'open') {
      prevOpenDraftRef.current = null;
      setLocalErrors({});
      return;
    }
    const prev = prevOpenDraftRef.current;
    if (!prev || prev.category !== state.draft.category || prev.summary !== state.draft.summary) {
      setCategory(state.draft.category);
      setSummary(state.draft.summary);
      setLocalErrors({});
      prevOpenDraftRef.current = {
        category: state.draft.category,
        summary: state.draft.summary,
      };
    }
  }, [state]);

  const isDialog = state.kind !== 'closed' && state.presentation === 'dialog';
  const isBusy = state.kind === 'open' && Boolean(state.busy);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isDialog) {
      if (!dialog.open) {
        const active = document.activeElement;
        if (active instanceof HTMLElement && active !== document.body) {
          previousFocusRef.current = active;
        } else if (returnFocusRef?.current) {
          previousFocusRef.current = returnFocusRef.current;
        }
        dialog.showModal();
      }
      if (!dialog.contains(document.activeElement)) {
        const firstFocusable = dialog.querySelector<HTMLElement>(
          'input:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        (firstFocusable ?? dialog).focus();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
    const trigger = previousFocusRef.current ?? returnFocusRef?.current ?? null;
    if (trigger && trigger.isConnected) {
      trigger.focus();
    }
    previousFocusRef.current = null;
  }, [isDialog, returnFocusRef]);

  useEffect(() => {
    return () => {
      const dialog = dialogRef.current;
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  if (state.kind === 'closed') {
    return (
      <dialog
        ref={dialogRef}
        aria-hidden="true"
        className="hidden"
      />
    );
  }

  const handleClose = () => {
    if (!isBusy) {
      onClose?.();
    }
  };

  let content: React.ReactNode;

  if (state.kind === 'submitted') {
    content = (
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <Heading as="h2" id={headingId}>
            {state.headline}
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
            <dd className="text-base leading-6 font-medium text-pine">
              {CATEGORY_LABELS[state.category]}
            </dd>
          </div>
          <div>
            <dt className="text-sm leading-5 text-pine/80">Redacted case reference</dt>
            <dd translate="no" className="text-base leading-6 font-semibold tabular-nums text-pine">
              {state.redactedCaseRef}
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

        {onClose ? (
          <div className="sledge-perforated flex flex-wrap justify-end gap-3 pt-4">
            <Button variant="primary" onClick={handleClose}>
              Done
            </Button>
          </div>
        ) : null}
      </div>
    );
  } else {
    const safeMaxChars = toFinitePositiveLimit(state.maxSummaryChars, 500);
    const categoryError = state.errors?.category ?? localErrors.category;
    const summaryError = state.errors?.summary ?? localErrors.summary;
    const formError = state.errors?.form ?? localErrors.form;
    const remainingChars = Math.max(0, safeMaxChars - summary.length);

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (isBusy) return;

      const nextErrors = getValidationError(category, summary, safeMaxChars);
      if (nextErrors.category || nextErrors.summary) {
        setLocalErrors(nextErrors);
        if (nextErrors.category) {
          firstCategoryRef.current?.focus();
        } else if (nextErrors.summary) {
          summaryRef.current?.focus();
        }
        return;
      }

      setLocalErrors({});
      onSubmit?.({
        category: category as ReportCategory,
        summary: summary.trim(),
        ...(state.draft.roomContextLabel ? { roomContextLabel: state.draft.roomContextLabel } : {}),
      });
    };

    content = (
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Heading as="h2" id={headingId}>
            {state.headline}
          </Heading>
          {state.draft.roomContextLabel ? (
            <Secondary className="text-pine/85">
              Context: <span className="font-medium text-pine">{state.draft.roomContextLabel}</span>
            </Secondary>
          ) : null}
          <div>
            <AudienceHint audience={state.audience ?? 'private'} text={state.audienceHintText} />
          </div>
        </div>

        {state.retryError ? (
          <Notice tone="warning" verb={state.retryError.headline}>
            {state.retryError.message}
          </Notice>
        ) : null}

        {formError ? (
          <Notice tone="warning" verb="Check">
            {formError}
          </Notice>
        ) : null}

        <fieldset
          aria-describedby={categoryError ? categoryErrorId : undefined}
          className="flex flex-col gap-2 border-0 p-0 m-0"
        >
          <legend className="text-base leading-6 font-medium text-pine">
            What happened? <span aria-hidden="true" className="text-wax">*</span>
          </legend>

          <div className="grid grid-cols-1 gap-2">
            {REPORT_CATEGORY_OPTIONS.map((option, index) => {
              const checked = category === option.value;
              return (
                <label
                  key={option.value}
                  className={[
                    'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-2.5 touch-manipulation',
                    checked ? 'border-pine bg-mist/60' : 'border-pine/25 bg-paper hover:border-pine/60',
                    isBusy ? 'cursor-not-allowed opacity-70' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <input
                    ref={index === 0 ? firstCategoryRef : undefined}
                    type="radio"
                    name="report-category"
                    value={option.value}
                    checked={checked}
                    disabled={isBusy}
                    aria-invalid={Boolean(categoryError) || undefined}
                    onChange={() => {
                      setCategory(option.value);
                      if (localErrors.category) {
                        setLocalErrors((prev) => ({ ...prev, category: undefined }));
                      }
                    }}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-pine"
                  />
                  <span className="min-w-0">
                    <span className="block text-base leading-6 font-medium text-pine">
                      {option.label}
                    </span>
                    <span className="block text-sm leading-5 text-pine/85">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          {categoryError ? (
            <p
              id={categoryErrorId}
              role="alert"
              className="text-sm leading-5 font-medium text-wax"
            >
              {categoryError}
            </p>
          ) : null}
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <div ref={(node) => { summaryRef.current = node?.querySelector('textarea') ?? null; }}>
            <TextArea
              name="report-summary"
              label="Plain-text summary"
              required
              rows={4}
              maxLength={safeMaxChars}
              disabled={isBusy}
              value={summary}
              onChange={(event) => {
                setSummary(event.target.value);
                if (localErrors.summary) {
                  setLocalErrors((prev) => ({ ...prev, summary: undefined }));
                }
              }}
              placeholder="Describe the issue in plain text…"
              hint={`Plain text only — do not include mailing addresses, phone numbers, or wallet keys. ${remainingChars} of ${safeMaxChars} characters remaining.`}
              error={summaryError}
            />
          </div>
        </div>

        <div className="sledge-perforated flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:justify-end">
          {onClose ? (
            <Button variant="secondary" disabled={isBusy} onClick={handleClose}>
              Cancel
            </Button>
          ) : null}
          <Button
            type="submit"
            variant="wax"
            busy={isBusy}
            busyLabel="Sending report…"
          >
            {state.retryError ? (state.retryError.retryLabel ?? 'Retry report') : 'Send report'}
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
        className="m-auto w-[min(calc(100%-2rem),36rem)] overscroll-contain rounded-[12px] border-2 border-pine bg-paper p-6 text-pine shadow-none"
      >
        {content}
      </dialog>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && onClose) {
          event.preventDefault();
          handleClose();
        }
      }}
      className="sledge-fold border-2 border-pine/40 p-5 sm:p-6"
    >
      <Body className="sr-only">Safety report sheet</Body>
      {content}
    </section>
  );
}
