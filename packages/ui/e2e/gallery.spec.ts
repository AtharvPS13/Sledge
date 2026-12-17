import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 720 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

test.describe('U1 Letter kit gallery', () => {
  for (const vp of VIEWPORTS) {
    test(`renders cleanly without overflow, console errors, or axe violations at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
      ).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);

      const axeResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(axeResults.violations).toEqual([]);

      if (vp.width === 390 || vp.width === 1440) {
        await page.screenshot({
          path: `test-results/gallery-${vp.width}px.png`,
          fullPage: true,
        });
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test('supports keyboard navigation, Escape focus restoration, 200% zoom, and reduced motion', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    // Tab reaches skip link first
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skipLink).toBeFocused();

    // Activate Confirm action via keyboard and verify focus returns on Escape
    const confirmTrigger = page.getByRole('button', { name: 'Confirm action' });
    await confirmTrigger.focus();
    await expect(confirmTrigger).toBeFocused();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: 'Confirm room confirmation?' });
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(confirmTrigger).toBeFocused();

    // 200% zoom check (simulate 640px CSS viewport at 200% text/layout scale)
    await page.setViewportSize({ width: 640, height: 450 });
    const zoomedOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});
