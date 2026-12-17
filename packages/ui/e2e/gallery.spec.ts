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

const U2_E2E_VIEWS = [
  { buttonName: 'U2 · New visitor', heading: 'Write a letter, draw a friend, keep the postmark' },
  { buttonName: 'U2 · Returning empty', heading: 'My letters' },
  { buttonName: 'U2 · Returning active', heading: 'My letters' },
  { buttonName: 'U2 · Loading', heading: 'My letters' },
  { buttonName: 'U2 · Retry error', heading: 'Could not load your letters' },
  { buttonName: 'U2 · Sign-in handoff', heading: 'Continue with your verified inbox' },
  { buttonName: 'U2 · Wrong inbox', heading: 'Wrong inbox signed in' },
  { buttonName: 'U2 · Quota cooldown', heading: 'Wait before requesting another link' },
  { buttonName: 'U2 · Expired session', heading: 'Your sign-in session expired' },
] as const;

test.describe('U2 Welcome and return gallery views', () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U2 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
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

      for (const view of U2_E2E_VIEWS) {
        await page.getByRole('button', { name: view.buttonName }).click();
        await expect(
          page.getByRole('heading', { level: 1, name: view.heading }),
        ).toBeVisible();

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(false);

        const smallTargets = await page.evaluate(() => {
          const controls = Array.from(
            document.querySelectorAll<HTMLElement>('button, a[href]:not(.sr-only)'),
          );
          return controls
            .map((el) => {
              const rect = el.getBoundingClientRect();
              return {
                text: (el.textContent ?? '').trim(),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              };
            })
            .filter((item) => item.width > 0 && item.height > 0 && (item.width < 48 || item.height < 48));
        });
        expect(smallTargets, `${view.buttonName} touch targets at ${vp.width}px`).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(axeResults.violations, `${view.buttonName} axe at ${vp.width}px`).toEqual([]);

        if (vp.width === 390 && view.buttonName === 'U2 · Returning empty') {
          await page.screenshot({
            path: 'test-results/u2-returning-empty-390px.png',
            fullPage: true,
          });
        }
        if (vp.width === 390 && view.buttonName === 'U2 · Returning active') {
          await page.screenshot({
            path: 'test-results/u2-returning-active-390px.png',
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test('supports keyboard traversal and reduced motion across U2 screens', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await page.getByRole('button', { name: 'U2 · New visitor' }).click();
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Write a letter, draw a friend, keep the postmark',
      }),
    ).toBeVisible();

    const firstFocusableText = await page.evaluate(() =>
      document.querySelector('a[href], button')?.textContent?.trim(),
    );
    expect(firstFocusableText).toBe('Skip to main content');

    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await skipLink.focus();
    await expect(skipLink).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Sign in with verified inbox' }).first(),
    ).toBeFocused();

    const switcherButton = page.getByRole('button', { name: 'U2 · Returning active' });
    await switcherButton.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'My letters' })).toBeVisible();
  });
});
