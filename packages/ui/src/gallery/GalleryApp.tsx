import { useState } from 'react';
import {
  Amount,
  Body,
  Button,
  CheckboxField,
  ConfirmDialog,
  contrastRatio,
  DateLine,
  Display,
  ExitAndRevisionScreen,
  FestivalThemesScreen,
  Greeting,
  Heading,
  HostRoomScreen,
  InviteAcceptScreen,
  isAaTextAccessible,
  LetterShell,
  Notice,
  PALETTE,
  PurchaseProgressScreen,
  ReceiptDetailsScreen,
  RevealLetterScreen,
  SafetySurfacesScreen,
  Secondary,
  SignInRecoveryScreen,
  Stamp,
  TermsEditorScreen,
  TextArea,
  TextField,
  WaitingProgressScreen,
  WelcomeScreen,
  WishAndVetoScreen,
  type EntryIntent,
  type FestivalThemesIntent,
  type PurchaseExitIntent,
  type RevealIntent,
  type RevealLetterView,
  type RoomSetupIntent,
  type SafetyIntent,
  type SafetySurfacesView,
  type WishWaitIntent,
} from '../index';
import {
  LocalPromptRoomScreen,
  type LocalPromptIntent,
  type LocalPromptRoomView,
} from '../localPrompt';
import { U2_ENTRY_FIXTURES, type U2FixtureId } from '../fixtures/u2Entry';
import { U3_ROOM_FIXTURES, type U3FixtureId } from '../fixtures/u3Rooms';
import { U4_WISH_WAIT_FIXTURES, type U4FixtureId } from '../fixtures/u4WishWait';
import { U5_REVEAL_FIXTURES, type U5FixtureId } from '../fixtures/u5Reveal';
import { U6_PURCHASE_EXIT_FIXTURES, type U6FixtureId } from '../fixtures/u6PurchaseExit';
import { U7_THEMES_FIXTURES, type U7FixtureId } from '../fixtures/u7Themes';
import { U8_SAFETY_FIXTURES, type U8FixtureId } from '../fixtures/u8Safety';
import { U9_LOCAL_PROMPT_FIXTURES, type U9FixtureId } from '../fixtures/u9LocalPrompt';

type GalleryViewId =
  | 'u1-letter-kit'
  | U2FixtureId
  | U3FixtureId
  | U4FixtureId
  | U5FixtureId
  | U6FixtureId
  | U7FixtureId
  | U8FixtureId
  | U9FixtureId;

const GALLERY_VIEWS: ReadonlyArray<{ id: GalleryViewId; label: string }> = [
  { id: 'u1-letter-kit', label: 'U1 · Letter kit' },
  { id: 'newVisitor', label: 'U2 · New visitor' },
  { id: 'returningEmpty', label: 'U2 · Returning empty' },
  { id: 'returningActive', label: 'U2 · Returning active' },
  { id: 'loading', label: 'U2 · Loading' },
  { id: 'retryError', label: 'U2 · Retry error' },
  { id: 'signInHandoff', label: 'U2 · Sign-in handoff' },
  { id: 'wrongInbox', label: 'U2 · Wrong inbox' },
  { id: 'quotaCooldown', label: 'U2 · Quota cooldown' },
  { id: 'expiredSession', label: 'U2 · Expired session' },
  { id: 'termsCreate700', label: 'U3 · Terms ₹700' },
  { id: 'termsUnorderedDates', label: 'U3 · Unordered dates' },
  { id: 'hostEmptyRoster', label: 'U3 · Host empty roster' },
  { id: 'hostReadyPlaying', label: 'U3 · Host ready playing' },
  { id: 'hostCopyFallback', label: 'U3 · Host copy fallback' },
  { id: 'inviteOfferZero', label: 'U3 · Invite ₹0 offer' },
  { id: 'inviteOffer700', label: 'U3 · Invite ₹700 offer' },
  { id: 'inviteFullRoom', label: 'U3 · Invite full room' },
  { id: 'inviteRevoked', label: 'U3 · Invite revoked' },
  { id: 'inviteUnavailable', label: 'U3 · Invite unavailable' },
  { id: 'inviteWrongInbox', label: 'U3 · Invite wrong inbox' },
  { id: 'wishEditorDefault', label: 'U4 · Wish default' },
  { id: 'wishEditorRosterChanged', label: 'U4 · Wish roster changed' },
  { id: 'wishEditorLongMultilingualAliases', label: 'U4 · Wish long aliases' },
  { id: 'waitingReady9of10', label: 'U4 · Waiting 9 of 10' },
  { id: 'waitingSealing', label: 'U4 · Waiting sealing' },
  { id: 'waitingInfeasible', label: 'U4 · Waiting infeasible' },
  { id: 'waitingForcedHold', label: 'U4 · Waiting forced hold' },
  { id: 'waitingRetryError', label: 'U4 · Waiting retry error' },
  { id: 'sealed', label: 'U5 · Letter sealed' },
  { id: 'openV1ServerOnly', label: 'U5 · Open v1 (server-only)' },
  { id: 'openV1Included', label: 'U5 · Open v1 (included)' },
  { id: 'openV2NeedsAck', label: 'U5 · Open v2 (needs ack)' },
  { id: 'staleV1', label: 'U5 · Stale v1' },
  { id: 'pending', label: 'U5 · Pending' },
  { id: 'pausedOffline', label: 'U5 · Paused offline' },
  { id: 'mismatch', label: 'U5 · Mismatch' },
  { id: 'receiptChecking', label: 'U5 · Receipt checking' },
  { id: 'receiptIncluded', label: 'U5 · Receipt included' },
  { id: 'receiptHistorical', label: 'U5 · Receipt historical' },
  { id: 'receiptUnavailable', label: 'U5 · Receipt unavailable' },
  { id: 'receiptMismatch', label: 'U5 · Receipt mismatch' },
  { id: 'receiptServerOnly', label: 'U5 · Receipt server-only' },
  { id: 'purchaseUnreserved', label: 'U6 · Purchase unreserved' },
  { id: 'purchasePendingLock', label: 'U6 · Purchase pending lock' },
  { id: 'purchaseReservedProtected', label: 'U6 · Purchase reserved protected' },
  { id: 'purchaseHandmadeSent', label: 'U6 · Purchase handmade sent' },
  { id: 'purchaseBlockedByVerification', label: 'U6 · Purchase blocked check' },
  { id: 'purchaseReceivedComplete', label: 'U6 · Purchase received' },
  { id: 'exitPrompt', label: 'U6 · Exit prompt' },
  { id: 'exitBlockedAlreadySent', label: 'U6 · Exit blocked sent' },
  { id: 'exitWithdrawn', label: 'U6 · Exit withdrawn' },
  { id: 'revisionProtectedUnchanged', label: 'U6 · Revision unchanged' },
  { id: 'revisionReassignedSealed', label: 'U6 · Revision sealed' },
  { id: 'protectionHold', label: 'U6 · Protection hold' },
  { id: 'themesBrowseAll', label: 'U7 · Themes browse all' },
  { id: 'themesFilteredHandmade', label: 'U7 · Themes handmade' },
  { id: 'themesEmptyResult', label: 'U7 · Themes empty' },
  { id: 'themesLoadingOrError', label: 'U7 · Themes error' },
  { id: 'safetyAccountEligible', label: 'U8 · Safety account' },
  { id: 'safetyDeletionBlocked', label: 'U8 · Deletion blocked' },
  { id: 'safetyDeletionRetryError', label: 'U8 · Deletion retry' },
  { id: 'safetyDeletionSignedOut', label: 'U8 · Deletion signed out' },
  { id: 'safetyReportOpen', label: 'U8 · Report open' },
  { id: 'safetyReportRetryError', label: 'U8 · Report retry' },
  { id: 'safetyReportSubmitted', label: 'U8 · Report submitted' },
  { id: 'safetyHelpAndPrivacy', label: 'U8 · Help & privacy' },
  { id: 'localPromptMissingBoard', label: 'U9 · Missing board' },
  { id: 'localPromptEmptyBoard', label: 'U9 · Empty board' },
  { id: 'localPromptLoading', label: 'U9 · Loading' },
  { id: 'localPromptActive', label: 'U9 · Active board' },
  { id: 'localPromptCooldown', label: 'U9 · Cooldown' },
  { id: 'localPromptLimitReached', label: 'U9 · 3-post limit' },
  { id: 'localPromptStaleRevision', label: 'U9 · Stale revision' },
  { id: 'localPromptBlocked', label: 'U9 · Blocked' },
  { id: 'localPromptPaused', label: 'U9 · Paused' },
  { id: 'localPromptUnavailableReviewer', label: 'U9 · No reviewer' },
  { id: 'localPromptPostDraw', label: 'U9 · Post-draw' },
  { id: 'localPromptForbiddenRole', label: 'U9 · Forbidden role' },
  { id: 'localPromptMissingReason', label: 'U9 · Missing reason' },
  { id: 'localPromptRefreshConflict', label: 'U9 · Refresh conflict' },
];

const CONTRAST_PAIRS = [
  {
    name: 'Pine on Paper',
    fg: PALETTE.pine,
    bg: PALETTE.paper,
    usage: 'Primary letter ink and body copy',
  },
  {
    name: 'Wax on Paper',
    fg: PALETTE.wax,
    bg: PALETTE.paper,
    usage: 'Postmark accents, alerts, and inline errors',
  },
  {
    name: 'Brass on Pine',
    fg: PALETTE.brass,
    bg: PALETTE.pine,
    usage: 'Protected badges and focus rings on Pine',
  },
  {
    name: 'Pine on Mist',
    fg: PALETTE.pine,
    bg: PALETTE.mist,
    usage: 'Audience hints and calm status banners',
  },
  {
    name: 'Brass on Paper (Banned)',
    fg: PALETTE.brass,
    bg: PALETTE.paper,
    usage: 'Banned for text; sample shows Pine text instead',
  },
] as const;

function formatIntentLabel(
  intent:
    | EntryIntent
    | RoomSetupIntent
    | WishWaitIntent
    | RevealIntent
    | PurchaseExitIntent
    | FestivalThemesIntent
    | SafetyIntent
    | LocalPromptIntent,
): string {
  if ('roomId' in intent && intent.roomId) {
    return `${intent.type} (${intent.roomId})`;
  }
  if (intent.type === 'use-theme-for-private-room') {
    return `${intent.type} (${intent.category})`;
  }
  if (intent.type === 'prompt') {
    return `${intent.type} (${intent.choice})`;
  }
  if (intent.type === 'promptConsent') {
    return `${intent.type} (${intent.accepted ? 'accepted' : 'withdrawn'})`;
  }
  if (intent.type === 'hidePrompt' || intent.type === 'openReportPrompt' || intent.type === 'reportPrompt') {
    return `${intent.type} (${intent.contentId.slice(-4)})`;
  }
  return intent.type;
}

function resolveRevealLetterView(
  view: RevealLetterView,
  override: 'open' | 'sealed' | null,
): RevealLetterView {
  if (override === 'open') {
    if (view.assignment.kind === 'open') {
      return view;
    }
    return {
      ...view,
      assignment: U5_REVEAL_FIXTURES.openV1Included.view.assignment,
    };
  }
  if (override === 'sealed') {
    const roundVersion =
      view.assignment.kind === 'open' ||
      view.assignment.kind === 'sealed' ||
      view.assignment.kind === 'pending' ||
      view.assignment.kind === 'paused' ||
      view.assignment.kind === 'mismatch'
        ? view.assignment.roundVersion
        : 1;
    return {
      ...view,
      assignment: {
        kind: 'sealed',
        roundVersion,
        canOpen: true,
      },
    };
  }
  return view;
}

function U1LetterKitGallery({ onOpenU2 }: { onOpenU2: () => void }) {
  const [alias, setAlias] = useState('Thiruvananthapuram-Venkateshwaran · Åsa Østergaard');
  const [wish, setWish] = useState('Wool socks in forest green, or a paperback mystery.');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [showError, setShowError] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const aliasError =
    showError || alias.trim().length === 0
      ? 'Enter a display name your friends will recognise.'
      : undefined;

  return (
    <LetterShell
      brandSubtitle="U1 · Letter kit gallery"
      headerActions={
        <>
          <Button variant="ghost" onClick={onOpenU2}>
            U2 views
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              document.getElementById('contrast-heading')?.scrollIntoView({ behavior: 'smooth' });
              setStatusMessage('Jumped to contrast matrix.');
            }}
          >
            Palette
          </Button>
          <Button
            variant="secondary"
            onClick={() => setIsBusy((prev) => !prev)}
            busy={isBusy}
            busyLabel="Checking…"
          >
            Check busy state
          </Button>
        </>
      }
      aside={
        <section aria-labelledby="schedule-heading" className="sledge-fold flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Heading as="h2" id="schedule-heading">
                Room terms
              </Heading>
              <Secondary className="mt-1 text-pine/85">Fixture preview only</Secondary>
            </div>
            <Stamp dateLabel="22 DEC" officeLabel="SLEDGE POST" />
          </div>

          <dl className="sledge-perforated flex flex-col gap-3 pt-4 text-base leading-6">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm leading-5 text-pine/85">Gift budget</dt>
              <dd>
                <Amount amountInr={700} suffix="incl. shipping" />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm leading-5 text-pine/85">Zero-cost room</dt>
              <dd>
                <Amount amountInr={0} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm leading-5 text-pine/85">Send by</dt>
              <dd>
                <DateLine value="2026-12-22T12:30:00Z" includeTime />
              </dd>
            </div>
          </dl>

          <div className="sledge-perforated flex flex-col gap-3 pt-4">
            <Stamp dateLabel="SEALED" officeLabel="WINTER OFFICE" variant="wax-seal" decorative />
            <Secondary className="text-pine/85">
              Zero router, API, auth, or secrets in this standalone gallery.
            </Secondary>
          </div>
        </section>
      }
      stickyAction={
        <>
          <Secondary className="text-pine/90">
            Keyboard: Tab, Shift+Tab, Enter, Space, and Escape.
          </Secondary>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setShowError((prev) => !prev)}>
              {showError ? 'Clear sample error' : 'Preview field error'}
            </Button>
            <Button variant="wax" onClick={() => setDialogOpen(true)}>
              Confirm action
            </Button>
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-8">
        <section aria-labelledby="gallery-hero" className="sledge-fold flex flex-col gap-4 p-6">
          <Display id="gallery-hero">Winter post office letter kit</Display>
          <Greeting>Dear friend across the snow,</Greeting>
          <Body measure>
            Somewhere, a friend wrote this for you. This standalone gallery verifies contrast,
            keyboard focus order, safe-area sticky controls, and accessible form semantics across
            mobile and desktop viewports.
          </Body>
          {statusMessage ? (
            <Notice tone="info" verb="Updated">
              {statusMessage}
            </Notice>
          ) : null}
        </section>

        <section aria-labelledby="notices-heading" className="flex flex-col gap-3">
          <Heading id="notices-heading">Status notices</Heading>
          <Notice tone="info" verb="Ready">
            Your wish note stays private until your giver opens their letter.
          </Notice>
          <Notice
            tone="protected"
            verb="Protected"
            action={
              <Button variant="brass" onClick={() => setStatusMessage('Protection details viewed.')}>
                View receipt
              </Button>
            }
          >
            This assignment is locked before purchase.
          </Notice>
          <Notice tone="warning" verb="Check">
            Dates changed by the host need your review before shopping.
          </Notice>
          <Notice tone="hold" verb="Hold">
            Shopping is paused until the room resolves a withdrawal.
          </Notice>
        </section>

        <section aria-labelledby="fields-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Heading id="fields-heading">Fields and actions</Heading>

          <TextField
            name="display-name"
            label="Your room name"
            value={alias}
            onChange={(event) => setAlias(event.target.value)}
            required
            placeholder="e.g. Meera K…"
            audience={{
              audience: 'shared',
              text: 'Shown to everyone in this exchange room.',
            }}
            hint="Long multilingual names wrap cleanly without clipping."
            error={aliasError}
          />

          <TextArea
            name="wish-note"
            label="Gift note"
            value={wish}
            onChange={(event) => setWish(event.target.value)}
            placeholder="Tea, warm socks, or a book under ₹700…"
            audience={{
              audience: 'private',
              text: 'Only your matched giver sees this after the draw.',
            }}
            hint="Paste links or notes freely; paste is never blocked."
          />

          <CheckboxField
            name="consent"
            label="I understand my commitment"
            hint="Single-target checkbox row with at least 48 px height."
            checked={acceptedTerms}
            onChange={(event) => setAcceptedTerms(event.target.checked)}
            audience={{
              audience: 'host',
              text: 'Host sees readiness status only, never your secrets.',
            }}
          />

          <div className="flex flex-wrap gap-3 pt-1">
            <Button variant="primary" onClick={() => setStatusMessage('Draft saved locally.')}>
              Save draft
            </Button>
            <Button variant="secondary" onClick={() => setIsBusy((prev) => !prev)}>
              Toggle busy header
            </Button>
            <Button
              variant="wax"
              onClick={() => setDialogOpen(true)}
              busy={isBusy}
              busyLabel="Opening…"
            >
              Open confirmation
            </Button>
          </div>
        </section>

        <section aria-labelledby="contrast-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading id="contrast-heading">Palette and WCAG AA contrast</Heading>
          <Secondary className="text-pine/85">
            Calculated directly from the kit contrast helper. Brass text on Paper is banned.
          </Secondary>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CONTRAST_PAIRS.map((pair) => {
              const ratio = contrastRatio(pair.fg, pair.bg);
              const passes = isAaTextAccessible(pair.fg, pair.bg);
              return (
                <li
                  key={pair.name}
                  className="flex flex-col justify-between gap-2 rounded-[12px] border border-pine/25 bg-paper p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{pair.name}</span>
                    <span className="tabular-nums text-sm font-medium">
                      {ratio.toFixed(2)}:1 · {passes ? 'AA pass' : 'Banned'}
                    </span>
                  </div>
                  <div
                    className="rounded-[8px] border border-pine/20 px-3 py-2 text-sm font-medium"
                    style={{
                      backgroundColor: pair.bg,
                      color: passes ? pair.fg : PALETTE.pine,
                    }}
                  >
                    {passes ? 'Sample readable text' : 'Pine fallback (Brass text banned here)'}
                  </div>
                  <Secondary className="text-pine/85">{pair.usage}</Secondary>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <ConfirmDialog
        open={dialogOpen}
        title="Confirm room confirmation?"
        description="Pressing Escape or choosing Keep as is restores focus to the button you activated."
        confirmLabel="Confirm now"
        cancelLabel="Keep as is"
        tone="wax"
        onConfirm={() => {
          setDialogOpen(false);
          setStatusMessage('Confirmed in gallery preview.');
        }}
        onCancel={() => {
          setDialogOpen(false);
          setStatusMessage('Cancelled; focus restored.');
        }}
      />
    </LetterShell>
  );
}

export function GalleryApp() {
  const [activeView, setActiveView] = useState<GalleryViewId>('u1-letter-kit');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [lastIntent, setLastIntent] = useState<string>('none');
  const [u5RevealOverride, setU5RevealOverride] = useState<'open' | 'sealed' | null>(null);
  const [u8Override, setU8Override] = useState<SafetySurfacesView | null>(null);
  const [u9Override, setU9Override] = useState<LocalPromptRoomView | null>(null);

  const u8Entry =
    activeView in U8_SAFETY_FIXTURES ? U8_SAFETY_FIXTURES[activeView as U8FixtureId] : null;
  const activeU8View = u8Override ?? u8Entry?.view ?? null;
  const u9Entry =
    activeView in U9_LOCAL_PROMPT_FIXTURES
      ? U9_LOCAL_PROMPT_FIXTURES[activeView as U9FixtureId]
      : null;
  const activeU9View: LocalPromptRoomView | null = u9Override ?? u9Entry?.view ?? null;

  const handleIntent = (
    intent:
      | EntryIntent
      | RoomSetupIntent
      | WishWaitIntent
      | RevealIntent
      | PurchaseExitIntent
      | FestivalThemesIntent
      | SafetyIntent
      | LocalPromptIntent,
  ) => {
    setLastIntent(formatIntentLabel(intent));
    if (intent.type === 'open-letter') {
      setU5RevealOverride('open');
    } else if (intent.type === 'hide-letter') {
      setU5RevealOverride('sealed');
    } else if (intent.type === 'open-report-sheet' && activeU8View?.kind === 'safety-active') {
      setU8Override({
        ...activeU8View,
        reportSheet: {
          kind: 'open',
          presentation: 'dialog',
          headline: 'Send a safety report',
          audience: 'private',
          audienceHintText:
            'Sent only to Sledge safety moderators; never shown to room hosts or participants.',
          maxSummaryChars: 500,
          draft: {
            category: intent.category ?? '',
            summary: '',
          },
        },
      });
    } else if (intent.type === 'close-report-sheet' && activeU8View?.kind === 'safety-active') {
      setU8Override({
        ...activeU8View,
        reportSheet: {
          kind: 'closed',
          triggerLabel: 'Report an issue',
        },
      });
    } else if (intent.type === 'submit-report' && activeU8View?.kind === 'safety-active') {
      const presentation =
        activeU8View.reportSheet.kind === 'open'
          ? (activeU8View.reportSheet.presentation ?? 'panel')
          : 'panel';
      setU8Override({
        ...activeU8View,
        reportSheet: {
          kind: 'submitted',
          presentation,
          headline: 'Safety report received',
          confirmationMessage:
            'Your report was logged for safety review without exposing your inbox or room draw.',
          category: intent.category,
          redactedCaseRef: 'SLG-••••-7K2P',
          submittedAtIso: '2026-12-22T10:15:00Z',
        },
      });
    } else if (
      intent.type === 'confirm-delete-account' ||
      intent.type === 'retry-delete-account'
    ) {
      setU8Override(U8_SAFETY_FIXTURES.safetyDeletionSignedOut.view);
    } else if (activeU9View !== null) {
      if (intent.type === 'promptConsent') {
        const nextBoard =
          !intent.accepted
            ? U9_LOCAL_PROMPT_FIXTURES.localPromptMissingBoard.view.board
            : activeU9View.board.kind === 'missing-board'
              ? U9_LOCAL_PROMPT_FIXTURES.localPromptEmptyBoard.view.board
              : activeU9View.board;
        setU9Override({
          ...activeU9View,
          consent: { ...activeU9View.consent, accepted: intent.accepted },
          composer: { ...activeU9View.composer, canPostPrompt: intent.accepted },
          board: nextBoard,
        });
      } else if (intent.type === 'prompt') {
        const currentPrompts =
          'prompts' in activeU9View.board && Array.isArray(activeU9View.board.prompts)
            ? activeU9View.board.prompts
            : [];
        const nextId = `11111111-1111-4111-8111-${String(111111111110 + currentPrompts.length).slice(-12)}`;
        const nextPostsUsed = Math.min(activeU9View.composer.maxPosts, activeU9View.composer.postsUsed + 1);
        setU9Override({
          ...activeU9View,
          composer: {
            ...activeU9View.composer,
            selectedChoice: intent.choice,
            postsUsed: nextPostsUsed,
            canPostPrompt: false,
          },
          board: {
            kind: 'cooldown',
            headline: 'Wait 60 seconds before posting again',
            explanation:
              'Your preset answer is posted. The pilot allows one answer every 60 seconds.',
            retryAfterSeconds: 60,
            prompts: [
              ...currentPrompts,
              {
                kind: 'visible',
                contentId: nextId,
                promptId: 'BooksOrCocoa',
                choice: intent.choice,
                alias: activeU9View.viewerAlias,
                canHide: false,
                canReport: false,
              },
            ],
          },
        });
      } else if (
        intent.type === 'hidePrompt' &&
        (activeU9View.board.kind === 'active' ||
          activeU9View.board.kind === 'cooldown' ||
          activeU9View.board.kind === 'limit-reached' ||
          activeU9View.board.kind === 'stale-revision' ||
          activeU9View.board.kind === 'blocked')
      ) {
        setU9Override({
          ...activeU9View,
          board: {
            ...activeU9View.board,
            prompts: activeU9View.board.prompts.map((entry) =>
              entry.contentId === intent.contentId
                ? { kind: 'hidden', contentId: entry.contentId, canReport: entry.canReport }
                : entry,
            ),
          },
        });
      } else if (intent.type === 'openReportPrompt' && 'prompts' in activeU9View.board && activeU9View.board.prompts) {
        const target = activeU9View.board.prompts.find((item) => item.contentId === intent.contentId);
        if (target) {
          setU9Override({
            ...activeU9View,
            reportSheet: {
              kind: 'open',
              presentation: 'dialog',
              contentId: target.contentId,
              entryKind: target.kind,
              ...(target.kind === 'visible' ? { targetAlias: target.alias } : {}),
              selectedCategory: '',
            },
          });
        }
      } else if (intent.type === 'closeReportPrompt') {
        setU9Override({
          ...activeU9View,
          reportSheet: { kind: 'closed' },
        });
      } else if (intent.type === 'reportPrompt') {
        setU9Override({
          ...activeU9View,
          reportSheet: {
            kind: 'submitted',
            presentation: 'dialog',
            contentId: intent.contentId,
            category: intent.category,
            redactedCaseRef: 'SLG-••••-9P4M',
            confirmationMessage:
              'Private case logged for independent reviewers. A report alone does not suspend anyone.',
            submittedAtIso: '2026-12-22T10:30:00Z',
          },
        });
      } else if (intent.type === 'refresh') {
        setU9Override({
          ...activeU9View,
          revision: activeU9View.revision + 1,
          safetyNotice: undefined,
          board:
            activeU9View.board.kind === 'stale-revision'
              ? {
                  ...U9_LOCAL_PROMPT_FIXTURES.localPromptActive.view.board,
                  prompts: activeU9View.board.prompts,
                }
              : activeU9View.board,
          statusNotice: {
            tone: 'info',
            verb: 'Refreshed',
            text: `Loaded room revision ${activeU9View.revision + 1}.`,
          },
        });
      } else if (intent.type === 'reviewDecision' && activeU9View.caseReview) {
        setU9Override({
          ...activeU9View,
          safetyNotice: undefined,
          caseReview: {
            ...activeU9View.caseReview,
            action: intent.action,
            appealed: false,
            selectedAction: intent.action,
            selectedReason: intent.reason,
            reasonError: undefined,
          },
          statusNotice: {
            tone: 'protected',
            verb: 'Reviewed',
            text: `Recorded ${intent.action} (${intent.reason}).`,
          },
        });
      }
    }
  };

  const selectView = (viewId: GalleryViewId) => {
    setActiveView(viewId);
    setLastIntent('none');
    setU5RevealOverride(null);
    setU8Override(null);
    setU9Override(null);
    document.getElementById('gallery-toggle')?.focus();
    setSwitcherOpen(false);
  };

  const activeLabel =
    GALLERY_VIEWS.find((item) => item.id === activeView)?.label ?? 'U1 · Letter kit';

  const u2Entry = activeView in U2_ENTRY_FIXTURES ? U2_ENTRY_FIXTURES[activeView as U2FixtureId] : null;
  const u3Entry = activeView in U3_ROOM_FIXTURES ? U3_ROOM_FIXTURES[activeView as U3FixtureId] : null;
  const u4Entry =
    activeView in U4_WISH_WAIT_FIXTURES ? U4_WISH_WAIT_FIXTURES[activeView as U4FixtureId] : null;
  const u5Entry = activeView in U5_REVEAL_FIXTURES ? U5_REVEAL_FIXTURES[activeView as U5FixtureId] : null;
  const u6Entry =
    activeView in U6_PURCHASE_EXIT_FIXTURES
      ? U6_PURCHASE_EXIT_FIXTURES[activeView as U6FixtureId]
      : null;
  const u7Entry =
    activeView in U7_THEMES_FIXTURES ? U7_THEMES_FIXTURES[activeView as U7FixtureId] : null;

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-pine">
      <div key={activeView} className="flex-1 [&>*]:min-h-full">
        {u2Entry !== null ? (
          u2Entry.screen === 'welcome' ? (
            <WelcomeScreen view={u2Entry.view} onIntent={handleIntent} />
          ) : (
            <SignInRecoveryScreen view={u2Entry.view} onIntent={handleIntent} />
          )
        ) : u3Entry !== null ? (
          u3Entry.screen === 'terms-editor' ? (
            <TermsEditorScreen view={u3Entry.view} onIntent={handleIntent} />
          ) : u3Entry.screen === 'host-room' ? (
            <HostRoomScreen view={u3Entry.view} onIntent={handleIntent} />
          ) : (
            <InviteAcceptScreen view={u3Entry.view} onIntent={handleIntent} />
          )
        ) : u4Entry !== null ? (
          u4Entry.screen === 'wish-veto' ? (
            <WishAndVetoScreen view={u4Entry.view} onIntent={handleIntent} />
          ) : (
            <WaitingProgressScreen view={u4Entry.view} onIntent={handleIntent} />
          )
        ) : u5Entry !== null ? (
          u5Entry.screen === 'reveal-letter' ? (
            <RevealLetterScreen
              view={resolveRevealLetterView(u5Entry.view, u5RevealOverride)}
              onIntent={handleIntent}
            />
          ) : (
            <ReceiptDetailsScreen view={u5Entry.view} onIntent={handleIntent} />
          )
        ) : u6Entry !== null ? (
          u6Entry.screen === 'purchase-progress' ? (
            <PurchaseProgressScreen view={u6Entry.view} onIntent={handleIntent} />
          ) : (
            <ExitAndRevisionScreen view={u6Entry.view} onIntent={handleIntent} />
          )
        ) : u7Entry !== null ? (
          <FestivalThemesScreen view={u7Entry.view} onIntent={handleIntent} />
        ) : activeU8View !== null ? (
          <SafetySurfacesScreen view={activeU8View} onIntent={handleIntent} />
        ) : activeU9View !== null ? (
          <LocalPromptRoomScreen view={activeU9View} onIntent={handleIntent} />
        ) : (
          <U1LetterKitGallery
            onOpenU2={() => {
              selectView('newVisitor');
            }}
          />
        )}
      </div>

      <footer
        id="gallery-switcher"
        aria-label="Gallery view switcher"
        className="border-t-2 border-pine/20 bg-mist/60 px-4 py-3 sm:px-6"
      >
        <div className="mx-auto flex max-w-[1040px] flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-5 font-semibold text-pine">
                Gallery: {activeLabel}
              </p>
              <Secondary aria-live="polite" className="text-pine/85">
                Last gallery intent: <span className="font-medium text-pine">{lastIntent}</span>
              </Secondary>
            </div>

            <Button
              variant="secondary"
              id="gallery-toggle"
              aria-expanded={switcherOpen}
              aria-controls="gallery-switcher-panel"
              onClick={() => setSwitcherOpen((prev) => !prev)}
            >
              {switcherOpen ? 'Hide fixtures' : `Switch fixture (${GALLERY_VIEWS.length})`}
            </Button>
          </div>

          {switcherOpen ? (
            <nav
              id="gallery-switcher-panel"
              aria-label="Gallery views"
              className="sledge-perforated flex flex-wrap gap-2 pt-3"
            >
              {GALLERY_VIEWS.map((item) => {
                const isSelected = activeView === item.id;
                return (
                  <Button
                    key={item.id}
                    variant={isSelected ? 'primary' : 'secondary'}
                    aria-pressed={isSelected}
                    style={{ transition: 'none' }}
                    onClick={() => selectView(item.id)}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </nav>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
