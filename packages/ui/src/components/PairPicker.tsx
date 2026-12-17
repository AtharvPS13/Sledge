import { useId } from 'react';
import { CheckboxField } from './Fields';
import { Heading, Secondary } from './Typography';
import type { PairPickerSeat } from '../contracts/wishWait';

export interface PairPickerProps {
  seats: readonly PairPickerSeat[];
  /** Viewer's own memberId; filtered out defensively so a user can never exclude themselves. */
  viewerMemberId: string;
  selectedMemberIds: readonly string[];
  onChange: (nextSelectedMemberIds: readonly string[]) => void;
  disabled?: boolean;
  error?: string;
  headingId?: string;
  className?: string;
}

/**
 * Mutual-exclusion picker for Screen 06 (§7).
 * Filters out viewerMemberId defensively and handles long multilingual aliases cleanly.
 */
export function PairPicker({
  seats,
  viewerMemberId,
  selectedMemberIds,
  onChange,
  disabled = false,
  error,
  headingId,
  className = '',
}: PairPickerProps) {
  const generatedId = useId();
  const resolvedHeadingId = headingId ?? generatedId;
  const eligibleSeats = seats.filter((seat) => seat.memberId !== viewerMemberId);
  const selectedSet = new Set(selectedMemberIds);
  const visibleSelectedCount = eligibleSeats.filter((seat) => selectedSet.has(seat.memberId)).length;

  const toggleSeat = (memberId: string, checked: boolean) => {
    if (disabled || memberId === viewerMemberId) return;
    const next = new Set(
      eligibleSeats.map((seat) => seat.memberId).filter((id) => selectedSet.has(id)),
    );
    if (checked) {
      next.add(memberId);
    } else {
      next.delete(memberId);
    }
    onChange(Array.from(next));
  };

  return (
    <div
      role="group"
      aria-labelledby={resolvedHeadingId}
      className={['flex flex-col gap-4', className].filter(Boolean).join(' ')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Heading as="h2" id={resolvedHeadingId}>
            People not to pair with
          </Heading>
          <Secondary className="mt-1 text-pine/85">
            Neither of you will draw the other; we won’t show who asked.
          </Secondary>
        </div>
        <span className="tabular-nums shrink-0 rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold text-pine">
          {visibleSelectedCount} selected
        </span>
      </div>

      {error ? (
        <p role="alert" className="text-sm leading-5 font-medium text-wax">
          {error}
        </p>
      ) : null}

      {eligibleSeats.length === 0 ? (
        <Secondary className="rounded-[12px] border border-pine/20 bg-paper p-4 text-pine/85">
          No other room seats are available to exclude yet.
        </Secondary>
      ) : (
        <ul aria-label="Mutual exclusion seats" className="flex flex-col gap-2.5">
          {eligibleSeats.map((seat) => {
            const isChecked = selectedSet.has(seat.memberId);
            return (
              <li key={seat.memberId} className="min-w-0">
                <CheckboxField
                  name={`exclude-${seat.memberId}`}
                  label={seat.displayAlias}
                  hint={seat.role === 'playing-host' ? 'Playing host seat' : undefined}
                  disabled={disabled}
                  checked={isChecked}
                  onChange={(event) => toggleSeat(seat.memberId, event.target.checked)}
                  className="break-words [overflow-wrap:anywhere]"
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
