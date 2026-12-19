import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { StationShell } from '../site/Station.tsx'
import { Poster } from '../site/Discover.tsx'
import { Dropdown } from '../site/Dropdown.tsx'
import { Button } from '../../../packages/ui/src/components/Button.tsx'
import { AudienceHint, CheckboxField } from '../../../packages/ui/src/components/Fields.tsx'
import { Notice } from '../../../packages/ui/src/components/Notice.tsx'
import { Body, DateLine, Heading, Secondary } from '../../../packages/ui/src/components/Typography.tsx'
import { pilotNames as names } from './shared.ts'
import { names as players } from './shared.ts'

type PromptId = 'BooksOrCocoa'
type PromptChoice = 'Books' | 'Cocoa'
type PromptReportCategory = 'Harassment' | 'Privacy' | 'Other'
type PromptBoardEntry =
  | {
      kind: 'visible'
      contentId: string
      promptId: PromptId
      choice: PromptChoice
      alias: string
      canHide: boolean
      canReport: boolean
    }
  | {
      kind: 'hidden'
      contentId: string
      canReport: boolean
    }
type PromptConsentState = {
  policyVersion: 1
  accepted: boolean
  canToggleConsent: boolean
  busy?: boolean
}
type PromptComposerState = {
  promptId: PromptId
  selectedChoice: PromptChoice | ''
  canPostPrompt: boolean
  postsUsed: number
  maxPosts: number
  cooldownSecondsRemaining?: number
  busy?: boolean
}
type PromptBoardState =
  | { kind: 'missing-board'; headline: string; explanation: string }
  | { kind: 'empty'; headline: string; explanation: string; prompts: readonly [] }
  | { kind: 'active'; headline: string; explanation: string; prompts: readonly PromptBoardEntry[] }
  | {
      kind: 'cooldown'
      headline: string
      explanation: string
      retryAfterSeconds: number
      prompts: readonly PromptBoardEntry[]
    }
  | {
      kind: 'limit-reached'
      headline: string
      explanation: string
      postsUsed: number
      maxPosts: number
      prompts: readonly PromptBoardEntry[]
    }
  | {
      kind: 'stale-revision'
      headline: string
      explanation: string
      canRefresh: boolean
      refreshLabel?: string
      prompts: readonly PromptBoardEntry[]
    }
  | {
      kind: 'blocked'
      headline: string
      explanation: string
      hideBeforeBlockNote: string
      prompts: readonly PromptBoardEntry[]
    }
  | { kind: 'paused'; headline: string; explanation: string }
  | { kind: 'post-draw'; headline: string; explanation: string }
type PromptReportSheetState =
  | { kind: 'closed' }
  | {
      kind: 'open'
      presentation?: 'panel' | 'dialog'
      contentId: string
      entryKind: 'visible' | 'hidden'
      targetAlias?: string
      selectedCategory: PromptReportCategory | ''
      error?: string
      busy?: boolean
    }
  | {
      kind: 'submitted'
      presentation?: 'panel' | 'dialog'
      contentId: string
      category: PromptReportCategory
      redactedCaseRef: string
      confirmationMessage: string
      submittedAtIso?: string
    }
type LocalPromptIntent =
  | { type: 'promptConsent'; policyVersion: 1; accepted: boolean }
  | { type: 'prompt'; promptId: PromptId; choice: PromptChoice }
  | { type: 'hidePrompt'; contentId: string }
  | { type: 'openReportPrompt'; contentId: string }
  | { type: 'closeReportPrompt' }
  | { type: 'reportPrompt'; contentId: string; category: PromptReportCategory }
  | { type: 'refresh' }
  | { type: 'reviewDecision'; caseId: string; action: string; reason: string }

const CHOICE_OPTIONS: ReadonlyArray<{
  value: PromptChoice
  label: string
  description: string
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
]

function renderBoardNotice(board: PromptBoardState, onIntent?: (intent: LocalPromptIntent) => void) {
  switch (board.kind) {
    case 'missing-board':
      return (
        <Notice tone="info" verb="Board unavailable">
          No prompt board array was provided for this seat. Seat approval alone does not opt you in.
        </Notice>
      )
    case 'empty':
      return (
        <Notice tone="info" verb="Empty board">
          Opted-in board is active with 0 preset responses so far.
        </Notice>
      )
    case 'cooldown':
      return (
        <Notice tone="warning" verb="Cooldown (429)">
          Wait {board.retryAfterSeconds} seconds before posting another preset answer.
        </Notice>
      )
    case 'limit-reached':
      return (
        <Notice tone="warning" verb="Limit reached">
          {board.postsUsed} of {board.maxPosts} preset responses used for this room, including posts
          removed when consent was withdrawn.
        </Notice>
      )
    case 'stale-revision':
      return (
        <Notice
          tone="warning"
          verb="Stale revision"
          action={
            board.canRefresh ? (
              <Button variant="secondary" onClick={() => onIntent?.({ type: 'refresh' })}>
                {board.refreshLabel ?? 'Refresh room'}
              </Button>
            ) : undefined
          }
        >
          Another room update landed. Refresh the room directory before posting, hiding, or reporting.
        </Notice>
      )
    case 'blocked':
      return (
        <Notice tone="hold" verb="Personal block">
          {board.hideBeforeBlockNote}
        </Notice>
      )
    case 'paused':
      return (
        <Notice tone="hold" verb="Board paused">
          This room has an active safety hold, open case review, or fewer than two independent
          reviewers; prompt posting and display are paused.
        </Notice>
      )
    case 'post-draw':
      return (
        <Notice tone="info" verb="Draw started">
          Preset prompt responses are removed once the draw begins and never influence matching.
        </Notice>
      )
    case 'active':
    default:
      return null
  }
}

function PromptEntryItem({
  entry,
  onIntent,
}: {
  entry: PromptBoardEntry
  onIntent?: (intent: LocalPromptIntent) => void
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
              onClick={() => onIntent?.({ type: 'openReportPrompt', contentId: entry.contentId })}
            >
              Report
            </Button>
          </div>
        ) : null}
      </li>
    )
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
              onClick={() => onIntent?.({ type: 'hidePrompt', contentId: entry.contentId })}
            >
              Hide
            </Button>
          ) : null}
          {entry.canReport ? (
            <Button
              variant="secondary"
              aria-label={`Report answer from ${entry.alias}`}
              onClick={() => onIntent?.({ type: 'openReportPrompt', contentId: entry.contentId })}
            >
              Report
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

function PromptBoard({
  viewerAlias,
  revision,
  canRefresh,
  consent,
  composer,
  board,
  onIntent,
  className = '',
}: {
  viewerAlias: string
  revision: number
  canRefresh: boolean
  consent: PromptConsentState
  composer: PromptComposerState
  board: PromptBoardState
  onIntent?: (intent: LocalPromptIntent) => void
  className?: string
}) {
  const consentHeadingId = useId()
  const composerHeadingId = useId()
  const boardHeadingId = useId()
  const choiceErrorId = useId()
  const firstChoiceRef = useRef<HTMLInputElement>(null)
  const [selectedChoice, setSelectedChoice] = useState<PromptChoice | ''>(composer.selectedChoice)
  const [choiceError, setChoiceError] = useState<string | undefined>()

  useEffect(() => {
    setSelectedChoice(composer.selectedChoice)
    setChoiceError(undefined)
  }, [composer.selectedChoice, board.kind])

  const composerEnabled = consent.accepted && composer.canPostPrompt && !composer.busy
  const handlePostSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!composerEnabled) return
    if (!selectedChoice) {
      setChoiceError('Choose Books or Cocoa before posting.')
      firstChoiceRef.current?.focus()
      return
    }
    setChoiceError(undefined)
    onIntent?.({ type: 'prompt', promptId: composer.promptId, choice: selectedChoice })
  }
  const promptsList = 'prompts' in board ? board.prompts : null

  return (
    <div className={['flex flex-col gap-6', className].filter(Boolean).join(' ')}>
      <section aria-labelledby={consentHeadingId} className="sledge-fold flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Heading as="h2" id={consentHeadingId}>
              Preset prompt consent
            </Heading>
            <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
              Room alias: <strong className="font-semibold text-pine">{viewerAlias}</strong> · Policy v
              {consent.policyVersion} · Rev {revision}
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
          Seat approval alone does not opt you in. Opting in is separate and reversible: withdrawing
          consent removes your prior answers from display even after a later re-opt-in. Prompt
          answers never influence matching and stay only in this disposable room row.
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

      <section aria-labelledby={composerHeadingId} className="sledge-fold flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="min-w-0 flex-1">
            <Heading as="h2" id={composerHeadingId}>
              Books or Cocoa?
            </Heading>
            <Secondary className="mt-1 text-pine/85">
              Preset prompt ({composer.promptId}) · 60-second cooldown · up to {composer.maxPosts} posts
              per member including withdrawn posts
            </Secondary>
          </div>
          <span className="shrink-0 rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold tabular-nums text-pine">
            {composer.postsUsed} / {composer.maxPosts} used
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
                const checked = selectedChoice === option.value
                const optionLabelId = `${composerHeadingId}-choice-${option.value}-label`
                const optionDescId = `${composerHeadingId}-choice-${option.value}-desc`
                return (
                  <label
                    key={option.value}
                    className={[
                      'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-2.5 touch-manipulation',
                      checked ? 'border-pine bg-mist/60' : 'border-pine/25 bg-paper hover:border-pine/60',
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
                        setSelectedChoice(option.value)
                        setChoiceError(undefined)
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
                )
              })}
            </div>
            {choiceError ? (
              <p id={choiceErrorId} role="alert" className="text-sm leading-5 font-medium text-wax">
                {choiceError}
              </p>
            ) : null}
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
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

      <section aria-labelledby={boardHeadingId} className="sledge-fold flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <Heading as="h2" id={boardHeadingId}>
            {board.headline}
          </Heading>
          <Body className="text-pine/90">{board.explanation}</Body>
        </div>
        {renderBoardNotice(board, onIntent)}
        {promptsList && promptsList.length > 0 ? (
          <ul aria-label="Preset prompt responses" className="flex flex-col gap-3">
            {promptsList.map((entry) => (
              <PromptEntryItem key={entry.contentId} entry={entry} onIntent={onIntent} />
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  )
}

const titles = {
  Books: 'The Midnight Readers',
  Indie: 'A Very Indie Christmas',
  Handmade: 'Christmas Without Money',
}
type PromptApiItem =
  | { contentId: string; hidden: true }
  | { contentId: string; promptId: 'BooksOrCocoa'; choice: 'Books' | 'Cocoa'; alias: string }
type PromptCaseEvidenceItem = {
  contentId: string
  promptId: 'BooksOrCocoa'
  choice: 'Books' | 'Cocoa'
}
type Card = {
  id: string
  theme: keyof typeof titles
  revision: number
  count: number
  deadline: number
  status: string
  version?: number
  readyCount: number
  ready: boolean
  sent?: boolean
  arrived?: boolean
  received?: boolean
  avoid?: string[]
  preference?: string
  recipient?: string
  style?: string
  postcard?: { art: string; greeting: string }
  owner: boolean
  eligible: boolean
  alias?: string
  state?: string
  requests?: string[]
  prompts?: PromptApiItem[]
  peers?: { alias: string; hidden: boolean; reported: boolean }[]
  appeals?: string[]
  cases?: {
    id: string
    category: string
    alias: string
    prompt?: PromptCaseEvidenceItem
    action?: string
    appealed: boolean
    canReview: boolean
  }[]
}
type PromptOverride =
  | { roomId: string; kind: 'cooldown'; retryAfterSeconds: number }
  | { roomId: string; kind: 'stale-revision'; message?: string }
  | { roomId: string; kind: 'limit-reached' }
  | { roomId: string; kind: 'paused' }
  | { roomId: string; kind: 'post-draw' }
  | { roomId: string; kind: 'forbidden'; message: string }

const REPORT_CATEGORIES: ReadonlyArray<{
  value: PromptReportCategory
  label: string
  description: string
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
]

function PromptReportDialog({
  state,
  onSubmit,
  onClose,
  onRefresh,
}: {
  state: PromptReportSheetState
  onSubmit: (contentId: string, category: PromptReportCategory) => void
  onClose: () => void
  onRefresh: () => void
}) {
  const headingId = useId()
  const categoryErrorId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const firstRadioRef = useRef<HTMLInputElement>(null)
  const [category, setCategory] = useState<PromptReportCategory | ''>('')
  const [localError, setLocalError] = useState<string | undefined>()

  useEffect(() => {
    if (state.kind === 'open') {
      setCategory(state.selectedCategory)
      setLocalError(state.error)
    } else {
      setLocalError(undefined)
    }
  }, [state])

  const open = state.kind !== 'closed'
  const isBusy = state.kind === 'open' && Boolean(state.busy)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) {
        const active = document.activeElement
        if (active instanceof HTMLElement && active !== document.body) {
          previousFocusRef.current = active
        }
        dialog.showModal()
      }
      if (!dialog.contains(document.activeElement)) {
        const firstFocusable = dialog.querySelector<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        ;(firstFocusable ?? dialog).focus()
      }
      return
    }
    if (dialog.open) dialog.close()
    const trigger = previousFocusRef.current
    if (trigger && trigger.isConnected) trigger.focus()
    previousFocusRef.current = null
  }, [open, state.kind])

  useEffect(() => {
    return () => {
      if (dialogRef.current?.open) dialogRef.current.close()
    }
  }, [])

  if (state.kind === 'closed') {
    return <dialog ref={dialogRef} aria-hidden="true" className="hidden" />
  }

  const handleClose = () => {
    if (!isBusy) onClose()
  }

  let body: ReactNode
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
    )
  } else {
    const errorMessage = state.error ?? localError
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (isBusy) return
      if (!category) {
        setLocalError('Choose a category before sending this private report.')
        firstRadioRef.current?.focus()
        return
      }
      setLocalError(undefined)
      onSubmit(state.contentId, category)
    }
    body = (
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Heading as="h2" id={headingId}>
            Report preset prompt answer
          </Heading>
          <Secondary className="break-words tabular-nums text-pine/85">
            Content ID: <span className="break-all font-medium text-pine">{state.contentId}</span>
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
              const checked = category === option.value
              const labelId = `${headingId}-cat-${option.value}-label`
              const descId = `${headingId}-cat-${option.value}-desc`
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
                      setCategory(option.value)
                      setLocalError(undefined)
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
              )
            })}
          </div>
          {errorMessage ? (
            <p id={categoryErrorId} role="alert" className="text-sm leading-5 font-medium text-wax">
              {errorMessage}
            </p>
          ) : null}
        </fieldset>
        <div className="sledge-perforated flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" disabled={isBusy} onClick={handleClose}>
            Cancel
          </Button>
          {state.error ? (
            <Button variant="secondary" disabled={isBusy} onClick={onRefresh}>
              Refresh room
            </Button>
          ) : null}
          <Button type="submit" variant="wax" busy={isBusy} busyLabel="Sending report…">
            Send private report
          </Button>
        </div>
      </form>
    )
  }

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={headingId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          handleClose()
        }
      }}
      onCancel={(event) => {
        event.preventDefault()
        handleClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) handleClose()
      }}
      className="prompt-dialog m-auto w-[min(calc(100%-2rem),34rem)] overscroll-contain rounded-[12px] border-2 border-pine bg-paper p-6 text-pine shadow-none"
    >
      {body}
    </dialog>
  )
}
const motifs = ['Stars', 'Pines', 'Moon']
function Postcard({ art, greeting }: { art: string; greeting: string }) {
  return (
    <div className="ticket">
      <svg viewBox="0 0 240 108" role="img" aria-label={art}>
        <rect width="240" height="108" rx="9" fill="#14352f" />
        <circle cx="170" cy="34" r="21" fill="#f7cb66" />
        {art === 'Moon' && <circle cx="179" cy="29" r="19" fill="#14352f" />}
        {(art === 'Stars' ? [34, 72, 110, 208, 140] : [43, 113]).map((x, i) => (
          <path
            key={x}
            fill="#fff9e9"
            transform={'translate(' + x + ' ' + (18 + (i % 3) * 12) + ')'}
            d="M0 -7 L2 -2 7 0 2 2 0 7 -2 2 -7 0 -2 -2Z"
          />
        ))}
        <path d="M0 90 Q50 60 120 83 T240 78 V108 H0Z" fill="#dcece9" />
        {(art === 'Pines' ? [22, 45, 68, 95, 115, 199, 221] : [46, 79]).map((x) => (
          <path
            key={x}
            transform={'translate(' + x + ' 84)'}
            d="M0 -44 L-10 -25 -5 -25 -17 -5 -3 -5 -3 0 3 0 3 -5 17 -5 5 -25 10 -25Z"
            fill="#fff9e9"
          />
        ))}
      </svg>
      <h2>{greeting}</h2>
    </div>
  )
}
function Play({ r, update }: { r: Card; update: (body?: object) => void }) {
  const [art, setArt] = useState(r.style ?? 'Stars')
  const [greeting, setGreeting] = useState('Warm wishes')
  const act = (type: string, extra = {}) => update({ type, id: r.id, revision: r.revision, ...extra })
  if (r.state !== 'Approved') return null
  if (r.status === 'Complete') return <p>Exchange complete</p>
  if (r.status === 'Paused' || r.status === 'Hold') return <p>Exchange on hold. Sending is disabled.</p>
  if (r.status === 'Open' || r.status === 'Full')
    return r.owner ? (
      <Button disabled={r.count < 4} onClick={() => act('lock')}>
        Lock postcard roster
      </Button>
    ) : (
      <p>Waiting for the host to lock the roster.</p>
    )
  return (
    <>
      {r.status === 'Confirming' && (
        <>
          <h2>Choose a postcard style</h2>
          <p>
            {r.readyCount} of {r.count} ready
          </p>
          {r.ready && <strong>Ready</strong>}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              act('ready', { preference: f.get('preference'), avoid: f.getAll('avoid') })
            }}
          >
            <Dropdown label="Preferred illustration" name="preference" defaultValue={r.preference} options={motifs}/>
            <details>
              <summary>Private exclusions</summary>
              {r.peers?.map((a) => (
                <label key={a.alias}>
                  <input
                    name="avoid"
                    type="checkbox"
                    value={a.alias}
                    defaultChecked={r.avoid?.includes(a.alias)}
                  />{' '}
                  {a.alias}
                </label>
              ))}
            </details>
            <Button type="submit">Confirm preference</Button>
          </form>
          {r.owner && (
            <Button disabled={r.readyCount !== r.count} onClick={() => act('draw')}>
              Draw postcard names
            </Button>
          )}
        </>
      )}
      {r.status === 'Sending' && (
        <>
          <p>Draw {r.version}</p>
          {r.sent ? (
            <strong>Postcard sent</strong>
          ) : r.recipient ? (
            <section>
              <h2>For {r.recipient}</h2>
              <p>Preferred illustration · {r.style}</p>
              <Dropdown label="Illustration" value={art} onChange={setArt} options={motifs}/>
              <Dropdown label="Greeting" value={greeting} onChange={setGreeting}
                options={['Warm wishes', 'Happy holidays', 'Sending cheer']}/>
              <Postcard art={art} greeting={greeting} />
              <Button onClick={() => act('send', { art, greeting, version: r.version })}>
                Send postcard
              </Button>
              <Button variant="secondary" onClick={() => update()}>
                Hide assignment
              </Button>
            </section>
          ) : (
            <Button onClick={() => act('reveal')}>Open assignment</Button>
          )}
          {r.received ? (
            <strong>Postcard received</strong>
          ) : r.postcard ? (
            <section>
              <h2>From your Santa</h2>
              <Postcard {...r.postcard} />
              <Button onClick={() => act('receive', { version: r.version })}>Acknowledge postcard</Button>
            </section>
          ) : r.arrived ? (
            <Button onClick={() => act('inbox')}>Read postcard</Button>
          ) : (
            <p>Waiting for your postcard</p>
          )}
        </>
      )}
      <details>
        <summary>Leave exchange</summary>
        <p>Leaving ends your access and may pause the exchange.</p>
        <Button variant="wax" onClick={() => act('leave')}>
          Confirm departure
        </Button>
      </details>
    </>
  )
}
function Safety({ r, update }: { r: Card; update: (body: object) => void }) {
  const [target, pick] = useState('')
  const peer = r.peers?.find((p) => p.alias === target) ?? r.peers?.[0]
  const ref = { id: r.id, revision: r.revision }
  return (
    <>
      {peer && (
        <details>
          <summary>Safety and help</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              update({
                ...ref,
                type: 'report',
                alias: peer.alias,
                category: new FormData(e.currentTarget).get('category'),
              })
            }}
          >
            <Dropdown label="Room alias to report" value={peer.alias} onChange={pick}
              options={r.peers?.map(p => p.alias) ?? []}/>
            {peer.hidden ? (
              <p>Hidden</p>
            ) : (
              <Button
                variant="secondary"
                onClick={() => update({ ...ref, type: 'block', alias: peer.alias })}
              >
                Hide and block
              </Button>
            )}
            {peer.reported ? (
              <p role="status">Report recorded</p>
            ) : (
              <>
                <Dropdown label="Category" name="category" options={['Harassment', 'Privacy', 'Other']}/>
                <Button type="submit">Report privately</Button>
              </>
            )}
          </form>
        </details>
      )}
      {r.appeals?.map((caseId) => (
        <Button key={caseId} onClick={() => update({ ...ref, type: 'appeal', caseId })}>
          Appeal decision
        </Button>
      ))}
      {r.cases?.map((c) => (
        <form
          key={c.id}
          onSubmit={(e) => {
            e.preventDefault()
            update({
              ...ref,
              type: 'review',
              caseId: c.id,
              ...Object.fromEntries(new FormData(e.currentTarget)),
            })
          }}
        >
          <strong>
            {c.alias} · {c.category} · {c.action ?? 'Open'}
          </strong>
          {c.prompt && (
            <div className="prompt-evidence" data-testid={`case-prompt-evidence-${c.id}`}>
              <p>
                Preset prompt evidence: <span translate="no">{c.prompt.promptId}</span> ·{' '}
                <strong>{c.prompt.choice}</strong>
              </p>
              <p className="tabular-nums">Content ID: {c.prompt.contentId}</p>
            </div>
          )}
          {c.appealed && <p>Independent appeal</p>}
          {c.canReview && (
            <>
              <Dropdown label="Decision" name="action" options={['Quarantine', 'Suspend', 'Restore']}/>
              <Dropdown label="Reason" name="reason" required
                options={[['', 'Choose a reason'], 'Safety', 'Evidence reviewed', 'Appeal upheld']}/>
              <Button type="submit">Record decision</Button>
            </>
          )}
        </form>
      ))}
    </>
  )
}
function buildPromptModels({
  r,
  activeOverride,
  optedIn,
  reportedIds,
  promptBusy,
}: {
  r: Card
  activeOverride: PromptOverride | null
  optedIn: boolean
  reportedIds: Record<string, true>
  promptBusy: boolean
}): { consent: PromptConsentState; composer: PromptComposerState; board: PromptBoardState } {
  const beforeDraw = r.status === 'Open' || r.status === 'Full' || r.status === 'Confirming'
  const isPausedStatus = r.status === 'Paused' || r.status === 'Hold'
  const entries: PromptBoardEntry[] = (r.prompts ?? []).map((item) =>
    'hidden' in item
      ? {
          kind: 'hidden',
          contentId: item.contentId,
          canReport: !reportedIds[item.contentId],
        }
      : {
          kind: 'visible',
          contentId: item.contentId,
          promptId: item.promptId,
          choice: item.choice,
          alias: item.alias,
          canHide: item.alias !== r.alias,
          canReport: item.alias !== r.alias && !reportedIds[item.contentId],
        },
  )
  const ownVisibleCount = (r.prompts ?? []).filter(
    (item) => !('hidden' in item) && item.alias === r.alias,
  ).length
  const postsUsed = activeOverride?.kind === 'limit-reached' ? 3 : ownVisibleCount
  const canPostPrompt =
    beforeDraw &&
    !isPausedStatus &&
    r.prompts !== undefined &&
    activeOverride?.kind !== 'cooldown' &&
    activeOverride?.kind !== 'limit-reached' &&
    activeOverride?.kind !== 'stale-revision' &&
    !promptBusy

  const consent: PromptConsentState = {
    policyVersion: 1,
    accepted: r.prompts !== undefined || optedIn,
    canToggleConsent: beforeDraw && !isPausedStatus && !promptBusy,
    busy: promptBusy,
  }
  const composer: PromptComposerState = {
    promptId: 'BooksOrCocoa',
    selectedChoice: '',
    canPostPrompt,
    postsUsed,
    maxPosts: 3,
    ...(activeOverride?.kind === 'cooldown'
      ? { cooldownSecondsRemaining: activeOverride.retryAfterSeconds }
      : {}),
    busy: promptBusy,
  }

  let board: PromptBoardState
  if (activeOverride?.kind === 'post-draw') {
    board = {
      kind: 'post-draw',
      headline: 'Draw started — prompt board removed',
      explanation: 'Preset prompt responses are shown only before the draw and never influence matching.',
    }
  } else if (isPausedStatus || activeOverride?.kind === 'paused') {
    board = {
      kind: 'paused',
      headline: 'Board paused',
      explanation:
        'Prompt posting and display are paused while the room is on hold, under case review, or awaiting at least two independent reviewers.',
    }
  } else if (activeOverride?.kind === 'cooldown') {
    board = {
      kind: 'cooldown',
      headline: `Wait ${activeOverride.retryAfterSeconds} seconds before posting again`,
      explanation: 'The pilot rate limit allows at most one preset answer every 60 seconds per member.',
      retryAfterSeconds: activeOverride.retryAfterSeconds,
      prompts: entries,
    }
  } else if (activeOverride?.kind === 'stale-revision') {
    board = {
      kind: 'stale-revision',
      headline: 'Room revision is out of date',
      explanation:
        activeOverride.message ??
        'Another room update landed. Refresh the room before posting, hiding, or reporting.',
      canRefresh: true,
      refreshLabel: 'Refresh room',
      prompts: entries,
    }
  } else if (activeOverride?.kind === 'limit-reached') {
    board = {
      kind: 'limit-reached',
      headline: '3-post room limit reached',
      explanation:
        'Each member may post at most 3 preset answers per room, including posts removed when consent was withdrawn.',
      postsUsed: 3,
      maxPosts: 3,
      prompts: entries,
    }
  } else if (r.prompts === undefined) {
    board = {
      kind: 'missing-board',
      headline: 'Prompt board unavailable',
      explanation:
        'Seat approval alone does not opt you in. Accept prompt consent (policy v1) to view or post preset answers.',
    }
  } else if (r.peers?.some((peer) => peer.hidden)) {
    board = {
      kind: 'blocked',
      headline: 'Personal block active',
      explanation: 'Personal blocks suppress prompt visibility in both directions.',
      hideBeforeBlockNote:
        'Hide an answer before blocking that member if you want to keep its hidden placeholder ID for private reporting.',
      prompts: entries,
    }
  } else if (entries.length === 0) {
    board = {
      kind: 'empty',
      headline: 'No preset answers yet',
      explanation: 'You are opted in and the board is open. Choose Books or Cocoa to post a room answer.',
      prompts: [],
    }
  } else {
    board = {
      kind: 'active',
      headline: 'Preset prompt board',
      explanation:
        'Only preset choices and room aliases appear here. Hiding an answer keeps its content ID for private reporting.',
      prompts: entries,
    }
  }

  return { consent, composer, board }
}

export function Directory({ token, profile }: { token: string; profile: string }) {
  const generation = useRef(0)
  const [cards, setCards] = useState<Card[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [detail, select] = useState(location.hash.slice(1))
  const [promptOverride, setPromptOverride] = useState<PromptOverride | null>(null)
  const [promptBusy, setPromptBusy] = useState(false)
  const [reportSheet, setReportSheet] = useState<PromptReportSheetState>({ kind: 'closed' })
  const [reportedIds, setReportedIds] = useState<Record<string, true>>({})
  const [optedInRooms, setOptedInRooms] = useState<Record<string, boolean>>({})
  const [promptResetNonce, setPromptResetNonce] = useState(0)

  function clearPromptPrivateState() {
    setPromptOverride(null)
    setPromptBusy(false)
    setReportSheet({ kind: 'closed' })
    setReportedIds({})
    setOptedInRooms({})
    setPromptResetNonce((n) => n + 1)
  }

  function syncOptedInRooms(data: Card[]) {
    setOptedInRooms((prev) => {
      const next = { ...prev }
      for (const card of data) {
        if (card.prompts !== undefined) next[card.id] = true
        else if (card.status === 'Open' || card.status === 'Full' || card.status === 'Confirming') {
          delete next[card.id]
        }
      }
      return next
    })
  }

  useEffect(() => {
    generation.current++
    setCards([])
    setError('')
    clearPromptPrivateState()
    const changed = () => {
      select(location.hash.slice(1))
      setPromptOverride(null)
      setReportSheet({ kind: 'closed' })
      void update()
    }
    function hideOnBlur() {
      generation.current++
      setCards((current) =>
        current.map(({ recipient, style, postcard, prompts, ...other }) => other),
      )
      clearPromptPrivateState()
    }
    function hideOnPageHide() {
      generation.current++
      setCards([])
      clearPromptPrivateState()
    }
    window.addEventListener('blur', hideOnBlur)
    window.addEventListener('pagehide', hideOnPageHide)
    window.addEventListener('hashchange', changed)
    if (token) void update()
    return () => {
      window.removeEventListener('blur', hideOnBlur)
      window.removeEventListener('pagehide', hideOnPageHide)
      window.removeEventListener('hashchange', changed)
    }
  }, [profile, token])

  async function update(body?: object) {
    const request = ++generation.current
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/v1/postcards', {
        method: body ? 'POST' : 'GET',
        headers: {
          authorization: 'Bearer ' + token,
          'x-sledge-local': '1',
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const problem = await res.json()
        setError(
          problem.error?.code === 'INFEASIBLE'
            ? 'The draw cannot protect everyone. Review preferences or exclusions before trying again.'
            : 'Room changed or unavailable. Refresh to check your options.',
        )
        setCards([])
        return
      }
      const data: Card[] = await res.json()
      setPromptOverride(null)
      if (request !== generation.current || document.hidden)
        setCards(data.map(({ recipient, style, postcard, prompts, ...r }) => r))
      else {
        setCards(data)
        syncOptedInRooms(data)
      }
    } catch {
      setCards([])
      setError('Could not reach the exchange. Please retry.')
    } finally {
      setBusy(false)
    }
  }

  async function handlePromptIntent(r: Card, intent: LocalPromptIntent) {
    if (intent.type === 'refresh') {
      setPromptOverride(null)
      setReportSheet({ kind: 'closed' })
      await update()
      return
    }
    if (intent.type === 'openReportPrompt') {
      const entry = r.prompts?.find((item) => item.contentId === intent.contentId)
      if (!entry || ('alias' in entry && entry.alias === r.alias)) return
      setReportSheet({
        kind: 'open',
        presentation: 'dialog',
        contentId: intent.contentId,
        entryKind: 'hidden' in entry ? 'hidden' : 'visible',
        ...('alias' in entry ? { targetAlias: entry.alias } : {}),
        selectedCategory: '',
      })
      return
    }
    if (intent.type === 'closeReportPrompt') {
      setReportSheet({ kind: 'closed' })
      return
    }
    if (intent.type === 'reviewDecision') return

    const payload =
      intent.type === 'promptConsent'
        ? {
            type: 'promptConsent',
            id: r.id,
            revision: r.revision,
            policyVersion: intent.policyVersion,
            accepted: intent.accepted,
          }
        : intent.type === 'prompt'
          ? {
              type: 'prompt',
              id: r.id,
              revision: r.revision,
              promptId: intent.promptId,
              choice: intent.choice,
            }
          : intent.type === 'hidePrompt'
            ? {
                type: 'hidePrompt',
                id: r.id,
                revision: r.revision,
                contentId: intent.contentId,
              }
            : {
                type: 'reportPrompt',
                id: r.id,
                revision: r.revision,
                contentId: intent.contentId,
                category: intent.category,
              }

    const request = ++generation.current
    setPromptBusy(true)
    if (intent.type === 'reportPrompt') {
      setReportSheet((prev) =>
        prev.kind === 'open' ? { ...prev, busy: true, error: undefined } : prev,
      )
    }
    try {
      const res = await fetch('/v1/postcards', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token,
          'x-sledge-local': '1',
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const problem = await res.json().catch(() => null)
        const code: string | undefined = problem?.error?.code
        if (request !== generation.current) return
        if (res.status === 429 || code === 'RATE_LIMITED') {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((problem?.error?.retryAfterMs ?? 60_000) / 1000),
          )
          setPromptOverride({ roomId: r.id, kind: 'cooldown', retryAfterSeconds })
          return
        }
        if (code === 'STALE') {
          setPromptOverride({
            roomId: r.id,
            kind: 'stale-revision',
            message:
              intent.type === 'reportPrompt'
                ? 'This answer was already reported or the room updated. Refresh the room to load the latest revision.'
                : undefined,
          })
          if (intent.type === 'reportPrompt') {
            setReportSheet((prev) =>
              prev.kind === 'open'
                ? {
                    ...prev,
                    busy: false,
                    error:
                      'This answer was already reported or the room updated. Refresh the room before trying again.',
                  }
                : prev,
            )
          }
          return
        }
        if (code === 'PAUSED') {
          try {
            const refreshRes = await fetch('/v1/postcards', {
              method: 'GET',
              headers: {
                authorization: 'Bearer ' + token,
                'x-sledge-local': '1',
                'content-type': 'application/json',
              },
            })
            if (refreshRes.ok && request === generation.current && !document.hidden) {
              const latest: Card[] = await refreshRes.json()
              setCards(latest)
              syncOptedInRooms(latest)
              const fresh = latest.find((item) => item.id === r.id)
              if (fresh?.status === 'Sending' || fresh?.status === 'Complete') {
                setPromptOverride({ roomId: r.id, kind: 'post-draw' })
                return
              }
              if (fresh?.status === 'Paused' || fresh?.status === 'Hold') {
                setPromptOverride({ roomId: r.id, kind: 'paused' })
                return
              }
              if (
                intent.type === 'prompt' &&
                fresh &&
                fresh.prompts !== undefined &&
                (fresh.status === 'Open' || fresh.status === 'Full' || fresh.status === 'Confirming')
              ) {
                setPromptOverride({ roomId: r.id, kind: 'limit-reached' })
                return
              }
            }
          } catch {
            // Keep existing cards intact and fall through to paused state.
          }
          setPromptOverride({ roomId: r.id, kind: 'paused' })
          return
        }
        if (res.status === 403 || code === 'FORBIDDEN') {
          setPromptOverride({
            roomId: r.id,
            kind: 'forbidden',
            message: 'This prompt action is unavailable for your current seat or entry.',
          })
          if (intent.type === 'reportPrompt') {
            setReportSheet((prev) =>
              prev.kind === 'open'
                ? {
                    ...prev,
                    busy: false,
                    error: 'Reporting is unavailable for this seat or entry.',
                  }
                : prev,
            )
          }
          return
        }
        setPromptOverride({
          roomId: r.id,
          kind: 'stale-revision',
          message: 'Could not complete that prompt update. Refresh the room and try again.',
        })
        return
      }
      const data: Card[] = await res.json()
      setPromptOverride(null)
      if (request !== generation.current || document.hidden) {
        setCards(data.map(({ recipient, style, postcard, prompts, ...card }) => card))
        return
      }
      setCards(data)
      syncOptedInRooms(data)
      if (intent.type === 'reportPrompt') {
        setReportedIds((prev) => ({ ...prev, [intent.contentId]: true }))
        setReportSheet({
          kind: 'submitted',
          presentation: 'dialog',
          contentId: intent.contentId,
          category: intent.category,
          redactedCaseRef: 'CASE-' + intent.contentId.slice(0, 8).toUpperCase(),
          confirmationMessage:
            'Your private report was logged for independent reviewers without exposing your identity.',
          submittedAtIso: new Date().toISOString(),
        })
      }
    } catch {
      if (request !== generation.current) return
      setPromptOverride({
        roomId: r.id,
        kind: 'stale-revision',
        message: 'Could not reach the exchange for this prompt update. Refresh and try again.',
      })
      if (intent.type === 'reportPrompt') {
        setReportSheet((prev) =>
          prev.kind === 'open'
            ? { ...prev, busy: false, error: 'Could not reach the exchange. Please retry.' }
            : prev,
        )
      }
    } finally {
      setPromptBusy(false)
    }
  }
  const inbox = detail === 'inbox'
  const home = '/play/' + profile
  const visible = cards.filter((r) =>
    inbox ? r.arrived || r.received : detail ? r.id === detail : filter === 'All' || filter === r.theme,
  )
  const detailRoom = detail && !inbox ? visible[0] : undefined
  return (
    <StationShell
      current="discover"
      busy={busy}
      routes={players[+profile] ? { home, discover: home + '?discover', create: profile === '0' ? home + '#create' : undefined,
        letters: home + '#letters', profile: home + '#profile' } : { discover: home + '?discover' }}
      account={
          <Dropdown label="Playing as" value={profile} options={Object.entries(names)} disabled={busy}
            onChange={player => location.assign('/play/' + player + '?discover' + location.hash)}/>
      }
    >
      <div className="exchange-layout directory">
        <div className="side">
          <h2>Postcard club</h2>
          <p>Send one illustrated greeting inside Sledge. No spending, addresses or contact sharing.</p>
          <p>Local pilot · Test accounts only. The host reviews requests. Rooms need 4–12 players.</p>
          {!detail && profile === '0' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const theme = new FormData(e.currentTarget).get('theme')
                setFilter('All')
                void update({ type: 'list', theme })
              }}
            >
              <Dropdown label="Room theme" name="theme" options={Object.entries(titles)} disabled={busy}/>
              <p>Requests close in two days. After locking, finish within seven days of that deadline.</p>
              <Button disabled={busy} type="submit">
                List a postcard room
              </Button>
            </form>
          )}
        </div>
      <div className="paper">
        <fieldset disabled={busy}>
          <a href="#inbox">Postcard inbox</a>
          <h1>{inbox ? 'Postcard inbox' : detail ? 'Room details' : 'Discover'}</h1>
          {detail ? (
            <a href={'/play/' + profile + '?discover'}>All rooms</a>
          ) : (
            <Dropdown label="Interest" value={filter} onChange={setFilter} options={['All', ...Object.keys(titles)]}/>
          )}
          <Button variant="secondary" onClick={() => update()}>
            Refresh
          </Button>
          {error && <p role="alert">{error}</p>}
          {busy ? (
            <p role="status">Updating…</p>
          ) : !error && !visible.length ? (
            <p>{inbox ? 'No postcards yet.' : detail ? 'Room unavailable' : 'No rooms found'}</p>
          ) : null}
          {visible.map((r) => {
            const activeOverride = promptOverride?.roomId === r.id ? promptOverride : null
            const promptModels =
              detail && !inbox && r.state === 'Approved' && r.status !== 'Sending' && r.status !== 'Complete'
                ? buildPromptModels({
                    r,
                    activeOverride,
                    optedIn: Boolean(optedInRooms[r.id]),
                    reportedIds,
                    promptBusy,
                  })
                : null
            return (
            <section className="ticket" key={r.id}>
              {(!detail || r.status === 'Open' || r.status === 'Full') && <Poster theme={r.theme.toLowerCase()} />}
              <p className="kicker">
                {r.theme} · {r.status} · {r.count}/12
              </p>
              {detail && !inbox ? (
                <h2>{titles[r.theme]}</h2>
              ) : (
                <Button
                  onClick={() => {
                    location.hash = r.id
                  }}
                >
                  {titles[r.theme]}
                </Button>
              )}
              {inbox && <p>{r.received ? 'Received' : 'Ready to read'}</p>}
              <p>₹0 · In-app postcards only</p>
              <p>
                Request by {new Date(r.deadline).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </p>
              {detail && !inbox && (
                <>
                  <Play r={r} update={update} />
                  {r.state === 'Approved' && (r.status === 'Sending' || r.status === 'Complete') ? (
                    <Notice tone="info" verb="Draw started — prompt board removed">
                      Preset prompt responses are removed once the draw begins and never influence matching.
                    </Notice>
                  ) : promptModels ? (
                    <div className="flex w-full flex-col gap-4">
                      {activeOverride?.kind === 'forbidden' ? (
                        <Notice tone="warning" verb="Action unavailable">
                          {activeOverride.message}
                        </Notice>
                      ) : null}
                      <PromptBoard
                        key={`${r.id}-${promptResetNonce}`}
                        className="prompt-board"
                        viewerAlias={r.alias ?? 'Participant'}
                        revision={r.revision}
                        canRefresh={true}
                        consent={promptModels.consent}
                        composer={promptModels.composer}
                        board={promptModels.board}
                        onIntent={(intent) => void handlePromptIntent(r, intent)}
                      />
                    </div>
                  ) : null}
                  <Safety r={r} update={update} />
                  {r.alias && <p>Your room alias · {r.alias}</p>}
                  {r.state && <strong role="status">{r.state}</strong>}
                  {r.status === 'Paused' && <p>Admissions paused. Refresh for the latest decision.</p>}
                  {r.status === 'Full' && <p>All seats are taken.</p>}
                  {!r.eligible && !r.state && <p>This room isn’t available to this account.</p>}
                  {r.eligible && r.status === 'Open' && (!r.state || r.state === 'Withdrawn') && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        void update({ type: 'request', id: r.id, revision: r.revision, consent: true })
                      }}
                    >
                      <p>Your room alias is assigned when you request a seat.</p>
                      <p>Two independent stewards cover the pilot. The host reviews your request.</p>
                      <label>
                        <input type="checkbox" required /> I agree to a ₹0 postcard exchange using an alias,
                        with no contact sharing.
                      </label>
                      <Button type="submit">Request seat</Button>
                    </form>
                  )}
                  {r.state === 'Pending' && (
                    <Button onClick={() => update({ type: 'cancel', id: r.id, revision: r.revision })}>
                      Cancel request
                    </Button>
                  )}
                  {!!r.requests?.length && <h3>Seat requests</h3>}
                  {r.requests?.map((alias) => (
                    <div className="row" key={alias}>
                      <Button
                        disabled={r.count >= 12 || r.status !== 'Open'}
                        onClick={() => update({ type: 'approve', id: r.id, revision: r.revision, alias })}
                      >
                        Approve {alias}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={!['Open', 'Full'].includes(r.status)}
                        onClick={() => update({ type: 'decline', id: r.id, revision: r.revision, alias })}
                      >
                        Decline {alias}
                      </Button>
                    </div>
                  ))}
                </>
              )}
              {r.owner && ['Open', 'Full'].includes(r.status) && (
                <Button
                  variant="secondary"
                  onClick={() => update({ type: 'unlist', id: r.id, revision: r.revision })}
                >
                  Unlist room
                </Button>
              )}
            </section>
            )
          })}
        </fieldset>
        {detailRoom && (
          <PromptReportDialog
            state={reportSheet}
            onClose={() => void handlePromptIntent(detailRoom, { type: 'closeReportPrompt' })}
            onRefresh={() => void handlePromptIntent(detailRoom, { type: 'refresh' })}
            onSubmit={(contentId, category) =>
              void handlePromptIntent(detailRoom, { type: 'reportPrompt', contentId, category })
            }
          />
        )}
      </div>
      </div>
    </StationShell>
  )
}
