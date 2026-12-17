import { Amount, DateLine } from './Typography';
import type { GiftMode, RoomTerms, SettlementMode } from '../contracts/rooms';

export const GIFT_MODE_LABELS: Record<GiftMode, string> = {
  bought: 'Bought gift (no address stored)',
  handmade: 'Handmade gift (no address stored)',
  digital: 'Digital gift (no address stored)',
  either: 'Bought, handmade, or digital (no address stored)',
};

export const SETTLEMENT_MODE_LABELS: Record<SettlementMode, string> = {
  'server-only': 'Server-only draw record',
  'solana-devnet-memo': 'Solana devnet memo commitment',
};

export function normalizeBudgetInr(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100000, Math.max(0, Math.round(value)));
}

export interface TermsStripProps {
  terms: RoomTerms;
  /** Uses non-admission "Sample …" labels when shown inside read-only theme previews. */
  isExample?: boolean;
  className?: string;
}

/**
 * Reusable room terms strip displaying tabular INR budget (including ₹0),
 * IST join/send/open deadlines, gift mode, and settlement commitment mode (§7).
 */
export function TermsStrip({ terms, isExample = false, className = '' }: TermsStripProps) {
  const safeBudget = normalizeBudgetInr(terms.budgetInr);
  const giftLabel = GIFT_MODE_LABELS[terms.giftMode];
  const settlementLabel =
    terms.settlementModeLabel ?? SETTLEMENT_MODE_LABELS[terms.settlementMode];

  return (
    <dl
      className={[
        'grid grid-cols-1 gap-x-4 gap-y-3 text-base leading-6 sm:grid-cols-2',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex flex-col gap-0.5">
        <dt className="text-sm leading-5 text-pine/85">{isExample ? 'Example budget' : 'Gift budget'}</dt>
        <dd className="text-pine">
          <Amount amountInr={safeBudget} />
          {safeBudget === 0 ? (
            <span className="ml-1.5 text-sm leading-5 text-pine/85">(zero-cost)</span>
          ) : null}
        </dd>
      </div>

      <div className="flex flex-col gap-0.5">
        <dt className="text-sm leading-5 text-pine/85">Gift mode</dt>
        <dd className="font-medium break-words text-pine">{giftLabel}</dd>
      </div>

      <div className="flex flex-col gap-0.5">
        <dt className="text-sm leading-5 text-pine/85">{isExample ? 'Sample RSVP cutoff' : 'Join by'}</dt>
        <dd className="text-pine">
          <DateLine value={terms.joinByIso} includeTime />
        </dd>
      </div>

      <div className="flex flex-col gap-0.5">
        <dt className="text-sm leading-5 text-pine/85">{isExample ? 'Sample send by' : 'Send by'}</dt>
        <dd className="text-pine">
          <DateLine value={terms.sendByIso} includeTime />
        </dd>
      </div>

      <div className="flex flex-col gap-0.5">
        <dt className="text-sm leading-5 text-pine/85">{isExample ? 'Sample open letters' : 'Open letters'}</dt>
        <dd className="text-pine">
          <DateLine value={terms.openAtIso} includeTime />
        </dd>
      </div>

      <div className="flex flex-col gap-0.5">
        <dt className="text-sm leading-5 text-pine/85">Draw commitment</dt>
        <dd className="font-medium break-words text-pine">{settlementLabel}</dd>
      </div>
    </dl>
  );
}
