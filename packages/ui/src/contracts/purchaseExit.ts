import type { NoticeTone } from '../components/Notice';
import type { RevealRecipient, Verification, VerificationMismatch } from './reveal';
import type { RoomTerms } from './rooms';
import type { WishNote } from './wishWait';

export type FulfilmentStage =
  | 'unreserved'
  | 'reserved'
  | 'bought'
  | 'sent'
  | 'received';

export type PurchaseLockStatus = 'unlocked' | 'pending' | 'protected';

export type PurchaseExitViewerRole = 'playing-host' | 'participant';

export interface PurchaseExitNotice {
  readonly tone: NoticeTone;
  readonly verb: string;
  readonly text: string;
}

/**
 * Compile-time privacy guard for Screen 10 (PurchaseProgressView):
 * only carries the viewer's own revealed assignment fulfilment state and forbids
 * giver identity, peer purchase states, peer vetoes, and draw maps.
 */
export interface PurchaseProgressPrivacyForbidden {
  readonly giver?: never;
  readonly giverId?: never;
  readonly giverAlias?: never;
  readonly giverEmail?: never;
  readonly peerPurchases?: never;
  readonly peerPurchaseStates?: never;
  readonly peerFulfilment?: never;
  readonly peerVetoes?: never;
  readonly privateVetoes?: never;
  readonly vetoedMemberIds?: never;
  readonly drawMap?: never;
  readonly matchedRecipients?: never;
}

/**
 * Compile-time privacy guard for Screen 11 (ExitAndRevisionView):
 * structurally forbids superseded recipient aliases, exiting member aliases,
 * locked-buyer aliases, colliding pairs, candidate counts, and draw maps.
 */
export interface ExitAndRevisionPrivacyForbidden {
  readonly supersededRecipient?: never;
  readonly supersededRecipientAlias?: never;
  readonly oldRecipient?: never;
  readonly oldRecipientAlias?: never;
  readonly previousRecipient?: never;
  readonly previousRecipientAlias?: never;
  readonly exitingMember?: never;
  readonly exitingMemberAlias?: never;
  readonly exitingMemberId?: never;
  readonly leakerAlias?: never;
  readonly lockedBuyer?: never;
  readonly lockedBuyerAlias?: never;
  readonly lockedBuyerAliases?: never;
  readonly collidingPair?: never;
  readonly collidingPairs?: never;
  readonly forcedPair?: never;
  readonly forcedPairs?: never;
  readonly candidateCount?: never;
  readonly candidateCounts?: never;
  readonly matchingCount?: never;
  readonly drawMap?: never;
  readonly matchedRecipients?: never;
  readonly peerPurchases?: never;
  readonly peerVetoes?: never;
  readonly giverAlias?: never;
}

export type PurchaseProgressBusyAction =
  | 'marking-reserved'
  | 'marking-bought'
  | 'marking-sent'
  | 'marking-received'
  | 'checking-receipt'
  | 'acknowledging-version'
  | 'hiding-letter';

export interface PurchaseProgressView extends PurchaseProgressPrivacyForbidden {
  readonly kind: 'purchase-progress';
  readonly roomId: string;
  readonly terms: RoomTerms;
  readonly postmarkDateLabel: string;
  /** Viewer's own fictional room alias. */
  readonly viewerAlias: string;
  readonly viewerRole?: PurchaseExitViewerRole;
  readonly assignmentId: string;
  readonly roundVersion: number;
  readonly stage: FulfilmentStage;
  readonly lockStatus: PurchaseLockStatus;
  readonly requiresAck: boolean;
  readonly ackCompleted?: boolean;
  readonly recipient: RevealRecipient;
  readonly wish: WishNote;
  /** Mismatch verification is excluded so Screen 10 never renders recipient/wish on mismatch. */
  readonly verification: Exclude<Verification, VerificationMismatch>;
  readonly stageUpdatedAtIso?: string;
  readonly canExitRound?: boolean;
  readonly busyAction?: PurchaseProgressBusyAction;
  readonly statusNotice?: PurchaseExitNotice;
}

export type ExitAndRevisionBusyAction =
  | 'exiting-round'
  | 'opening-letter'
  | 'acknowledging-version'
  | 'refreshing-status';

interface ExitAndRevisionBase extends ExitAndRevisionPrivacyForbidden {
  readonly roomId: string;
  readonly terms: RoomTerms;
  readonly postmarkDateLabel: string;
  /** Viewer's own fictional room alias. */
  readonly viewerAlias: string;
  readonly viewerRole?: PurchaseExitViewerRole;
  readonly roundVersion: number;
  readonly busyAction?: ExitAndRevisionBusyAction;
  readonly statusNotice?: PurchaseExitNotice;
}

export interface ExitPromptView extends ExitAndRevisionBase {
  readonly kind: 'exit-prompt';
  readonly stage: FulfilmentStage;
  readonly lockStatus: PurchaseLockStatus;
  readonly headline: string;
  readonly impactSummary: string;
  readonly recipient?: never;
  readonly wish?: never;
}

export interface ExitBlockedView extends ExitAndRevisionBase {
  readonly kind: 'exit-blocked';
  readonly stage: Exclude<FulfilmentStage, 'unreserved'>;
  readonly lockStatus: 'protected';
  readonly headline: string;
  readonly blockedReason: string;
  readonly guidance: string;
  readonly recipient?: never;
  readonly wish?: never;
}

export interface ExitConfirmedView extends ExitAndRevisionBase {
  readonly kind: 'exited';
  readonly headline: string;
  readonly confirmationMessage: string;
  readonly exitedAtIso?: string;
  readonly recipient?: never;
  readonly wish?: never;
}

export interface RevisedProtectedUnchangedView extends ExitAndRevisionBase {
  readonly kind: 'revised-protected-unchanged';
  readonly previousVersion?: number;
  readonly assignmentId: string;
  readonly stage: FulfilmentStage;
  readonly lockStatus: 'protected';
  readonly requiresAck: boolean;
  readonly ackCompleted?: boolean;
  readonly headline: string;
  readonly unchangedReason: string;
  readonly recipient?: never;
  readonly wish?: never;
}

export interface RevisedSealedView extends ExitAndRevisionBase {
  readonly kind: 'revised-sealed';
  readonly previousVersion?: number;
  readonly headline: string;
  readonly reason: string;
  readonly sealedHint?: string;
  readonly canOpenLetter: boolean;
  readonly assignmentId?: never;
  readonly recipient?: never;
  readonly wish?: never;
}

export interface ProtectionHoldView extends ExitAndRevisionBase {
  readonly kind: 'protection-hold';
  readonly headline: string;
  readonly neutralReason: string;
  readonly guidance: string;
  readonly canRefresh?: boolean;
  readonly assignmentId?: never;
  readonly recipient?: never;
  readonly wish?: never;
}

export type ExitAndRevisionView =
  | ExitPromptView
  | ExitBlockedView
  | ExitConfirmedView
  | RevisedProtectedUnchangedView
  | RevisedSealedView
  | ProtectionHoldView;

export type U6PurchaseExitView =
  | { readonly screen: 'purchase-progress'; readonly view: PurchaseProgressView }
  | { readonly screen: 'exit-revision'; readonly view: ExitAndRevisionView };

export type PurchaseProgressIntent =
  | {
      readonly type: 'advance-fulfilment';
      readonly roomId: string;
      readonly roundVersion: number;
      readonly assignmentId: string;
      readonly nextStage: Exclude<FulfilmentStage, 'unreserved'>;
    }
  | {
      readonly type: 'ack-version';
      readonly roomId: string;
      readonly roundVersion: number;
      readonly assignmentId: string;
    }
  | { readonly type: 'check-receipt'; readonly roomId: string; readonly roundVersion: number }
  | { readonly type: 'open-receipt-details'; readonly roomId: string; readonly roundVersion: number }
  | { readonly type: 'open-exit-flow'; readonly roomId: string }
  | { readonly type: 'hide-letter'; readonly roomId: string }
  | { readonly type: 'back-to-letter'; readonly roomId: string }
  | { readonly type: 'back-to-letters' };

export type ExitAndRevisionIntent =
  | { readonly type: 'confirm-exit-round'; readonly roomId: string; readonly roundVersion: number }
  | { readonly type: 'open-revised-letter'; readonly roomId: string; readonly roundVersion: number }
  | {
      readonly type: 'ack-version';
      readonly roomId: string;
      readonly roundVersion: number;
      readonly assignmentId: string;
    }
  | { readonly type: 'open-purchase-progress'; readonly roomId: string; readonly roundVersion: number }
  | { readonly type: 'refresh-round-status'; readonly roomId: string }
  | { readonly type: 'back-to-letter'; readonly roomId: string }
  | { readonly type: 'back-to-letters' };

export type PurchaseExitIntent = PurchaseProgressIntent | ExitAndRevisionIntent;
