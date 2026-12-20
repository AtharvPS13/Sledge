import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from './Button.tsx';
import { AudienceHint, CheckboxField } from './Fields.tsx';
import { Notice } from './Notice.tsx';
import { Body, Heading, Secondary } from './Typography.tsx';
import {
  toFinitePromptCount,
  toFinitePromptSkeletonCount,
  type LocalPromptIntent,
  type PromptBoardEntry,
  type PromptBoardState,
  type PromptChoice,
  type PromptComposerState,
  type PromptConsentState,
} from '../contracts/localPrompt.ts';

export interface PromptBoardProps {
  /** Viewer's room-scoped synthetic alias; never public identity. */
  viewerAlias: string;
  revision: number;
  canRefresh: boolean;
  consent: PromptConsentState;
  composer: PromptComposerState;
  board: PromptBoardState;
  onIntent?: (intent: LocalPromptIntent) => void;
  boardHeadingId?: string;
  className?: string;
}

const CHOICE_OPTIONS: ReadonlyArray<{
  value: PromptChoice;
  label: string;
  description: string;
}> = [
  {
    value: 'Books',
    label: 'Books',
    description: 'Share a warm reading pick with the room before the draw.',
  },
  {
    value: 'Cocoa',
    label: 'Cocoa',
    description: 'Share a cozy winter drink pick with the room before the draw.',
  },
] as const;

function renderBoardNotice(
  board: PromptBoardState,
  onIntent?: (intent: LocalPromptIntent) => void,
) {
  switch (board.kind) {
    case 'missing-board':
      return (
        <Notice tone="info" verb="Board unavailable">
          No prompt board array was provided for this seat. Seat approval alone does not opt you
          in.
        </Notice>
      );
    case 'empty':
      return (
        <Notice tone="info" verb="Empty board">
          Opted-in board is active with 0 preset responses so far.
        </Notice>
      );
    case 'loading':
      return (
        <Notice tone="info" verb="Loading">
          Reading the current room revision and visible preset responses.
        </Notice>
      );
    case 'cooldown': {
      const waitSeconds = toFinitePromptCount(board.retryAfterSeconds, 60);
      return (
        <Notice tone="warning" verb="Cooldown (429)">
          Wait {waitSeconds} seconds before posting another preset answer.
        </Notice>
      );
    }
    case 'limit-reached': {
      const used = toFinitePromptCount(board.postsUsed, 3);
      const max = Math.max(1, toFinitePromptCount(board.maxPosts, 3));
      return (
        <Notice tone="warning" verb="Limit reached">
          {used} of {max} preset responses used for this room, including posts removed when consent
          was withdrawn.
        </Notice>
      );
    }
    case 'stale-revision':
      return (
        <Notice
          tone="warning"
          verb="Stale revision"
          action={
            board.canRefresh ? (
              <Button data-action="secondary" variant="secondary" onClick={() => onIntent?.({ type: 'refresh' })}>
                {board.refreshLabel ?? 'Refresh room'}
              </Button>
            ) : undefined
          }
        >
          Another room update landed. Refresh the room directory before posting, hiding, or
          reporting.
        </Notice>
      );
    case 'blocked':
      return (
        <Notice tone="hold" verb="Personal block">
          {board.hideBeforeBlockNote}
        </Notice>
      );
    case 'paused':
      return (
        <Notice tone="hold" verb="Board paused">
          This room has an active safety hold or open case review; prompt posting and display are
          paused.
        </Notice>
      );
    case 'unavailable-reviewer':
      return (
        <Notice tone="hold" verb="Reviewers unavailable">
          At least two independent reviewers are required on duty before the preset prompt board can
          open.
        </Notice>
      );
    case 'post-draw':
      return (
        <Notice tone="info" verb="Draw started">
          Preset prompt responses are removed once the draw begins and never influence matching.
        </Notice>
      );
    case 'active':
    default:
      return null;
  }
}

function PromptEntryItem({
  entry,
  onIntent,
}: {
  entry: PromptBoardEntry;
  onIntent?: (intent: LocalPromptIntent) => void;
}) {
  if (entry.kind === 'hidden') {
    return (
      <li
        data-testid={`prompt-entry-${entry.contentId}`}
        className="flex flex-col gap-3 rounded-[12px] border-2 border-dashed border-pine/30 bg-mist/35 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0 flex-1">
          <p className="text-base leading-6 font-semibold text-pine">Hidden response</p>
          <Secondary className="mt-0.5 break-all tabular-nums text-pine/85">
            ID: {entry.contentId}
          </Secondary>
          <Secondary className="mt-1 text-pine/85">
            Choice and alias hidden for you. Content ID kept for private reporting.
          </Secondary>
        </div>

        {entry.canReport ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="secondary"
              aria-label={`Report hidden answer ${entry.contentId}`}
              onClick={() =>
                onIntent?.({ type: 'openReportPrompt', contentId: entry.contentId })
              }
            >
              Report
            </Button>
          </div>
        ) : null}
      </li>
    );
  }

  return (
    <li
      data-testid={`prompt-entry-${entry.contentId}`}
      className="flex flex-col gap-3 rounded-[12px] border-2 border-pine/25 bg-paper p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="break-words [overflow-wrap:anywhere] text-base leading-6 font-semibold text-pine">
            {entry.alias}
          </span>
          <span className="rounded-[8px] border border-pine/25 bg-mist px-2.5 py-0.5 text-sm leading-5 font-semibold text-pine">
            {entry.choice}
          </span>
        </div>
        <Secondary className="mt-1 break-all tabular-nums text-pine/85">
          Prompt: {entry.promptId} · ID: {entry.contentId}
        </Secondary>
      </div>

      {entry.canHide || entry.canReport ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          {entry.canHide ? (
            <Button
              variant="secondary"
              aria-label={`Hide answer from ${entry.alias}`}
              onClick={() =>
                onIntent?.({ type: 'hidePrompt', contentId: entry.contentId })
              }
            >
              Hide
            </Button>
          ) : null}
          {entry.canReport ? (
            <Button
              variant="secondary"
              aria-label={`Report answer from ${entry.alias}`}
              onClick={() =>
                onIntent?.({ type: 'openReportPrompt', contentId: entry.contentId })
              }
            >
              Report
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * Reusable B12 preset prompt board component for the local postcard pilot (#164).
 * Enforces explicit capability flags from props, separate reversible consent,
 * Books/Cocoa preset selection, and zero free-text, link, upload, or public-identity fields.
 */
export function PromptBoard({
  viewerAlias,
  revision,
  canRefresh,
  consent,
  composer,
  board,
  onIntent,
  boardHeadingId,
  className = '',
}: PromptBoardProps) {
  const consentHeadingId = useId();
  const composerHeadingId = useId();
  const generatedBoardHeadingId = useId();
  const resolvedBoardHeadingId = boardHeadingId ?? generatedBoardHeadingId;
  const choiceErrorId = useId();
  const firstChoiceRef = useRef<HTMLInputElement>(null);

  const [selectedChoice, setSelectedChoice] = useState<PromptChoice | ''>(
    composer.selectedChoice,
  );
  const [choiceError, setChoiceError] = useState<string | undefined>();

  useEffect(() => {
    setSelectedChoice(composer.selectedChoice);
    setChoiceError(undefined);
  }, [composer.selectedChoice, board.kind]);

  const safeRevision = toFinitePromptCount(revision, 0);
  const safePostsUsed = toFinitePromptCount(composer.postsUsed, 0);
  const safeMaxPosts = Math.max(1, toFinitePromptCount(composer.maxPosts, 3));
  const composerEnabled =
    consent.accepted && composer.canPostPrompt && !composer.busy;

  const handlePostSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!composerEnabled) return;
    if (!selectedChoice) {
      setChoiceError('Choose Books or Cocoa before posting.');
      firstChoiceRef.current?.focus();
      return;
    }
    setChoiceError(undefined);
    onIntent?.({
      type: 'prompt',
      promptId: composer.promptId,
      choice: selectedChoice,
    });
  };

  const promptsList = 'prompts' in board && Array.isArray(board.prompts) ? board.prompts : null;

  return (
    <div className={['flex flex-col gap-6', className].filter(Boolean).join(' ')}>
      <section
        aria-labelledby={consentHeadingId}
        className="sledge-fold flex flex-col gap-4 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Heading as="h2" id={consentHeadingId}>
              Preset prompt consent
            </Heading>
            <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
              Room alias: <strong className="font-semibold text-pine">{viewerAlias}</strong> ·
              Policy v{consent.policyVersion} · Rev {safeRevision}
            </Secondary>
          </div>
          {canRefresh ? (
            <Button variant="ghost" onClick={() => onIntent?.({ type: 'refresh' })}>
              Refresh
            </Button>
          ) : null}
        </div>

        <div>
          <AudienceHint
            audience="shared"
            text="Only your room alias and Books/Cocoa preset appear—never public identity, free text, or links."
          />
        </div>

        <Body className="text-sm leading-5 text-pine/90">
          Seat approval alone does not opt you in. Opting in is separate and reversible:
          withdrawing consent removes your prior answers from display even after a later re-opt-in.
          Prompt answers never influence matching and stay only in this disposable room row.
        </Body>

        <CheckboxField
          name="prompt-consent"
          label={`Opt in to preset room prompts (policy v${consent.policyVersion})`}
          hint={
            consent.accepted
              ? 'Opted in: your Books or Cocoa answers are shown to opted-in seats before the draw.'
              : 'Opted out: seat approval alone does not opt you in.'
          }
          checked={consent.accepted}
          disabled={!consent.canToggleConsent || Boolean(consent.busy)}
          onChange={(event) =>
            onIntent?.({
              type: 'promptConsent',
              policyVersion: consent.policyVersion,
              accepted: event.target.checked,
            })
          }
        />
      </section>

      <section
        aria-labelledby={composerHeadingId}
        className="sledge-fold flex flex-col gap-4 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="min-w-0 flex-1">
            <Heading as="h2" id={composerHeadingId}>
              Books or Cocoa?
            </Heading>
            <Secondary className="mt-1 text-pine/85">
              Preset prompt ({composer.promptId}) · 60-second cooldown · up to {safeMaxPosts} posts
              per member including withdrawn posts
            </Secondary>
          </div>
          <span className="shrink-0 rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold tabular-nums text-pine">
            {safePostsUsed} / {safeMaxPosts} used
          </span>
        </div>

        <form noValidate onSubmit={handlePostSubmit} className="flex flex-col gap-4">
          <fieldset
            aria-describedby={choiceError ? choiceErrorId : undefined}
            className="m-0 flex flex-col gap-2 border-0 p-0"
          >
            <legend className="text-base leading-6 font-medium text-pine">
              Choose one preset option
            </legend>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CHOICE_OPTIONS.map((option, index) => {
                const checked = selectedChoice === option.value;
                const optionLabelId = `${composerHeadingId}-choice-${option.value}-label`;
                const optionDescId = `${composerHeadingId}-choice-${option.value}-desc`;
                return (
                  <label
                    key={option.value}
                    className={[
                      'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-2.5 touch-manipulation',
                      checked
                        ? 'border-pine bg-mist/60'
                        : 'border-pine/25 bg-paper hover:border-pine/60',
                      !composerEnabled ? 'cursor-not-allowed opacity-65' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <input
                      ref={index === 0 ? firstChoiceRef : undefined}
                      type="radio"
                      name="prompt-choice"
                      value={option.value}
                      checked={checked}
                      disabled={!composerEnabled}
                      aria-labelledby={optionLabelId}
                      aria-describedby={optionDescId}
                      aria-invalid={Boolean(choiceError) || undefined}
                      onChange={() => {
                        setSelectedChoice(option.value);
                        setChoiceError(undefined);
                      }}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-pine"
                    />
                    <span className="min-w-0">
                      <span id={optionLabelId} className="block text-base leading-6 font-semibold text-pine">
                        {option.label}
                      </span>
                      <span id={optionDescId} className="block text-sm leading-5 text-pine/85">
                        {option.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            {choiceError ? (
              <p
                id={choiceErrorId}
                role="alert"
                className="text-sm leading-5 font-medium text-wax"
              >
                {choiceError}
              </p>
            ) : null}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              data-action="primary"
              variant="primary"
              disabled={!composerEnabled}
              busy={Boolean(composer.busy)}
              busyLabel="Posting…"
            >
              Post preset answer
            </Button>
          </div>
        </form>
      </section>

      <section
        aria-labelledby={resolvedBoardHeadingId}
        className="sledge-fold flex flex-col gap-4 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <Heading as="h2" id={resolvedBoardHeadingId}>
            {board.headline}
          </Heading>
          <Body className="text-pine/90">{board.explanation}</Body>
        </div>

        {renderBoardNotice(board, onIntent)}

        {board.kind === 'loading' ? (
          <ul aria-hidden="true" className="flex flex-col gap-3">
            {Array.from(
              { length: toFinitePromptSkeletonCount(board.skeletonCount, 3) },
              (_, index) => (
                <li
                  key={index}
                  className="h-20 rounded-[12px] border border-pine/20 bg-mist/45"
                />
              ),
            )}
          </ul>
        ) : null}

        {promptsList && promptsList.length > 0 ? (
          <ul aria-label="Preset prompt responses" className="flex flex-col gap-3">
            {promptsList.map((entry) => (
              <PromptEntryItem key={entry.contentId} entry={entry} onIntent={onIntent} />
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
