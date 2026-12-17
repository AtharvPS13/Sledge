import { describe, expect, it } from 'vitest';
import {
  BANNED_TEXT_COMBINATIONS,
  PALETTE,
  WCAG_AA_TEXT_MIN,
  contrastRatio,
  isAaTextAccessible,
} from './tokens';

describe('Sledge §7 palette tokens and contrast', () => {
  it('exposes the exact §7 winter post office palette', () => {
    expect(PALETTE).toEqual({
      pine: '#14352F',
      paper: '#FFF9E9',
      wax: '#A72338',
      brass: '#F7CB66',
      mist: '#DCECE9',
    });
  });

  it('confirms Pine/Paper (~12.64:1), Wax/Paper (~6.79:1), and Brass/Pine (~8.66:1) pass WCAG AA', () => {
    const pineOnPaper = contrastRatio(PALETTE.pine, PALETTE.paper);
    const waxOnPaper = contrastRatio(PALETTE.wax, PALETTE.paper);
    const brassOnPine = contrastRatio(PALETTE.brass, PALETTE.pine);

    expect(pineOnPaper).toBeCloseTo(12.64, 1);
    expect(waxOnPaper).toBeCloseTo(6.79, 1);
    expect(brassOnPine).toBeCloseTo(8.66, 1);

    expect(pineOnPaper).toBeGreaterThanOrEqual(WCAG_AA_TEXT_MIN);
    expect(waxOnPaper).toBeGreaterThanOrEqual(WCAG_AA_TEXT_MIN);
    expect(brassOnPine).toBeGreaterThanOrEqual(WCAG_AA_TEXT_MIN);

    expect(isAaTextAccessible(PALETTE.pine, PALETTE.paper)).toBe(true);
    expect(isAaTextAccessible(PALETTE.wax, PALETTE.paper)).toBe(true);
    expect(isAaTextAccessible(PALETTE.brass, PALETTE.pine)).toBe(true);
  });

  it('confirms Brass/Paper (~1.46:1) fails WCAG AA and is banned for text', () => {
    const brassOnPaper = contrastRatio(PALETTE.brass, PALETTE.paper);

    expect(brassOnPaper).toBeCloseTo(1.46, 1);
    expect(brassOnPaper).toBeLessThan(WCAG_AA_TEXT_MIN);
    expect(isAaTextAccessible(PALETTE.brass, PALETTE.paper)).toBe(false);
    expect(BANNED_TEXT_COMBINATIONS).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          foreground: PALETTE.brass,
          background: PALETTE.paper,
        }),
      ]),
    );
  });
});
