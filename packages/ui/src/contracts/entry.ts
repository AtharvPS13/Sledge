import type { NoticeTone } from '../components/Notice';

export interface EntryAccountSummary {
  /** Fictional participant display alias; never a secret or auth token. */
  readonly displayAlias: string;
  /** Verified inbox label shown for account clarity. */
  readonly inboxLabel: string;
}

export interface RoomStatusSummary {
  readonly tone: NoticeTone;
  readonly verb: string;
  readonly text: string;
}

export type WelcomeRoomRole = 'playing-host' | 'non-playing-host' | 'participant';

export interface WelcomeRoomSummary {
  readonly roomId: string;
  readonly roomName: string;
  readonly role: WelcomeRoomRole;
  /** Fictional participant alias in this room; omitted for a non-playing host. */
  readonly memberAlias?: string;
  /** Screen 01 ("My letters") never holds or renders a matched recipient. */
  readonly recipientAlias?: never;
  /** Gift budget in INR (0 is valid for zero-cost rooms). */
  readonly budgetInr: number;
  /** ISO-8601 UTC timestamp formatted in Asia/Kolkata (IST). */
  readonly sendByIso: string;
  /** Short date printed in the postmark stamp (e.g. "22 DEC"). */
  readonly postmarkDateLabel: string;
  readonly status: RoomStatusSummary;
  readonly actionLabel: string;
}

export interface WelcomeSignedOutView {
  readonly kind: 'signed-out';
  readonly seasonLabel?: string;
  readonly account?: never;
  readonly rooms?: never;
}

export interface WelcomeLoadingView {
  readonly kind: 'loading';
  readonly skeletonCount?: number;
  readonly account?: never;
  readonly rooms?: never;
}

export interface WelcomeErrorView {
  readonly kind: 'error';
  readonly headline: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly busy?: boolean;
  readonly account?: never;
  readonly rooms?: never;
}

export interface WelcomeReturningEmptyView {
  readonly kind: 'returning-empty';
  readonly account: EntryAccountSummary;
  readonly rooms?: never;
}

export interface WelcomeReturningActiveView {
  readonly kind: 'returning-active';
  readonly account: EntryAccountSummary;
  readonly rooms: readonly WelcomeRoomSummary[];
}

export type WelcomeScreenView =
  | WelcomeSignedOutView
  | WelcomeLoadingView
  | WelcomeErrorView
  | WelcomeReturningEmptyView
  | WelcomeReturningActiveView;

export interface SignInHandoffView {
  readonly kind: 'verified-inbox-handoff';
  readonly providerLabel: string;
  readonly expectedInboxHint?: string;
  readonly returnContextLabel?: string;
  readonly busy?: boolean;
  readonly account?: never;
  readonly rooms?: never;
}

export interface WrongInboxView {
  readonly kind: 'wrong-inbox';
  readonly signedInInbox: string;
  /** Optional masked hint to avoid inbox enumeration; omit when unknown or sensitive. */
  readonly expectedInboxHint?: string;
  readonly reason: string;
  readonly busy?: boolean;
  readonly account?: never;
  readonly rooms?: never;
}

export interface QuotaCooldownView {
  readonly kind: 'quota-cooldown';
  readonly cooldownSecondsRemaining: number;
  readonly attemptsUsed: number;
  readonly attemptsLimit: number;
  readonly inboxHint?: string;
  readonly busy?: boolean;
  readonly account?: never;
  readonly rooms?: never;
}

export type SessionRecoveryReason = 'expired-session' | 'callback-mismatch';

export interface SessionRecoveryView {
  readonly kind: 'session-recovery';
  readonly reason: SessionRecoveryReason;
  readonly detail: string;
  readonly busy?: boolean;
  readonly account?: never;
  readonly rooms?: never;
}

export type SignInRecoveryView =
  | SignInHandoffView
  | WrongInboxView
  | QuotaCooldownView
  | SessionRecoveryView;

export type U2EntryView =
  | { readonly screen: 'welcome'; readonly view: WelcomeScreenView }
  | { readonly screen: 'sign-in-recovery'; readonly view: SignInRecoveryView };

export type WelcomeIntent =
  | { readonly type: 'start-sign-in' }
  | { readonly type: 'open-room'; readonly roomId: string }
  | { readonly type: 'create-room' }
  | { readonly type: 'use-invite-link' }
  | { readonly type: 'browse-themes' }
  | { readonly type: 'retry-load' }
  | { readonly type: 'sign-out' };

export type SignInRecoveryIntent =
  | { readonly type: 'continue-verified-inbox' }
  | { readonly type: 'switch-account' }
  | { readonly type: 'retry-resend' }
  | { readonly type: 'back-to-welcome' };

export type EntryIntent = WelcomeIntent | SignInRecoveryIntent;
