/**
 * Sledge winter post office design tokens (§7).
 * Palette values and contrast helpers are exported for runtime checks and tests.
 */

export const PALETTE = {
  pine: '#14352F',
  paper: '#FFF9E9',
  wax: '#A72338',
  brass: '#F7CB66',
  mist: '#DCECE9',
} as const;

export type PaletteColor = keyof typeof PALETTE;

export const SPACING = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
  12: 48,
} as const;

export const LAYOUT = {
  desktopMaxPx: 1040,
  readingWidthCh: 64,
  mobileMinPx: 320,
  mobileGutterPx: 16,
  foldRadiusPx: 12,
  touchTargetPx: 48,
} as const;

export const MOTION = {
  flapMs: 220,
  slideMs: 160,
} as const;

export const WCAG_AA_TEXT_MIN = 4.5;
export const WCAG_AA_LARGE_MIN = 3.0;

/**
 * Combinations explicitly prohibited by §7 (e.g. Brass text on Paper fails AA).
 */
export const BANNED_TEXT_COMBINATIONS = [
  {
    foreground: PALETTE.brass,
    background: PALETTE.paper,
    reason: 'Brass on Paper (~1.46:1) fails WCAG AA; use Brass only on Pine.',
  },
] as const;

function parseHexRgb(hex: string): [number, number, number] {
  const normalized = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Expected 6-digit hex color, received "${hex}"`);
  }
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ];
}

function linearizeChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

/**
 * Computes WCAG 2.x relative luminance in [0, 1] from a 6-digit hex color.
 */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map(linearizeChannel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes WCAG 2.x contrast ratio between two 6-digit hex colors (in [1, 21]).
 */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns true when the pair meets WCAG 2.2 AA normal-text contrast (>= 4.5:1)
 * and is not explicitly banned by §7.
 */
export function isAaTextAccessible(foregroundHex: string, backgroundHex: string): boolean {
  const fg = foregroundHex.toUpperCase();
  const bg = backgroundHex.toUpperCase();
  const isBanned = BANNED_TEXT_COMBINATIONS.some(
    (entry) => entry.foreground.toUpperCase() === fg && entry.background.toUpperCase() === bg,
  );
  if (isBanned) {
    return false;
  }
  return contrastRatio(fg, bg) >= WCAG_AA_TEXT_MIN;
}
