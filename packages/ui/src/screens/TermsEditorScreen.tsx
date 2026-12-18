import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextField } from '../components/Fields';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { Stamp } from '../components/Stamp';
import {
  GIFT_MODE_LABELS,
  normalizeBudgetInr,
  SETTLEMENT_MODE_LABELS,
  TermsStrip,
} from '../components/TermsStrip';
import { Body, Display, Heading, Secondary } from '../components/Typography';
import type {
  GiftMode,
  HostParticipationMode,
  SettlementMode,
  TermsDraft,
  TermsEditorIntent,
  TermsEditorView,
  TermsValidationErrors,
} from '../contracts/rooms';

export interface TermsEditorScreenProps {
  view: TermsEditorView;
  onIntent?: (intent: TermsEditorIntent) => void;
}

const MAX_TITLE_LENGTH = 60;
const MAX_BUDGET_INR = 100000;
const IST_OFFSET_MS = 330 * 60 * 1000;

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isoToIstInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${pad2(ist.getUTCMonth() + 1)}-${pad2(ist.getUTCDate())}T${pad2(ist.getUTCHours())}:${pad2(ist.getUTCMinutes())}`;
}

function istInputValueToIso(inputValue: string): string {
  const trimmed = inputValue.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return '';
  const parsed = new Date(`${trimmed}:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString();
}

function formatPostmarkFromIso(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const day = pad2(ist.getUTCDate());
  const month = MONTHS_SHORT[ist.getUTCMonth()] ?? 'DEC';
  return `${day} ${month}`;
}

interface EditorFormState {
  title: string;
  budgetText: string;
  joinByInput: string;
  sendByInput: string;
  openAtInput: string;
  giftMode: GiftMode;
  settlementMode: SettlementMode;
  hostMode: HostParticipationMode;
}

function draftToFormState(draft: TermsDraft): EditorFormState {
  return {
    title: draft.title,
    budgetText: Number.isFinite(draft.budgetInr) ? String(normalizeBudgetInr(draft.budgetInr)) : '0',
    joinByInput: isoToIstInputValue(draft.joinByIso),
    sendByInput: isoToIstInputValue(draft.sendByIso),
    openAtInput: isoToIstInputValue(draft.openAtIso),
    giftMode: draft.giftMode,
    settlementMode: draft.settlementMode,
    hostMode: draft.hostMode,
  };
}

function validateFormState(state: EditorFormState): {
  errors: TermsValidationErrors;
  parsedBudget: number;
  joinByIso: string;
  sendByIso: string;
  openAtIso: string;
} {
  const errors: {
    title?: string;
    budgetInr?: string;
    joinByIso?: string;
    sendByIso?: string;
    openAtIso?: string;
  } = {};

  const trimmedTitle = state.title.trim();
  if (trimmedTitle.length === 0) {
    errors.title = 'Enter a room title up to 60 characters.';
  } else if (trimmedTitle.length > MAX_TITLE_LENGTH) {
    errors.title = `Keep the room title within ${MAX_TITLE_LENGTH} characters.`;
  }

  const rawBudget = state.budgetText.trim();
  const parsedNumber = rawBudget.length === 0 ? Number.NaN : Number(rawBudget);
  if (!Number.isFinite(parsedNumber) || !Number.isInteger(parsedNumber)) {
    errors.budgetInr = 'Enter a whole INR amount from ₹0 to ₹1,00,000.';
  } else if (parsedNumber < 0 || parsedNumber > MAX_BUDGET_INR) {
    errors.budgetInr = 'Budget must be between ₹0 and ₹1,00,000.';
  }
  const parsedBudget = Number.isFinite(parsedNumber)
    ? normalizeBudgetInr(parsedNumber)
    : 0;

  const joinByIso = istInputValueToIso(state.joinByInput);
  const sendByIso = istInputValueToIso(state.sendByInput);
  const openAtIso = istInputValueToIso(state.openAtInput);

  if (!joinByIso) {
    errors.joinByIso = 'Choose a valid join-by date and time (IST).';
  }
  if (!sendByIso) {
    errors.sendByIso = 'Choose a valid send-by date and time (IST).';
  }
  if (!openAtIso) {
    errors.openAtIso = 'Choose a valid letter-opening date and time (IST).';
  }

  const joinMs = joinByIso ? Date.parse(joinByIso) : Number.NaN;
  const sendMs = sendByIso ? Date.parse(sendByIso) : Number.NaN;
  const openMs = openAtIso ? Date.parse(openAtIso) : Number.NaN;

  if (Number.isFinite(joinMs) && Number.isFinite(sendMs) && joinMs >= sendMs) {
    errors.sendByIso = 'Send-by deadline must be after the join-by cutoff.';
  }
  if (Number.isFinite(sendMs) && Number.isFinite(openMs) && sendMs >= openMs) {
    errors.openAtIso = 'Open-letters time must be after the send-by deadline.';
  }

  return { errors, parsedBudget, joinByIso, sendByIso, openAtIso };
}

const GIFT_MODE_OPTIONS: ReadonlyArray<{ value: GiftMode; label: string; detail: string }> = [
  {
    value: 'bought',
    label: 'Bought gift',
    detail: 'Store-bought gift within budget. No street address is stored in Sledge.',
  },
  {
    value: 'handmade',
    label: 'Handmade gift',
    detail: 'Crafted or baked gift (works well with ₹0 rooms). No street address stored.',
  },
  {
    value: 'digital',
    label: 'Digital gift',
    detail: 'E-book, music, voucher, or digital note. No street address stored.',
  },
  {
    value: 'either',
    label: 'Bought, handmade, or digital',
    detail: 'Let givers choose any format. No street address is stored in Sledge.',
  },
];

const SETTLEMENT_OPTIONS: ReadonlyArray<{
  value: SettlementMode;
  label: string;
  detail: string;
}> = [
  {
    value: 'server-only',
    label: SETTLEMENT_MODE_LABELS['server-only'],
    detail: 'Records the draw commitment on Sledge servers only; no wallet or money pooling.',
  },
  {
    value: 'solana-devnet-memo',
    label: SETTLEMENT_MODE_LABELS['solana-devnet-memo'],
    detail: 'Publishes an optional devnet memo commitment hash for the draw; no funds or payments.',
  },
];

/**
 * Screen 03 — Room terms editor (create or update).
 * Validates title <=60, INR budget 0..100000 (₹0 accepted), chronological IST dates,
 * playing/non-playing host mode, gift/settlement modes, live TermsStrip preview,
 * and unsaved-change ConfirmDialog.
 */
export function TermsEditorScreen({ view, onIntent }: TermsEditorScreenProps) {
  const initialForm = useMemo(() => draftToFormState(view.draft), [view.draft]);
  const [form, setForm] = useState<EditorFormState>(initialForm);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);

  const formHeadingId = useId();
  const hostModeLegendId = useId();
  const giftModeLegendId = useId();
  const settlementLegendId = useId();

  useEffect(() => {
    setForm(draftToFormState(view.draft));
    setHasSubmitted(false);
    setDiscardDialogOpen(false);
  }, [view.mode, view.roomId, view.draft]);

  const localValidation = useMemo(() => validateFormState(form), [form]);

  const isDirty = useMemo(() => {
    if (view.hasUnsavedChanges) return true;
    return (
      form.title !== initialForm.title ||
      form.budgetText !== initialForm.budgetText ||
      form.joinByInput !== initialForm.joinByInput ||
      form.sendByInput !== initialForm.sendByInput ||
      form.openAtInput !== initialForm.openAtInput ||
      form.giftMode !== initialForm.giftMode ||
      form.settlementMode !== initialForm.settlementMode ||
      form.hostMode !== initialForm.hostMode
    );
  }, [form, initialForm, view.hasUnsavedChanges]);

  // Show unordered-date inline errors immediately (even on initial fixture load) and on edit/submit.
  const hasInitialDateOrderError = Boolean(
    localValidation.errors.joinByIso ||
      localValidation.errors.sendByIso ||
      localValidation.errors.openAtIso,
  );

  const visibleErrors: TermsValidationErrors = {
    title: hasSubmitted || isDirty ? localValidation.errors.title ?? view.errors?.title : view.errors?.title,
    budgetInr:
      hasSubmitted || isDirty
        ? localValidation.errors.budgetInr ?? view.errors?.budgetInr
        : view.errors?.budgetInr,
    joinByIso: localValidation.errors.joinByIso ?? view.errors?.joinByIso,
    sendByIso: localValidation.errors.sendByIso ?? view.errors?.sendByIso,
    openAtIso: localValidation.errors.openAtIso ?? view.errors?.openAtIso,
    form: view.errors?.form,
  };

  const livePreviewTerms = useMemo(
    () => ({
      title: form.title.trim() || 'Untitled exchange room',
      budgetInr: localValidation.parsedBudget,
      joinByIso: localValidation.joinByIso || view.draft.joinByIso,
      sendByIso: localValidation.sendByIso || view.draft.sendByIso,
      openAtIso: localValidation.openAtIso || view.draft.openAtIso,
      giftMode: form.giftMode,
      settlementMode: form.settlementMode,
    }),
    [form, localValidation, view.draft],
  );

  const handleRequestDiscard = () => {
    if (view.busy) return;
    if (isDirty) {
      setDiscardDialogOpen(true);
    } else {
      onIntent?.({ type: 'discard-terms', roomId: view.roomId });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (view.busy) return;
    setHasSubmitted(true);

    const { errors, parsedBudget, joinByIso, sendByIso, openAtIso } = validateFormState(form);
    const firstInvalidFieldName = errors.title
      ? 'room-title'
      : errors.budgetInr
        ? 'budget-inr'
        : errors.joinByIso
          ? 'join-by-ist'
          : errors.sendByIso
            ? 'send-by-ist'
            : errors.openAtIso
              ? 'open-at-ist'
              : null;

    if (firstInvalidFieldName) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${firstInvalidFieldName}"]`)?.focus();
      return;
    }

    onIntent?.({
      type: 'save-terms',
      roomId: view.roomId,
      draft: {
        title: form.title.trim(),
        budgetInr: parsedBudget,
        joinByIso,
        sendByIso,
        openAtIso,
        giftMode: form.giftMode,
        settlementMode: form.settlementMode,
        hostMode: form.hostMode,
      },
    });
  };

  const isCreate = view.mode === 'create';

  return (
    <LetterShell
      brandSubtitle={isCreate ? 'Create exchange room' : 'Edit room terms'}
      headerActions={
        <Button variant="ghost" disabled={view.busy} onClick={handleRequestDiscard}>
          {isDirty ? 'Discard changes' : 'Back to My letters'}
        </Button>
      }
      aside={
        <section
          aria-labelledby="terms-preview-heading"
          className="sledge-fold flex flex-col gap-4 p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Heading as="h2" id="terms-preview-heading">
                Live invitation preview
              </Heading>
              <Secondary className="mt-1 break-words text-pine/85">
                {livePreviewTerms.title}
              </Secondary>
            </div>
            <Stamp
              dateLabel={formatPostmarkFromIso(livePreviewTerms.sendByIso)}
              officeLabel="SLEDGE POST"
              decorative
            />
          </div>

          <div className="sledge-perforated pt-4">
            <TermsStrip terms={livePreviewTerms} />
          </div>

          <Secondary className="sledge-perforated pt-3 text-pine/85">
            Host role:{' '}
            <strong className="font-semibold text-pine">
              {form.hostMode === 'playing-host'
                ? 'Playing host (receives a match)'
                : 'Non-playing host (organiser only)'}
            </strong>
          </Secondary>
        </section>
      }
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        aria-labelledby={formHeadingId}
        className="flex flex-col gap-6"
      >
        <section className="sledge-fold flex flex-col gap-4 p-6">
          <Display id={formHeadingId}>
            {isCreate ? 'Set up room terms' : 'Update room terms'}
          </Display>
          <Body measure>
            Guests see these terms on their invite envelope before joining. Dates are displayed in
            IST (Asia/Kolkata) and must stay in join-by, send-by, open-letters order.
          </Body>

          {visibleErrors.form ? (
            <Notice tone="warning" verb="Check">
              {visibleErrors.form}
            </Notice>
          ) : null}

          {hasInitialDateOrderError ? (
            <Notice tone="warning" verb="Date order">
              Check your schedule: Join-by must come before Send-by, and Send-by must come before
              Open-letters.
            </Notice>
          ) : null}

          <TextField
            name="room-title"
            label="Room title"
            required
            maxLength={MAX_TITLE_LENGTH}
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder="e.g. Monsoon Book Club…"
            audience={{
              audience: 'shared',
              text: 'Shown on invite cards and room headers.',
            }}
            hint={`${form.title.length}/${MAX_TITLE_LENGTH} characters (tabular)`}
            error={visibleErrors.title}
          />

          <TextField
            name="budget-inr"
            label="Gift budget (INR)"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_BUDGET_INR}
            step={1}
            required
            value={form.budgetText}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, budgetText: event.target.value }))
            }
            placeholder="e.g. 700…"
            hint="Enter ₹0 for zero-cost or handmade exchanges, up to ₹1,00,000."
            error={visibleErrors.budgetInr}
            className="tabular-nums"
          />
        </section>

        <section aria-labelledby="schedule-inputs-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading as="h2" id="schedule-inputs-heading">
            Exchange schedule (IST)
          </Heading>
          <Secondary className="text-pine/85">
            All times use India Standard Time (Asia/Kolkata).
          </Secondary>

          <div className="grid grid-cols-1 gap-4">
            <TextField
              name="join-by-ist"
              label="Join-by cutoff (IST)"
              type="datetime-local"
              required
              value={form.joinByInput}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, joinByInput: event.target.value }))
              }
              error={visibleErrors.joinByIso}
              className="tabular-nums"
            />

            <TextField
              name="send-by-ist"
              label="Send-by deadline (IST)"
              type="datetime-local"
              required
              value={form.sendByInput}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, sendByInput: event.target.value }))
              }
              error={visibleErrors.sendByIso}
              className="tabular-nums"
            />

            <TextField
              name="open-at-ist"
              label="Open-letters time (IST)"
              type="datetime-local"
              required
              value={form.openAtInput}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, openAtInput: event.target.value }))
              }
              error={visibleErrors.openAtIso}
              className="tabular-nums"
            />
          </div>
        </section>

        <section className="sledge-fold flex flex-col gap-5 p-6">
          <fieldset aria-labelledby={hostModeLegendId} className="flex flex-col gap-2.5">
            <legend id={hostModeLegendId} className="text-base leading-6 font-semibold text-pine">
              Host participation
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    value: 'playing-host',
                    title: 'Playing host',
                    detail: 'Take a seat in the exchange, write a wish note, and draw a match.',
                  },
                  {
                    value: 'non-playing-host',
                    title: 'Non-playing host',
                    detail: 'Organiser only; manage invites and freeze admissions without a seat.',
                  },
                ] as const
              ).map((option) => (
                <label
                  key={option.value}
                  className={[
                    'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-3 touch-manipulation',
                    form.hostMode === option.value
                      ? 'border-pine bg-mist/60'
                      : 'border-pine/25 bg-paper hover:border-pine/60',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="host-mode"
                    value={option.value}
                    checked={form.hostMode === option.value}
                    onChange={() =>
                      setForm((prev) => ({ ...prev, hostMode: option.value }))
                    }
                    className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-pine"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold text-pine">{option.title}</span>
                    <span className="mt-0.5 block text-sm leading-5 text-pine/85">
                      {option.detail}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset aria-labelledby={giftModeLegendId} className="sledge-perforated flex flex-col gap-2.5 pt-4">
            <legend id={giftModeLegendId} className="text-base leading-6 font-semibold text-pine">
              Gift format
            </legend>
            <Secondary className="text-pine/85">
              {GIFT_MODE_LABELS[form.giftMode]}
            </Secondary>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {GIFT_MODE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={[
                    'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-3 touch-manipulation',
                    form.giftMode === option.value
                      ? 'border-pine bg-mist/60'
                      : 'border-pine/25 bg-paper hover:border-pine/60',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="gift-mode"
                    value={option.value}
                    checked={form.giftMode === option.value}
                    onChange={() =>
                      setForm((prev) => ({ ...prev, giftMode: option.value }))
                    }
                    className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-pine"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold text-pine">{option.label}</span>
                    <span className="mt-0.5 block text-sm leading-5 text-pine/85">
                      {option.detail}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset aria-labelledby={settlementLegendId} className="sledge-perforated flex flex-col gap-2.5 pt-4">
            <legend id={settlementLegendId} className="text-base leading-6 font-semibold text-pine">
              Draw commitment settlement
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SETTLEMENT_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={[
                    'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-3 touch-manipulation',
                    form.settlementMode === option.value
                      ? 'border-pine bg-mist/60'
                      : 'border-pine/25 bg-paper hover:border-pine/60',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="settlement-mode"
                    value={option.value}
                    checked={form.settlementMode === option.value}
                    onChange={() =>
                      setForm((prev) => ({ ...prev, settlementMode: option.value }))
                    }
                    className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-pine"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold text-pine">{option.label}</span>
                    <span className="mt-0.5 block text-sm leading-5 text-pine/85">
                      {option.detail}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            variant="primary"
            busy={view.busy}
            busyLabel="Saving room terms…"
          >
            {isCreate ? 'Save room terms' : 'Update room terms'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={view.busy}
            onClick={handleRequestDiscard}
          >
            {isDirty ? 'Discard changes' : 'Cancel'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={discardDialogOpen}
        title="Discard unsaved room terms?"
        description="Your edits to the title, budget, schedule, or modes will not be saved."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        tone="wax"
        onConfirm={() => {
          setDiscardDialogOpen(false);
          onIntent?.({ type: 'discard-terms', roomId: view.roomId });
        }}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </LetterShell>
  );
}
