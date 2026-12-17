import { Heading, Secondary } from './Typography';
import type {
  HostParticipationMode,
  RosterReadinessEntry,
  RosterReadinessStatus,
} from '../contracts/rooms';

export interface ReadyListProps {
  entries: readonly RosterReadinessEntry[];
  hostMode?: HostParticipationMode;
  headingId?: string;
  emptyTitle?: string;
  emptyMessage?: string;
  className?: string;
}

const STATUS_STYLE: Record<RosterReadinessStatus, { badge: string; label: string }> = {
  ready: {
    badge: 'bg-mist text-pine border-pine/30',
    label: 'Ready',
  },
  pending: {
    badge: 'bg-paper text-pine border-pine/30',
    label: 'Pending',
  },
  'needs-review': {
    badge: 'bg-paper text-wax border-wax',
    label: 'Needs review',
  },
};

function StatusIcon({ status }: { status: RosterReadinessStatus }) {
  switch (status) {
    case 'ready':
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" className="shrink-0">
          <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="m5.2 8.2 1.9 1.9 3.7-3.8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'needs-review':
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" className="shrink-0">
          <path d="M8 2.2 14.2 13H1.8L8 2.2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 6.2v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="11.1" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'pending':
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" className="shrink-0">
          <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 4.8v3.4l2.2 1.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

/**
 * Roster readiness list showing display aliases and readiness status only (§7).
 * Never displays matched recipients, wish notes, vetoes, or email addresses.
 */
export function ReadyList({
  entries,
  hostMode,
  headingId = 'ready-list-heading',
  emptyTitle = 'No participants joined yet',
  emptyMessage = 'Send email-bound invites above. Friends appear here with readiness status only once they accept.',
  className = '',
}: ReadyListProps) {
  const readyCount = entries.filter((entry) => entry.readyStatus === 'ready').length;
  const totalCount = entries.length;

  return (
    <section
      aria-labelledby={headingId}
      className={['sledge-fold flex flex-col gap-4 p-6', className].filter(Boolean).join(' ')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <Heading as="h2" id={headingId}>
            Roster readiness
          </Heading>
          {hostMode === 'non-playing-host' ? (
            <Secondary className="mt-1 text-pine/85">
              Non-playing host mode: your organiser seat is excluded from the draw roster.
            </Secondary>
          ) : null}
        </div>
        <span className="tabular-nums rounded-[8px] border border-pine/25 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold text-pine">
          {readyCount} of {totalCount} ready
        </span>
      </div>

      {totalCount === 0 ? (
        <div className="sledge-perforated flex flex-col gap-1.5 pt-4">
          <p className="text-base leading-6 font-medium text-pine">{emptyTitle}</p>
          <Secondary className="text-pine/85">{emptyMessage}</Secondary>
        </div>
      ) : (
        <ul aria-label="Participant readiness" className="sledge-perforated flex flex-col gap-3 pt-4">
          {entries.map((entry) => {
            const style = STATUS_STYLE[entry.readyStatus];
            return (
              <li
                key={entry.memberId}
                className="flex flex-col gap-2 rounded-[12px] border border-pine/20 bg-paper p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold break-words text-pine">{entry.displayAlias}</span>
                    {entry.role === 'playing-host' ? (
                      <span className="rounded-[8px] border border-pine/25 bg-mist px-2 py-0.5 text-xs leading-4 font-medium text-pine">
                        Playing host
                      </span>
                    ) : null}
                  </div>
                  <Secondary className="mt-0.5 text-pine/85">{entry.statusText}</Secondary>
                </div>

                <span
                  className={[
                    'inline-flex shrink-0 items-center gap-1.5 self-start rounded-[8px] border px-2.5 py-1 text-sm leading-5 font-medium sm:self-center',
                    style.badge,
                  ].join(' ')}
                >
                  <StatusIcon status={entry.readyStatus} />
                  <span>{entry.statusVerb || style.label}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
