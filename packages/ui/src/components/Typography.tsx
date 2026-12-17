import type { ReactNode } from 'react';

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export interface TypographyProps {
  children: ReactNode;
  className?: string;
  id?: string;
}

/**
 * Display headline (36–56 px responsive scale).
 */
export function Display({ children, className, id }: TypographyProps) {
  return (
    <h1
      id={id}
      className={cx(
        'text-[clamp(2.25rem,4.5vw,3.5rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-balance',
        className,
      )}
    >
      {children}
    </h1>
  );
}

export interface HeadingProps extends TypographyProps {
  as?: 'h1' | 'h2' | 'h3' | 'h4';
}

/**
 * Section heading (22/28 px scale) with anchor scroll margin.
 */
export function Heading({ as: Tag = 'h2', children, className, id }: HeadingProps) {
  return (
    <Tag
      id={id}
      className={cx(
        'scroll-mt-20 text-[1.375rem] leading-[1.75rem] font-semibold text-balance',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export interface BodyProps extends TypographyProps {
  measure?: boolean;
}

/**
 * Primary reading copy (16/24 px scale, optional 64ch letter measure).
 */
export function Body({ children, className, id, measure = false }: BodyProps) {
  return (
    <p
      id={id}
      className={cx(
        'text-base leading-6 text-pretty',
        measure && 'max-w-[64ch]',
        className,
      )}
    >
      {children}
    </p>
  );
}

/**
 * Secondary metadata and helper text (14/20 px scale).
 */
export function Secondary({ children, className, id }: TypographyProps) {
  return (
    <p id={id} className={cx('text-sm leading-5 text-pretty', className)}>
      {children}
    </p>
  );
}

/**
 * Large Georgia italic reserved exclusively for the inside letter greeting (§7).
 */
export function Greeting({ children, className, id }: TypographyProps) {
  return (
    <p
      id={id}
      className={cx(
        'font-greeting italic text-[1.75rem] leading-[2.25rem] sm:text-[2.125rem] sm:leading-[2.625rem] text-pretty',
        className,
      )}
    >
      {children}
    </p>
  );
}

export interface AmountProps {
  /** Whole or fractional INR amount (₹0 is valid). */
  amountInr: number;
  /** Optional suffix such as "incl. shipping". */
  suffix?: string;
  className?: string;
}

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrFractionFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Tabular Indian Rupee amount using Intl.NumberFormat('en-IN').
 */
export function Amount({ amountInr, suffix, className }: AmountProps) {
  const safeValue = Number.isFinite(amountInr) ? amountInr : 0;
  const formatted = Number.isInteger(safeValue)
    ? inrWholeFormatter.format(safeValue)
    : inrFractionFormatter.format(safeValue);

  return (
    <span className={cx('tabular-nums font-medium', className)}>
      {formatted}
      {suffix ? ` ${suffix}` : ''}
    </span>
  );
}

export interface DateLineProps {
  value: Date | string | number;
  includeTime?: boolean;
  prefix?: string;
  className?: string;
}

const istDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const istDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/**
 * Tabular date/time formatted in Asia/Kolkata (IST) using Intl.DateTimeFormat.
 */
export function DateLine({ value, includeTime = false, prefix, className }: DateLineProps) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return (
      <span className={cx('tabular-nums', className)}>
        {prefix ? `${prefix} ` : ''}Invalid date
      </span>
    );
  }

  const formatted = includeTime
    ? `${istDateTimeFormatter.format(date)} IST`
    : istDateFormatter.format(date);

  return (
    <time dateTime={date.toISOString()} className={cx('tabular-nums', className)}>
      {prefix ? `${prefix} ` : ''}
      {formatted}
    </time>
  );
}
