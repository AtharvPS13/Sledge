import type { NoticeTone } from '../components/Notice';
import type {
  HostParticipationMode,
  RoomTerms,
  RosterReadinessEntry,
} from './rooms';

/**
 * Compile-time privacy guard for Screen 06:
 * WishVetoView only carries the viewer's own draft and roster seat aliases for PairPicker.
 */
interface WishVetoPrivacyForbidden {
  readonly peerWishes?: never;
  readonly wishCards?: never;
  readonly peerVetoes?: never;
  readonly vetoAuthors?: never;
  readonly forcedPair?: never;
  readonly forcedPairs?: never;
  readonly candidateCount?: never;
  readonly matchedRecipient?: never;
  readonly matchedRecipients?: never;
  readonly recipientAlias?: never;
  readonly drawTargetId?: never;
  readonly drawMap?: never;
}

/**
 * Compile-time privacy guard for Screen 07:
 * WaitingProgressView (including infeasible and forced-match hold states)
 * must never name any veto author, forced pair, candidate count, or matched recipient.
 */
interface WaitingPrivacyForbidden {
  readonly vetoAuthor?: never;
  readonly vetoAuthorId?: never;
  readonly vetoAuthorAlias?: never;
  readonly vetoAuthors?: never;
  readonly vetoedMemberIds?: never;
  readonly privateVetoes?: never;
  readonly forcedPair?: never;
  readonly forcedPairs?: never;
  readonly forcedMemberIds?: never;
  readonly candidateCount?: never;
  readonly candidateCounts?: never;
  readonly matchingCount?: never;
  readonly validDrawCount?: never;
  readonly matchedRecipient?: never;
  readonly matchedRecipients?: never;
  readonly recipientAlias?: never;
  readonly drawTargetId?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly peerWishes?: never;
}

export interface WishNote {
  /** When true, the participant asks their giver to surprise them instead of listing likes/avoid. */
  readonly surpriseMe: boolean;
  /** Up to two gift likes (0..100 characters each when surpriseMe is false). */
  readonly likes: readonly [string, string];
  /** One gift avoid (0..100 characters when surpriseMe is false). */
  readonly avoid: string;
}

export interface PairPickerSeat {
  readonly memberId: string;
  /** Fictional participant display alias; never an email, secret, or auth token. */
  readonly displayAlias: string;
  readonly role?: 'playing-host' | 'participant';
  /** Privacy invariant: seat options never carry peer wishes, peer vetoes, or matches. */
  readonly wishCard?: never;
  readonly wishNote?: never;
  readonly privateVetoes?: never;
  readonly vetoedMemberIds?: never;
  readonly vetoAuthorId?: never;
  readonly matchedRecipient?: never;
  readonly recipientAlias?: never;
  readonly inboxEmail?: never;
}

export interface WishVetoDraft {
  readonly wish: WishNote;
  /** Member IDs of room seats mutually excluded from pairing with the viewer. */
  readonly excludedMemberIds: readonly string[];
}

export interface WishVetoValidationErrors {
  readonly like1?: string;
  readonly like2?: string;
  readonly avoid?: string;
  readonly exclusions?: string;
  readonly form?: string;
}

export interface WishWaitNotice {
  readonly tone: NoticeTone;
  readonly verb: string;
  readonly text: string;
}

export interface WishVetoRosterChangeBanner {
  readonly headline: string;
  readonly message: string;
}

export type WishVetoBusyAction = 'saving-draft' | 'confirming-ready';

export interface WishVetoEditorView extends WishVetoPrivacyForbidden {
  readonly kind: 'wish-editor';
  readonly roomId: string;
  /** Monotonic server roster epoch (§10, §11.2) included on save/ready intents. */
  readonly rosterEpoch: number;
  readonly terms: RoomTerms;
  readonly postmarkDateLabel: string;
  readonly viewerMemberId: string;
  /** Viewer's own fictional room display alias. */
  readonly viewerAlias: string;
  readonly viewerRole: 'playing-host' | 'participant';
  readonly isReady: boolean;
  readonly draft: WishVetoDraft;
  /** Eligible room seats (display aliases only) shown in PairPicker. */
  readonly rosterSeats: readonly PairPickerSeat[];
  /** Shown when room membership changed after a prior draft or ready confirmation. */
  readonly rosterChanged?: WishVetoRosterChangeBanner;
  readonly errors?: WishVetoValidationErrors;
  readonly statusNotice?: WishWaitNotice;
  readonly busyAction?: WishVetoBusyAction;
}

export type WishVetoView = WishVetoEditorView;

export type WaitingViewerRole = 'playing-host' | 'non-playing-host' | 'participant';

export type WaitingProgressBusyAction =
  | 'refreshing-status'
  | 'reopening-editing'
  | 'running-draw'
  | 'leaving-room'
  | 'ending-room';

/** Aggregate room readiness counters (safe for participant RoomVM without member roster). */
export interface WaitingReadinessSummary {
  readonly activeCount: number;
  readonly readyCount: number;
}

interface WaitingRoomContext extends WaitingPrivacyForbidden {
  readonly roomId: string;
  readonly terms: RoomTerms;
  readonly postmarkDateLabel: string;
  readonly hostMode: HostParticipationMode;
  readonly viewerRole: WaitingViewerRole;
  /** Viewer's own fictional alias; omitted for a non-playing host. */
  readonly viewerAlias?: string;
  /** Aggregate active/ready counts (§11.3 RoomVM vs HostVM readiness). */
  readonly summary: WaitingReadinessSummary;
  /** Host-only detailed readiness roster; omitted on participant RoomVM views. */
  readonly roster?: readonly RosterReadinessEntry[];
  readonly admissionsFrozen: boolean;
  readonly statusNotice?: WishWaitNotice;
  readonly busyAction?: WaitingProgressBusyAction;
}

export interface WaitingReadyProgressView extends WaitingRoomContext {
  readonly kind: 'waiting';
  readonly progressSummary?: string;
  /** Neutral flag indicating the join/wish cutoff passed; never implies silent removal. */
  readonly deadlineReached?: boolean;
  /** Server-computed availability flag for host draw trigger; UI never computes feasibility. */
  readonly canRunDraw?: boolean;
}

export interface WaitingSealingProgressView extends WaitingRoomContext {
  readonly kind: 'sealing';
  readonly stageLabel: string;
  readonly stageDetail: string;
  readonly commitmentLabel?: string;
}

export interface WaitingInfeasibleView extends WaitingRoomContext {
  readonly kind: 'infeasible';
  readonly headline: string;
  /** Neutral explanation without naming any participant, veto, or pair. */
  readonly neutralReason: string;
  readonly guidance: string;
}

export interface WaitingForcedHoldView extends WaitingRoomContext {
  readonly kind: 'forced-hold';
  readonly headline: string;
  /** Privacy-preserving hold explanation; never names pairs, veto authors, or candidate counts. */
  readonly holdReason: string;
  readonly guidance: string;
}

export interface WaitingRetryErrorView extends WaitingPrivacyForbidden {
  readonly kind: 'retry-error';
  readonly roomId?: string;
  readonly headline: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly busy?: boolean;
}

export type WaitingProgressView =
  | WaitingReadyProgressView
  | WaitingSealingProgressView
  | WaitingInfeasibleView
  | WaitingForcedHoldView
  | WaitingRetryErrorView;

export type U4WishWaitView =
  | { readonly screen: 'wish-veto'; readonly view: WishVetoView }
  | { readonly screen: 'waiting-progress'; readonly view: WaitingProgressView };

export type WishVetoIntent =
  | {
      readonly type: 'save-wish-draft';
      readonly roomId: string;
      readonly rosterEpoch: number;
      readonly draft: WishVetoDraft;
    }
  | {
      readonly type: 'confirm-wish-ready';
      readonly roomId: string;
      readonly rosterEpoch: number;
      readonly draft: WishVetoDraft;
    }
  | { readonly type: 'back-to-waiting'; readonly roomId: string };

export type WaitingProgressIntent =
  | { readonly type: 'edit-wish-and-veto'; readonly roomId: string }
  | { readonly type: 'refresh-waiting-status'; readonly roomId: string }
  | { readonly type: 'manage-host-room'; readonly roomId: string }
  | { readonly type: 'run-draw'; readonly roomId: string }
  | { readonly type: 'reopen-wish-editing'; readonly roomId: string }
  | { readonly type: 'leave-room'; readonly roomId: string }
  | { readonly type: 'end-room-incomplete'; readonly roomId: string }
  | { readonly type: 'retry-waiting-status'; readonly roomId?: string }
  | { readonly type: 'back-to-letters' };

export type WishWaitIntent = WishVetoIntent | WaitingProgressIntent;
