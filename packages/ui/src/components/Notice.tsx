import type { ReactNode } from 'react';

export type NoticeTone = 'info' | 'protected' | 'warning' | 'hold';

export interface NoticeProps {
  tone?: NoticeTone;
  /** Short active verb/status word (e.g. "Saved", "Protected", "Check", "Hold"). */
  verb: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

const TONE_STYLES: Record<
  NoticeTone,
  { container: string; badge: string; surface?: 'pine'; assertive: boolean }
> = {
  info: {
    container: 'bg-mist text-pine border-2 border-pine/30',
    badge: 'text-pine',
    assertive: false,
  },
  protected: {
    container: 'bg-pine text-paper border-2 border-brass',
    badge: 'text-brass',
    surface: 'pine',
    assertive: false,
  },
  warning: {
    container: 'bg-paper text-wax border-2 border-wax',
    badge: 'text-wax',
    assertive: true,
  },
  hold: {
    container: 'bg-wax text-paper border-2 border-[#7E192A]',
    badge: 'text-paper',
    assertive: true,
  },
};

function ToneIcon({ tone }: { tone: NoticeTone }) {
  switch (tone) {
    case 'protected':
      return (
        <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
          <path
            d="M10 2.5 16 5v4.8c0 3.7-2.5 6.8-6 7.7-3.5-.9-6-4-6-7.7V5l6-2.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="m7.3 10.2 1.8 1.8 3.6-3.7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'warning':
      return (
        <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
          <path
            d="M10 3 17.5 16.5H2.5L10 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M10 8v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="10" cy="14.2" r="1" fill="currentColor" />
        </svg>
      );
    case 'hold':
      return (
        <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 7v6M12 7v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'info':
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10 9v4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="10" cy="6.5" r="1" fill="currentColor" />
        </svg>
      );
  }
}

/**
 * Accessible status notice combining icon + verb + text without secrets (§7).
 * Info/protected use polite status; warning/hold use assertive alert.
 */
export function Notice({ tone = 'info', verb, children, action, className = '' }: NoticeProps) {
  const style = TONE_STYLES[tone];

  return (
    <div
      role={style.assertive ? 'alert' : 'status'}
      aria-live={style.assertive ? 'assertive' : 'polite'}
      data-surface={style.surface}
      className={[
        'flex flex-col gap-3 rounded-[12px] p-4 sm:flex-row sm:items-center sm:justify-between',
        style.container,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className={['mt-0.5 shrink-0', style.badge].join(' ')}>
          <ToneIcon tone={tone} />
        </span>
        <div className="min-w-0 text-base leading-6 text-pretty">
          <strong className="font-semibold">{verb}: </strong>
          <span>{children}</span>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
