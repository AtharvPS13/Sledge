import type { NoticeTone } from '../components/Notice';
import type { RoomTerms, SettlementMode } from './rooms';
import type { WishNote } from './wishWait';

/**
 * Compile-time privacy guard for non-open AssignmentVM variants:
 * sealed, pending, paused, stale, gone, mismatch, and offline states structurally forbid
 * recipient, wish, and receipt fields.
 */
export interface RevealPrivacyForbidden {
  readonly recipient?: never;
  readonly wish?: never;
  readonly receipt?: never;
  readonly peerWishes?: never;
  readonly drawMap?: never;
  readonly matchedRecipients?: never;
}

export interface VerificationServerOnly {
  readonly kind: 'serverOnly';
  readonly drawNumber?: never;
  readonly rootPrefix?: never;
  readonly networkLabel?: never;
  readonly note?: string;
}

export interface VerificationChecking {
  readonly kind: 'checking';
  readonly drawNumber?: number;
  readonly networkLabel?: string;
}

export interface VerificationIncluded {
  readonly kind: 'included';
  readonly drawNumber: number;
  readonly networkLabel: string;
  readonly rootPrefix?: string;
  readonly checkedAtIso?: string;
}

export interface VerificationUnavailable {
  readonly kind: 'unavailable';
  readonly drawNumber?: number;
  readonly networkLabel?: string;
  readonly reason: string;
  readonly retryable?: boolean;
}

export interface VerificationHistorical {
  readonly kind: 'historical';
  readonly drawNumber: number;
  readonly networkLabel?: string;
  readonly supersededByVersion?: number;
  readonly reason: string;
}

export interface VerificationMismatch {
  readonly kind: 'mismatch';
  readonly drawNumber?: number;
  readonly networkLabel?: string;
  readonly reason: string;
  readonly expectedRootPrefix?: string;
  readonly observedRootPrefix?: string;
}

export type Verification =
  | VerificationServerOnly
  | VerificationChecking
  | VerificationIncluded
  | VerificationUnavailable
  | VerificationHistorical
  | VerificationMismatch;

export interface RevealRecipient {
  readonly memberId: string;
  /** Fictional participant display alias; never an email, secret, or auth token. */
  readonly displayAlias: string;
  /** Optional inside greeting line rendered in Georgia italic. */
  readonly greetingLine?: string;
}

export interface RevealReceiptSummary {
  readonly roundVersion: number;
  readonly verification: Exclude<Verification, VerificationMismatch>;
  readonly canInspectDetails: true;
}

export interface AssignmentSealedVM extends RevealPrivacyForbidden {
  readonly kind: 'sealed';
  readonly roundVersion: number;
  readonly canOpen: boolean;
  readonly sealedHint?: string;
}

export interface AssignmentOpenVM {
  readonly kind: 'open';
  readonly assignmentId: string;
  readonly roundVersion: number;
  readonly requiresAck: boolean;
  readonly ackCompleted?: boolean;
  readonly ackSummary?: string;
  readonly recipient: RevealRecipient;
  readonly wish: WishNote;
  readonly receipt: RevealReceiptSummary;
  readonly peerWishes?: never;
  readonly drawMap?: never;
  readonly matchedRecipients?: never;
}

export interface AssignmentPendingVM extends RevealPrivacyForbidden {
  readonly kind: 'pending';
  readonly roundVersion: number;
  readonly headline: string;
  readonly reason: string;
}

export interface AssignmentPausedVM extends RevealPrivacyForbidden {
  readonly kind: 'paused';
  readonly roundVersion: number;
  readonly offline?: boolean;
  readonly headline: string;
  readonly reason: string;
}

export interface AssignmentStaleVM extends RevealPrivacyForbidden {
  readonly kind: 'stale';
  readonly staleVersion: number;
  readonly latestVersion: number;
  readonly headline: string;
  readonly reason: string;
}

export interface AssignmentGoneVM extends RevealPrivacyForbidden {
  readonly kind: 'gone';
  readonly headline: string;
  readonly reason: string;
}

export interface AssignmentMismatchVM extends RevealPrivacyForbidden {
  readonly kind: 'mismatch';
  readonly roundVersion: number;
  readonly verification: VerificationMismatch;
}

export type AssignmentVM =
  | AssignmentSealedVM
  | AssignmentOpenVM
  | AssignmentPendingVM
  | AssignmentPausedVM
  | AssignmentStaleVM
  | AssignmentGoneVM
  | AssignmentMismatchVM;

export interface RevealNotice {
  readonly tone: NoticeTone;
  readonly verb: string;
  readonly text: string;
}

export type RevealLetterBusyAction =
  | 'opening-letter'
  | 'hiding-letter'
  | 'checking-receipt'
  | 'acknowledging-version'
  | 'reporting-mismatch'
  | 'refreshing-letter';

export interface RevealLetterView extends RevealPrivacyForbidden {
  readonly kind: 'reveal-letter';
  readonly roomId: string;
  readonly terms: RoomTerms;
  readonly postmarkDateLabel: string;
  /** Viewer's own fictional room alias. */
  readonly viewerAlias: string;
  readonly viewerRole?: 'playing-host' | 'participant';
  readonly assignment: AssignmentVM;
  readonly busyAction?: RevealLetterBusyAction;
  readonly statusNotice?: RevealNotice;
}

export type ReceiptDetailsBusyAction =
  | 'retrying-check'
  | 'exporting-receipt'
  | 'reporting-mismatch';

interface ReceiptPrivacyForbidden {
  readonly recipient?: never;
  readonly wish?: never;
  readonly peerWishes?: never;
  readonly drawMap?: never;
  readonly matchedRecipients?: never;
}

export interface ReceiptDetailsOpenView extends ReceiptPrivacyForbidden {
  readonly kind: 'receipt-details';
  readonly roomId: string;
  readonly roomTitle: string;
  readonly postmarkDateLabel: string;
  readonly viewerAlias: string;
  /** Receipt details are only viewable after the assignment has been deliberately opened. */
  readonly assignmentStatus: 'open';
  readonly roundVersion: number;
  readonly settlementMode: SettlementMode;
  readonly networkLabel: string;
  readonly rootPrefix?: string;
  /** Optional public commitment/tx reference only; never a private witness or salt. */
  readonly publicRecordRef?: string;
  readonly checkedAtIso?: string;
  readonly verification: Verification;
  readonly localExportAvailable?: boolean;
  readonly busyAction?: ReceiptDetailsBusyAction;
  readonly statusNotice?: RevealNotice;
}

export interface ReceiptDetailsLockedView extends ReceiptPrivacyForbidden {
  readonly kind: 'locked';
  readonly roomId: string;
  readonly roomTitle: string;
  readonly postmarkDateLabel: string;
  readonly viewerAlias?: string;
  readonly assignmentStatus: 'sealed' | 'pending' | 'paused' | 'stale' | 'gone' | 'mismatch';
  readonly reason: string;
  readonly verification?: never;
  readonly rootPrefix?: never;
  readonly publicRecordRef?: never;
  readonly checkedAtIso?: never;
  readonly localExportAvailable?: never;
  readonly busyAction?: never;
  readonly statusNotice?: RevealNotice;
}

export type ReceiptDetailsView = ReceiptDetailsOpenView | ReceiptDetailsLockedView;

export type U5RevealView =
  | { readonly screen: 'reveal-letter'; readonly view: RevealLetterView }
  | { readonly screen: 'receipt-details'; readonly view: ReceiptDetailsView };

export type RevealLetterIntent =
  | { readonly type: 'open-letter'; readonly roomId: string; readonly roundVersion: number }
  | { readonly type: 'hide-letter'; readonly roomId: string }
  | { readonly type: 'check-receipt'; readonly roomId: string; readonly roundVersion: number }
  | {
      readonly type: 'ack-version';
      readonly roomId: string;
      readonly roundVersion: number;
      readonly assignmentId: string;
    }
  | { readonly type: 'open-receipt-details'; readonly roomId: string; readonly roundVersion: number }
  | {
      readonly type: 'report-mismatch';
      readonly roomId: string;
      readonly roundVersion: number;
      readonly drawNumber?: number;
    }
  | { readonly type: 'refresh-letter'; readonly roomId: string }
  | { readonly type: 'back-to-letters' };

export type ReceiptDetailsIntent =
  | { readonly type: 'retry-receipt-check'; readonly roomId: string; readonly roundVersion: number }
  | { readonly type: 'export-local-receipt'; readonly roomId: string; readonly roundVersion: number }
  | {
      readonly type: 'open-public-record';
      readonly roomId: string;
      readonly roundVersion: number;
      readonly publicRecordRef: string;
    }
  | {
      readonly type: 'report-mismatch';
      readonly roomId: string;
      readonly roundVersion: number;
      readonly drawNumber?: number;
    }
  | { readonly type: 'back-to-letter'; readonly roomId: string }
  | { readonly type: 'back-to-letters' };

export type RevealIntent = RevealLetterIntent | ReceiptDetailsIntent;

/**
 * Returns a non-negative integer when `value` is finite, or `null` otherwise.
 */
export function toFiniteWhole(value: number | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.floor(value);
}
