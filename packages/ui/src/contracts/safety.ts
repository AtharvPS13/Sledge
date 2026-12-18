import type { AudienceScope } from '../components/Fields';
import type { NoticeTone } from '../components/Notice';

/**
 * Compile-time privacy guard for Screen 13 (SafetySurfacesView) and ReportSheetState:
 * structurally forbids matched recipients, draw maps, peer wishes, private vetoes,
 * giver aliases, target emails, and candidate counts across every safety and report state.
 */
export interface SafetyPrivacyForbidden {
  readonly matchedRecipient?: never;
  readonly matchedRecipients?: never;
  readonly recipient?: never;
  readonly recipientAlias?: never;
  readonly recipientEmail?: never;
  readonly drawMap?: never;
  readonly drawTargetId?: never;
  readonly peerWishes?: never;
  readonly wish?: never;
  readonly wishCard?: never;
  readonly wishCards?: never;
  readonly wishNote?: never;
  readonly privateVetoes?: never;
  readonly peerVetoes?: never;
  readonly vetoedMemberIds?: never;
  readonly vetoAuthor?: never;
  readonly vetoAuthorId?: never;
  readonly vetoAuthorAlias?: never;
  readonly vetoAuthors?: never;
  readonly giver?: never;
  readonly giverId?: never;
  readonly giverAlias?: never;
  readonly giverEmail?: never;
  readonly targetEmail?: never;
  readonly targetEmails?: never;
  readonly peerEmails?: never;
  readonly memberEmails?: never;
  readonly candidateCount?: never;
  readonly candidateCounts?: never;
  readonly matchingCount?: never;
  readonly validDrawCount?: never;
}

export interface SafetyNotice {
  readonly tone: NoticeTone;
  readonly verb: string;
  readonly text: string;
}

export interface SafetyAccountSummary extends SafetyPrivacyForbidden {
  /** Fictional participant display alias; never a secret or auth token. */
  readonly displayAlias: string;
  /** Viewer's own verified inbox label shown for account clarity. */
  readonly inboxLabel: string;
  /** Number of active rooms preventing immediate account deletion (0 when eligible). */
  readonly activeRoomCount: number;
}

export interface SafetyPrivacyPromise extends SafetyPrivacyForbidden {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
}

export interface SafetyHelpTopic extends SafetyPrivacyForbidden {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export interface DeletionEligibleState extends SafetyPrivacyForbidden {
  readonly kind: 'eligible';
  readonly activeRoomCount: number;
  readonly headline: string;
  readonly explanation: string;
  readonly confirmTitle: string;
  readonly confirmDescription: string;
  readonly confirmLabel: string;
  readonly blockedReason?: never;
  readonly guidance?: never;
  readonly message?: never;
  readonly retryLabel?: never;
  readonly signedOut?: never;
  readonly confirmationMessage?: never;
  readonly deletedAtIso?: never;
}

export interface DeletionBlockedState extends SafetyPrivacyForbidden {
  readonly kind: 'blocked';
  readonly activeRoomCount: number;
  readonly headline: string;
  readonly blockedReason: string;
  readonly guidance: string;
  readonly confirmTitle?: never;
  readonly confirmDescription?: never;
  readonly confirmLabel?: never;
  readonly message?: never;
  readonly retryLabel?: never;
  readonly signedOut?: never;
  readonly confirmationMessage?: never;
  readonly deletedAtIso?: never;
}

export interface DeletionRetryErrorState extends SafetyPrivacyForbidden {
  readonly kind: 'retry-error';
  readonly activeRoomCount: number;
  readonly headline: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly confirmTitle?: never;
  readonly confirmDescription?: never;
  readonly confirmLabel?: never;
  readonly blockedReason?: never;
  readonly guidance?: never;
  readonly signedOut?: never;
  readonly confirmationMessage?: never;
  readonly deletedAtIso?: never;
}

export interface DeletionConfirmedState extends SafetyPrivacyForbidden {
  readonly kind: 'deleted';
  readonly signedOut: true;
  readonly headline: string;
  readonly confirmationMessage: string;
  readonly deletedAtIso?: string;
  readonly activeRoomCount?: never;
  readonly blockedReason?: never;
  readonly guidance?: never;
  readonly message?: never;
  readonly retryLabel?: never;
  readonly confirmTitle?: never;
  readonly confirmDescription?: never;
  readonly confirmLabel?: never;
}

export type DeletionState =
  | DeletionEligibleState
  | DeletionBlockedState
  | DeletionRetryErrorState
  | DeletionConfirmedState;

export type ReportCategory =
  | 'receipt-mismatch'
  | 'unwanted-invite'
  | 'harassment-or-abuse'
  | 'privacy-concern'
  | 'other';

export interface ReportCategoryOption extends SafetyPrivacyForbidden {
  readonly value: ReportCategory;
  readonly label: string;
  readonly description: string;
}

export interface ReportValidationErrors extends SafetyPrivacyForbidden {
  readonly category?: string;
  readonly summary?: string;
  readonly form?: string;
}

export interface ReportRetryError extends SafetyPrivacyForbidden {
  readonly headline: string;
  readonly message: string;
  readonly retryLabel?: string;
}

export interface ReportDraft extends SafetyPrivacyForbidden {
  readonly category: ReportCategory | '';
  readonly summary: string;
  readonly roomContextLabel?: string;
}

export type ReportSheetPresentation = 'panel' | 'dialog';

export interface ReportClosedState extends SafetyPrivacyForbidden {
  readonly kind: 'closed';
  readonly triggerLabel?: string;
  readonly presentation?: never;
  readonly headline?: never;
  readonly audience?: never;
  readonly audienceHintText?: never;
  readonly maxSummaryChars?: never;
  readonly draft?: never;
  readonly errors?: never;
  readonly retryError?: never;
  readonly busy?: never;
  readonly confirmationMessage?: never;
  readonly category?: never;
  readonly redactedCaseRef?: never;
  readonly submittedAtIso?: never;
}

export interface ReportOpenState extends SafetyPrivacyForbidden {
  readonly kind: 'open';
  readonly presentation?: ReportSheetPresentation;
  readonly headline: string;
  readonly audience?: AudienceScope;
  readonly audienceHintText: string;
  readonly maxSummaryChars: number;
  readonly draft: ReportDraft;
  readonly errors?: ReportValidationErrors;
  readonly retryError?: ReportRetryError;
  readonly busy?: boolean;
  readonly confirmationMessage?: never;
  readonly category?: never;
  readonly redactedCaseRef?: never;
  readonly submittedAtIso?: never;
}

export interface ReportSubmittedState extends SafetyPrivacyForbidden {
  readonly kind: 'submitted';
  readonly presentation?: ReportSheetPresentation;
  readonly headline: string;
  readonly confirmationMessage: string;
  readonly category: ReportCategory;
  /** Masked reference (e.g. "SLG-••••-7K2P"); never a raw email or internal ID. */
  readonly redactedCaseRef: string;
  readonly submittedAtIso?: string;
  readonly audience?: never;
  readonly audienceHintText?: never;
  readonly maxSummaryChars?: never;
  readonly draft?: never;
  readonly errors?: never;
  readonly retryError?: never;
  readonly busy?: never;
}

export type ReportSheetState =
  | ReportClosedState
  | ReportOpenState
  | ReportSubmittedState;

export type SafetySectionFocus = 'overview' | 'privacy' | 'deletion' | 'help' | 'report';

export type SafetySurfacesBusyAction =
  | 'deleting-account'
  | 'submitting-report'
  | 'signing-out';

export interface SafetyActiveSurfacesView extends SafetyPrivacyForbidden {
  readonly kind: 'safety-active';
  readonly postmarkDateLabel: string;
  readonly account: SafetyAccountSummary;
  readonly privacyPromises: readonly SafetyPrivacyPromise[];
  readonly deletion: DeletionEligibleState | DeletionBlockedState | DeletionRetryErrorState;
  readonly helpTopics: readonly SafetyHelpTopic[];
  readonly reportSheet: ReportSheetState;
  readonly highlightedSection?: SafetySectionFocus;
  readonly busyAction?: SafetySurfacesBusyAction;
  readonly statusNotice?: SafetyNotice;
}

export interface SafetyDeletedSurfacesView extends SafetyPrivacyForbidden {
  readonly kind: 'safety-deleted';
  readonly postmarkDateLabel: string;
  readonly deletion: DeletionConfirmedState;
  readonly privacyPromises?: readonly SafetyPrivacyPromise[];
  readonly helpTopics?: readonly SafetyHelpTopic[];
  readonly highlightedSection?: SafetySectionFocus;
  readonly statusNotice?: SafetyNotice;
  readonly account?: never;
  readonly signedInInbox?: never;
  readonly displayAlias?: never;
  readonly reportSheet?: never;
  readonly busyAction?: never;
}

export type SafetySurfacesView =
  | SafetyActiveSurfacesView
  | SafetyDeletedSurfacesView;

export type U8SafetyView = {
  readonly screen: 'safety-surfaces';
  readonly view: SafetySurfacesView;
};

export type SafetyIntent =
  | { readonly type: 'open-report-sheet'; readonly category?: ReportCategory }
  | { readonly type: 'close-report-sheet' }
  | {
      readonly type: 'submit-report';
      readonly category: ReportCategory;
      readonly summary: string;
      readonly roomContextLabel?: string;
    }
  | { readonly type: 'confirm-delete-account' }
  | { readonly type: 'retry-delete-account' }
  | { readonly type: 'open-active-rooms' }
  | { readonly type: 'sign-out' }
  | { readonly type: 'back-to-letters' }
  | { readonly type: 'return-to-welcome' };

/**
 * Returns a finite non-negative integer when `value` is valid, or `fallback` otherwise.
 */
export function toFiniteCount(value: number | undefined, fallback = 0): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 0
      ? Math.floor(fallback)
      : 0;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return safeFallback;
  }
  return Math.floor(value);
}

/**
 * Returns a finite positive integer character limit (>= 1), falling back to `fallback`.
 */
export function toFinitePositiveLimit(value: number | undefined, fallback = 500): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 1
      ? Math.floor(fallback)
      : 500;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) {
    return safeFallback;
  }
  return Math.floor(value);
}
