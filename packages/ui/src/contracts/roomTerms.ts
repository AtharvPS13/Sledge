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
