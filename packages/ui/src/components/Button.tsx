import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'wax' | 'brass' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Marks action in progress: sets aria-busy and disables interaction (no optimistic state). */
  busy?: boolean;
  /** Text displayed while busy (e.g. "Saving…"). Defaults to children. */
  busyLabel?: string;
  icon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-pine text-paper border-2 border-pine hover:bg-[#0E2622] hover:border-[#0E2622] active:translate-y-px',
  secondary:
    'bg-paper text-pine border-2 border-pine hover:bg-mist active:translate-y-px',
  wax:
    'bg-wax text-paper border-2 border-wax hover:bg-[#891B2C] hover:border-[#891B2C] active:translate-y-px',
  brass:
    'bg-pine text-brass border-2 border-brass hover:bg-[#0E2622] active:translate-y-px',
  ghost:
    'bg-transparent text-pine border-2 border-transparent hover:bg-mist hover:border-pine/25 active:translate-y-px',
};

/**
 * Accessible action button meeting the 48 px minimum touch target (§7).
 */
export function Button({
  variant = 'primary',
  busy = false,
  busyLabel,
  icon,
  type = 'button',
  disabled = false,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || busy;
  const surface = variant === 'primary' || variant === 'brass' ? 'pine' : undefined;

  return (
    <button
      {...rest}
      type={type}
      disabled={isDisabled}
      aria-busy={busy || undefined}
      data-surface={surface}
      className={[
        'inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-[12px] px-5 py-3 text-base leading-6 font-medium touch-manipulation cursor-pointer select-none',
        'transition-[background-color,border-color,color,transform,opacity] duration-150',
        'disabled:cursor-not-allowed disabled:opacity-55 disabled:translate-y-0',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {busy ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          width="18"
          height="18"
          className="shrink-0 motion-safe:animate-spin"
          fill="none"
        >
          <circle cx="10" cy="10" r="7" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.5" />
          <path
            d="M17 10a7 7 0 0 0-7-7"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        icon && (
          <span aria-hidden="true" className="shrink-0 inline-flex items-center">
            {icon}
          </span>
        )
      )}
      <span>{busy && busyLabel ? busyLabel : children}</span>
    </button>
  );
}
