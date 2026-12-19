import type { NoticeTone } from '../components/Notice.tsx';

export type PromptPolicyVersion = 1;
export type PromptId = 'BooksOrCocoa';
export type PromptChoice = 'Books' | 'Cocoa';
export type PromptReportCategory = 'Harassment' | 'Privacy' | 'Other';
export type PromptReviewAction = 'Quarantine' | 'Suspend' | 'Restore';
export type PromptReviewReason = 'Safety' | 'Evidence reviewed' | 'Appeal upheld';

/**
 * Compile-time privacy guard for U9 local preset prompt surfaces (B12 / #164).
 * Structurally forbids free text, contact details, uploads, public identity,
 * reporter identity, and pairing/draw graphs.
 */
export interface LocalPromptPrivacyForbidden {
  readonly freeText?: never;
  readonly contact?: never;
  readonly contactInfo?: never;
  readonly email?: never;
  readonly phone?: never;
  readonly upload?: never;
  readonly publicIdentity?: never;
  readonly reporter?: never;
  readonly reporterId?: never;
  readonly reporterAlias?: never;
  readonly reporterEmail?: never;
  readonly pairingGraph?: never;
  readonly drawMap?: never;
  readonly matchedRecipient?: never;
  readonly matchedRecipients?: never;
}

export interface VisiblePromptEntry extends LocalPromptPrivacyForbidden {
  readonly kind: 'visible';
  readonly contentId: string;
  readonly promptId: PromptId;
  readonly choice: PromptChoice;
  /** Room-scoped synthetic alias only; never public identity. */
  readonly alias: string;
  readonly canHide: boolean;
  readonly canReport: boolean;
}

export interface HiddenPromptEntry extends LocalPromptPrivacyForbidden {
  readonly kind: 'hidden';
  readonly contentId: string;
  readonly canReport: boolean;
  readonly promptId?: never;
  readonly choice?: never;
  readonly alias?: never;
  readonly canHide?: never;
}

export type PromptBoardEntry = VisiblePromptEntry | HiddenPromptEntry;

export interface PromptConsentState extends LocalPromptPrivacyForbidden {
  readonly policyVersion: PromptPolicyVersion;
  readonly accepted: boolean;
  readonly canToggleConsent: boolean;
  readonly busy?: boolean;
}

export interface PromptComposerState extends LocalPromptPrivacyForbidden {
  readonly promptId: PromptId;
  readonly selectedChoice: PromptChoice | '';
  /** Explicit server-derived capability flag; UI never infers eligibility from role. */
  readonly canPostPrompt: boolean;
  readonly postsUsed: number;
  readonly maxPosts: number;
  readonly cooldownSecondsRemaining?: number;
  readonly busy?: boolean;
}

export interface MissingPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'missing-board';
  readonly headline: string;
  readonly explanation: string;
  readonly prompts?: never;
}

export interface EmptyPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'empty';
  readonly headline: string;
  readonly explanation: string;
  readonly prompts: readonly [];
}

export interface LoadingPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'loading';
  readonly headline: string;
  readonly explanation: string;
  readonly skeletonCount?: number;
  readonly prompts?: never;
}

export interface ActivePromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'active';
  readonly headline: string;
  readonly explanation: string;
  readonly prompts: readonly PromptBoardEntry[];
}

export interface CooldownPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'cooldown';
  readonly headline: string;
  readonly explanation: string;
  readonly retryAfterSeconds: number;
  readonly prompts: readonly PromptBoardEntry[];
}

export interface LimitReachedPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'limit-reached';
  readonly headline: string;
  readonly explanation: string;
  readonly postsUsed: number;
  readonly maxPosts: number;
  readonly prompts: readonly PromptBoardEntry[];
}

export interface StaleRevisionPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'stale-revision';
  readonly headline: string;
  readonly explanation: string;
  readonly canRefresh: boolean;
  readonly refreshLabel?: string;
  readonly prompts: readonly PromptBoardEntry[];
}

export interface BlockedPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'blocked';
  readonly headline: string;
  readonly explanation: string;
  readonly hideBeforeBlockNote: string;
  readonly prompts: readonly PromptBoardEntry[];
}

export interface PausedPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'paused';
  readonly headline: string;
  readonly explanation: string;
  readonly prompts?: never;
}

export interface UnavailableReviewerPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'unavailable-reviewer';
  readonly headline: string;
  readonly explanation: string;
  readonly prompts?: never;
}

export interface PostDrawPromptBoardState extends LocalPromptPrivacyForbidden {
  readonly kind: 'post-draw';
  readonly headline: string;
  readonly explanation: string;
  readonly prompts?: never;
}

export type PromptBoardState =
  | MissingPromptBoardState
  | EmptyPromptBoardState
  | LoadingPromptBoardState
  | ActivePromptBoardState
  | CooldownPromptBoardState
  | LimitReachedPromptBoardState
  | StaleRevisionPromptBoardState
  | BlockedPromptBoardState
  | PausedPromptBoardState
  | UnavailableReviewerPromptBoardState
  | PostDrawPromptBoardState;

export interface PromptReportClosedState extends LocalPromptPrivacyForbidden {
  readonly kind: 'closed';
  readonly presentation?: never;
  readonly contentId?: never;
  readonly entryKind?: never;
  readonly targetAlias?: never;
  readonly selectedCategory?: never;
  readonly error?: never;
  readonly busy?: never;
  readonly confirmationMessage?: never;
  readonly category?: never;
  readonly redactedCaseRef?: never;
  readonly submittedAtIso?: never;
}

export interface PromptReportOpenState extends LocalPromptPrivacyForbidden {
  readonly kind: 'open';
  readonly presentation?: 'panel' | 'dialog';
  readonly contentId: string;
  readonly entryKind: 'visible' | 'hidden';
  /** Shown only for visible entries; never provided for hidden entries. */
  readonly targetAlias?: string;
  readonly selectedCategory: PromptReportCategory | '';
  readonly error?: string;
  readonly busy?: boolean;
  readonly confirmationMessage?: never;
  readonly category?: never;
  readonly redactedCaseRef?: never;
  readonly submittedAtIso?: never;
}

export interface PromptReportSubmittedState extends LocalPromptPrivacyForbidden {
  readonly kind: 'submitted';
  readonly presentation?: 'panel' | 'dialog';
  readonly contentId: string;
  readonly category: PromptReportCategory;
  readonly redactedCaseRef: string;
  readonly confirmationMessage: string;
  readonly submittedAtIso?: string;
  readonly entryKind?: never;
  readonly targetAlias?: never;
  readonly selectedCategory?: never;
  readonly error?: never;
  readonly busy?: never;
}

export type PromptReportSheetState =
  | PromptReportClosedState
  | PromptReportOpenState
  | PromptReportSubmittedState;

export interface PromptCaseEvidence extends LocalPromptPrivacyForbidden {
  readonly caseId: string;
  readonly contentId: string;
  readonly promptId: PromptId;
  readonly choice: PromptChoice;
  /** Target participant's room alias; reporter identity is never included. */
  readonly alias: string;
  readonly category: PromptReportCategory;
  readonly action?: PromptReviewAction;
  readonly appealed: boolean;
  /** Explicit server-derived capability flag; UI never infers reviewer eligibility. */
  readonly canReview: boolean;
  readonly selectedAction?: PromptReviewAction | '';
  readonly selectedReason?: PromptReviewReason | '';
  readonly reasonError?: string;
  readonly restrictionNotice?: string;
  readonly busy?: boolean;
}

export type LocalPromptSafetyNotice =
  | (LocalPromptPrivacyForbidden & {
      readonly kind: 'forbidden-role';
      readonly verb: string;
      readonly message: string;
    })
  | (LocalPromptPrivacyForbidden & {
      readonly kind: 'missing-reason';
      readonly verb: string;
      readonly message: string;
    })
  | (LocalPromptPrivacyForbidden & {
      readonly kind: 'refresh-conflict';
      readonly verb: string;
      readonly message: string;
      readonly canRefresh: boolean;
      readonly refreshLabel?: string;
    });

export interface LocalPromptNotice extends LocalPromptPrivacyForbidden {
  readonly tone: NoticeTone;
  readonly verb: string;
  readonly text: string;
}

export interface LocalPromptRoomView extends LocalPromptPrivacyForbidden {
  readonly kind: 'local-prompt-room';
  readonly roomId: string;
  readonly roomTitle: string;
  readonly revision: number;
  readonly postmarkDateLabel: string;
  /** Room-scoped alias only; never public identity. */
  readonly viewerAlias: string;
  readonly canRefresh: boolean;
  readonly consent: PromptConsentState;
  readonly composer: PromptComposerState;
  readonly board: PromptBoardState;
  readonly reportSheet: PromptReportSheetState;
  readonly caseReview?: PromptCaseEvidence;
  readonly safetyNotice?: LocalPromptSafetyNotice;
  readonly statusNotice?: LocalPromptNotice;
}

export type U9LocalPromptView = {
  readonly screen: 'local-prompt-room';
  readonly view: LocalPromptRoomView;
};

export type LocalPromptIntent =
  | {
      readonly type: 'promptConsent';
      readonly policyVersion: PromptPolicyVersion;
      readonly accepted: boolean;
    }
  | {
      readonly type: 'prompt';
      readonly promptId: PromptId;
      readonly choice: PromptChoice;
    }
  | {
      readonly type: 'hidePrompt';
      readonly contentId: string;
    }
  | {
      readonly type: 'openReportPrompt';
      readonly contentId: string;
    }
  | {
      readonly type: 'closeReportPrompt';
    }
  | {
      readonly type: 'reportPrompt';
      readonly contentId: string;
      readonly category: PromptReportCategory;
    }
  | {
      readonly type: 'refresh';
    }
  | {
      readonly type: 'reviewDecision';
      readonly caseId: string;
      readonly action: PromptReviewAction;
      readonly reason: PromptReviewReason;
    };

/**
 * Returns a finite non-negative integer, falling back to `fallback` otherwise.
 */
export function toFinitePromptCount(value: number | undefined, fallback = 0): number {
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
 * Returns a finite positive skeleton count clamped to [1, 4], defaulting to 3.
 */
export function toFinitePromptSkeletonCount(value: number | undefined, fallback = 3): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback)
      ? Math.min(4, Math.max(1, Math.floor(fallback)))
      : 3;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return safeFallback;
  }
  return Math.min(4, Math.max(1, Math.floor(value)));
}
