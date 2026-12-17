export type StampVariant = 'postmark' | 'wax-seal';

export interface StampProps {
  /** Short date printed inside the round stamp (e.g. "22 DEC"). */
  dateLabel: string;
  /** Post office / exchange caption (e.g. "SLEDGE POST"). */
  officeLabel?: string;
  variant?: StampVariant;
  /** Set true only when adjacent text already conveys the same postmark meaning. */
  decorative?: boolean;
  className?: string;
}

/**
 * Original round post-office date stamp & hand-drawn sled trail (§7).
 * Hand-lettered styling is restricted strictly to this SVG stamp.
 */
export function Stamp({
  dateLabel,
  officeLabel = 'SLEDGE POST',
  variant = 'postmark',
  decorative = false,
  className = '',
}: StampProps) {
  const isWax = variant === 'wax-seal';
  const strokeColor = isWax ? '#A72338' : '#14352F';
  const accentColor = isWax ? '#FFF9E9' : '#A72338';

  return (
    <svg
      width="104"
      height="104"
      viewBox="0 0 104 104"
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : `${officeLabel} postmark, ${dateLabel}`}
      className={['shrink-0 select-none', className].filter(Boolean).join(' ')}
    >
      {isWax ? (
        <circle cx="52" cy="52" r="46" fill="#A72338" stroke="#7E192A" strokeWidth="2" />
      ) : (
        <circle
          cx="52"
          cy="52"
          r="46"
          fill="#FFF9E9"
          stroke={strokeColor}
          strokeWidth="2"
          strokeDasharray="4 2"
        />
      )}

      <circle
        cx="52"
        cy="52"
        r="38"
        fill="none"
        stroke={isWax ? '#FFF9E9' : strokeColor}
        strokeOpacity={isWax ? 0.55 : 0.75}
        strokeWidth="1.25"
      />

      {/* Hand-lettered postmark office label (SVG-only decorative lettering) */}
      <text
        x="52"
        y="36"
        textAnchor="middle"
        fill={isWax ? '#FFF9E9' : strokeColor}
        fontSize="7"
        fontFamily="Georgia, serif"
        fontStyle="italic"
        letterSpacing="0.7"
      >
        {officeLabel}
      </text>

      {/* Tabular stamp date */}
      <text
        x="52"
        y="56"
        textAnchor="middle"
        fill={isWax ? '#FFF9E9' : strokeColor}
        fontSize="13"
        fontWeight="700"
        fontFamily="ui-rounded, system-ui, sans-serif"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {dateLabel}
      </text>

      {/* Original hand-drawn sled runner trail */}
      <path
        d="M25 71 C37 64, 52 75, 76 66 M71 62 L78 65 L73 71"
        fill="none"
        stroke={accentColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
