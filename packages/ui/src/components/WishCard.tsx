import { useId } from 'react';
import { Heading, Secondary } from './Typography';
import type { WishNote } from '../contracts/wishWait';

export interface WishCardProps {
  wish: WishNote;
  /** Optional recipient alias (used in U5 Screen 08; omitted on Screen 06 self-preview). */
  recipientAlias?: string;
  heading?: string;
  headingAs?: 'h2' | 'h3' | 'h4';
  headingId?: string;
  className?: string;
}

function renderWishValue(value: string, emptyLabel: string) {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return <span className="text-pine/75">{emptyLabel}</span>;
  }
  return <span className="break-words [overflow-wrap:anywhere] text-pine">{trimmed}</span>;
}

/**
 * Read-only wish card showing 2 likes + 1 avoid or "Surprise me" (§7).
 * Designed for reuse on Screen 06 (self-preview) and U5 Screen 08 (giver letter).
 */
export function WishCard({
  wish,
  recipientAlias,
  heading = 'Gift wish card',
  headingAs = 'h2',
  headingId,
  className = '',
}: WishCardProps) {
  const generatedId = useId();
  const resolvedHeadingId = headingId ?? generatedId;

  return (
    <section
      aria-labelledby={resolvedHeadingId}
      className={['sledge-fold flex flex-col gap-4 p-5', className].filter(Boolean).join(' ')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Heading as={headingAs} id={resolvedHeadingId}>
            {heading}
          </Heading>
          {recipientAlias ? (
            <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
              Written for <strong className="font-semibold text-pine">{recipientAlias}</strong>
            </Secondary>
          ) : null}
        </div>
        <span className="shrink-0 rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-xs leading-4 font-semibold text-pine">
          {wish.surpriseMe ? 'Surprise me' : '2 likes · 1 avoid'}
        </span>
      </div>

      {wish.surpriseMe ? (
        <div className="sledge-perforated flex flex-col gap-1.5 pt-4">
          <p className="text-base leading-6 font-medium text-pine">Surprise me</p>
          <Secondary className="text-pine/85">
            No specific likes or avoids listed—pick anything thoughtful within the room terms.
          </Secondary>
        </div>
      ) : (
        <dl className="sledge-perforated flex flex-col gap-3 pt-4 text-base leading-6">
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm leading-5 text-pine/85">First like</dt>
            <dd className="font-medium">{renderWishValue(wish.likes[0], 'No first like added')}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm leading-5 text-pine/85">Second like</dt>
            <dd className="font-medium">{renderWishValue(wish.likes[1], 'No second like added')}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm leading-5 text-pine/85">Please avoid</dt>
            <dd className="font-medium">{renderWishValue(wish.avoid, 'Nothing to avoid noted')}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
