import type { NoticeTone } from '../components/Notice';

export type HostParticipationMode = 'playing-host' | 'non-playing-host';

/** Physical addresses are never collected or stored in Sledge regardless of gift mode. */
export type GiftMode = 'bought' | 'handmade' | 'digital' | 'either';

/** Draw commitment settlement mode (records the round commitment; never pools money or payments). */
export type SettlementMode = 'server-only' | 'solana-devnet-memo';

export interface RoomTerms {
  readonly title: string;
  /** Gift budget in INR (0..100000; 0 is valid for zero-cost exchanges). */
  readonly budgetInr: number;
  /** ISO-8601 UTC timestamp formatted in Asia/Kolkata (IST). */
  readonly joinByIso: string;
  /** ISO-8601 UTC timestamp formatted in Asia/Kolkata (IST). */
  readonly sendByIso: string;
  /** ISO-8601 UTC timestamp formatted in Asia/Kolkata (IST). */
  readonly openAtIso: string;
  readonly giftMode: GiftMode;
  readonly settlementMode: SettlementMode;
  /** Optional explicit label override for settlement mode in TermsStrip. */
  readonly settlementModeLabel?: string;
}

export type TermsEditorMode = 'create' | 'edit';

export interface TermsDraft extends RoomTerms {
  readonly hostMode: HostParticipationMode;
}

export interface TermsValidationErrors {
  readonly title?: string;
  readonly budgetInr?: string;
  readonly joinByIso?: string;
  readonly sendByIso?: string;
  readonly openAtIso?: string;
  readonly form?: string;
}

export interface TermsEditorReadyView {
  readonly kind: 'terms-editor';
  readonly mode: TermsEditorMode;
  readonly roomId?: string;
  readonly draft: TermsDraft;
  readonly errors?: TermsValidationErrors;
  readonly hasUnsavedChanges?: boolean;
  readonly busy?: boolean;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export type TermsEditorView = TermsEditorReadyView;

export type RosterReadinessStatus = 'ready' | 'pending' | 'needs-review';

export interface RosterReadinessEntry {
  readonly memberId: string;
  /** Fictional participant display alias; never a secret or auth token. */
  readonly displayAlias: string;
  readonly role: 'playing-host' | 'participant';
  readonly readyStatus: RosterReadinessStatus;
  readonly statusVerb: string;
  readonly statusText: string;
  /** Privacy invariant: readiness rows never carry recipient, wish, veto, or email fields. */
  readonly matchedRecipient?: never;
  readonly recipientAlias?: never;
  readonly drawTargetId?: never;
  readonly wishCard?: never;
  readonly wishNote?: never;
  readonly privateVetoes?: never;
  readonly vetoedMemberIds?: never;
  readonly inboxEmail?: never;
}

export type HostInviteStatus = 'unused' | 'revoked';

export interface HostInviteRecord {
  readonly inviteId: string;
  /** Non-secret invite slot label (never a target email or match). */
  readonly label: string;
  /** Present only for a freshly generated one-time link or active copyFallback; never assumed stored. */
  readonly shareUrl?: string;
  readonly status: HostInviteStatus;
  readonly createdAtIso: string;
  readonly expiresAtIso: string;
  readonly revokedAtIso?: string;
  readonly targetEmail?: never;
  readonly matchedRecipient?: never;
  readonly wishCard?: never;
  readonly privateVetoes?: never;
}

export interface HostInviteCopyFallback {
  readonly inviteId: string;
  readonly shareUrl: string;
  readonly reason: string;
}

export type HostRoomBusyAction =
  | 'creating-invite'
  | 'revoking-invite'
  | 'freezing-admissions'
  | 'running-draw';

export interface HostRoomNotice {
  readonly tone: NoticeTone;
  readonly verb: string;
  readonly text: string;
}

export interface HostRoomActiveView {
  readonly kind: 'host-room';
  readonly roomId: string;
  readonly terms: RoomTerms;
  readonly hostMode: HostParticipationMode;
  /** Fictional host alias when hostMode is 'playing-host'; omitted for 'non-playing-host'. */
  readonly hostAlias?: string;
  readonly postmarkDateLabel: string;
  readonly admissionsFrozen: boolean;
  readonly minParticipantsForDraw: number;
  readonly roster: readonly RosterReadinessEntry[];
  readonly invites: readonly HostInviteRecord[];
  /** Prop-driven manual copy fallback shown when host clipboard copy fails. */
  readonly copyFallback?: HostInviteCopyFallback;
  readonly busyAction?: HostRoomBusyAction;
  readonly statusNotice?: HostRoomNotice;
  /** Privacy invariant: host views never carry draw maps, matches, wish cards, or vetoes. */
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export interface HostRoomLoadingView {
  readonly kind: 'loading';
  readonly skeletonCount?: number;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export interface HostRoomErrorView {
  readonly kind: 'error';
  readonly headline: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly busy?: boolean;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export type HostRoomView =
  | HostRoomActiveView
  | HostRoomLoadingView
  | HostRoomErrorView;

export interface InviteAcceptOfferView {
  readonly kind: 'offer';
  readonly inviteId: string;
  readonly roomId: string;
  readonly inviterAlias: string;
  readonly hostMode: HostParticipationMode;
  readonly signedInAlias: string;
  readonly signedInInbox: string;
  readonly initialAlias?: string;
  readonly terms: RoomTerms;
  readonly postmarkDateLabel: string;
  /** Aggregate capacity/join text without revealing member aliases or emails. */
  readonly spotsSummary: string;
  readonly busyAction?: 'accepting' | 'declining';
  readonly aliasError?: string;
  readonly consentError?: string;
  readonly roster?: never;
  readonly rosterAliases?: never;
  readonly targetEmail?: never;
  readonly matchedRecipient?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export interface InviteAcceptFullRoomView {
  readonly kind: 'full-room';
  readonly roomTitle?: string;
  readonly capacitySummary: string;
  readonly busy?: boolean;
  readonly targetEmail?: never;
  readonly expectedInbox?: never;
  readonly expectedInboxHint?: never;
  readonly roster?: never;
  readonly rosterAliases?: never;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export interface InviteAcceptRevokedView {
  readonly kind: 'revoked';
  readonly reason: string;
  readonly busy?: boolean;
  readonly targetEmail?: never;
  readonly expectedInbox?: never;
  readonly expectedInboxHint?: never;
  readonly roster?: never;
  readonly rosterAliases?: never;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export interface InviteAcceptUnavailableView {
  readonly kind: 'unavailable';
  readonly headline: string;
  readonly reason: string;
  readonly retryable?: boolean;
  readonly busy?: boolean;
  readonly targetEmail?: never;
  readonly expectedInbox?: never;
  readonly expectedInboxHint?: never;
  readonly roster?: never;
  readonly rosterAliases?: never;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export interface InviteAcceptWrongInboxView {
  readonly kind: 'wrong-inbox';
  /** Currently signed-in inbox of the viewer; never reveals the invite's target email. */
  readonly signedInInbox: string;
  readonly reason: string;
  readonly busy?: boolean;
  readonly targetEmail?: never;
  readonly expectedInbox?: never;
  readonly expectedInboxHint?: never;
  readonly roster?: never;
  readonly rosterAliases?: never;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly wishCards?: never;
  readonly privateVetoes?: never;
}

export type InviteAcceptView =
  | InviteAcceptOfferView
  | InviteAcceptFullRoomView
  | InviteAcceptRevokedView
  | InviteAcceptUnavailableView
  | InviteAcceptWrongInboxView;

export type U3RoomView =
  | { readonly screen: 'terms-editor'; readonly view: TermsEditorView }
  | { readonly screen: 'host-room'; readonly view: HostRoomView }
  | { readonly screen: 'invite-accept'; readonly view: InviteAcceptView };

export type TermsEditorIntent =
  | { readonly type: 'save-terms'; readonly roomId?: string; readonly draft: TermsDraft }
  | { readonly type: 'discard-terms'; readonly roomId?: string };

export type HostRoomIntent =
  | { readonly type: 'edit-terms'; readonly roomId: string }
  | { readonly type: 'create-invite'; readonly roomId: string; readonly inviteeEmail: string }
  | {
      readonly type: 'request-copy-invite';
      readonly roomId: string;
      readonly inviteId: string;
      readonly shareUrl: string;
    }
  | { readonly type: 'dismiss-copy-fallback'; readonly roomId: string; readonly inviteId: string }
  | { readonly type: 'revoke-invite'; readonly roomId: string; readonly inviteId: string }
  | { readonly type: 'freeze-admissions'; readonly roomId: string }
  | { readonly type: 'run-draw'; readonly roomId: string }
  | { readonly type: 'retry-host-room' }
  | { readonly type: 'back-to-letters' };

export type InviteAcceptIntent =
  | {
      readonly type: 'accept-invite';
      readonly inviteId: string;
      readonly roomId: string;
      readonly displayAlias: string;
      readonly consentAccepted: true;
    }
  | { readonly type: 'decline-invite'; readonly inviteId: string; readonly roomId: string }
  | { readonly type: 'switch-account' }
  | { readonly type: 'retry-invite-load' }
  | { readonly type: 'back-to-letters' };

export type RoomSetupIntent = TermsEditorIntent | HostRoomIntent | InviteAcceptIntent;
