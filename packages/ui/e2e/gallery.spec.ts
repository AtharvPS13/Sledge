import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-320", width: 320, height: 720 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

async function selectGalleryView(page: Page, buttonName: string) {
  const toggle = page.getByRole("button", {
    name: /Switch fixture|Hide fixtures/,
  });
  const expanded = await toggle.getAttribute("aria-expanded");
  if (expanded !== "true") {
    await toggle.click();
  }
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations !== Infinity,
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

async function getSmallTouchTargets(page: Page) {
  return page.evaluate(() => {
    const controls = Array.from(
      document.querySelectorAll<HTMLElement>("button, a[href]:not(.sr-only)"),
    );
    return controls
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          text: (el.textContent ?? "").trim(),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      })
      .filter(
        (item) =>
          item.width > 0 &&
          item.height > 0 &&
          (item.width < 48 || item.height < 48),
      );
  });
}

test.describe("U1 Letter kit gallery", () => {
  for (const vp of VIEWPORTS) {
    test(`renders cleanly without overflow, console errors, or axe violations at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "Winter post office letter kit",
        }),
      ).toBeVisible();

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);

      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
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

  test("supports keyboard navigation, Escape focus restoration, 200% zoom, and reduced motion", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();

    const confirmTrigger = page.getByRole("button", { name: "Confirm action" });
    await confirmTrigger.focus();
    await expect(confirmTrigger).toBeFocused();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", {
      name: "Confirm room confirmation?",
    });
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(confirmTrigger).toBeFocused();

    await page.setViewportSize({ width: 640, height: 450 });
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const U2_E2E_VIEWS = [
  {
    buttonName: "U2 · New visitor",
    heading: "Write a letter, draw a friend, keep the postmark",
  },
  { buttonName: "U2 · Returning empty", heading: "My letters" },
  { buttonName: "U2 · Returning active", heading: "My letters" },
  { buttonName: "U2 · Loading", heading: "My letters" },
  { buttonName: "U2 · Retry error", heading: "Could not load your letters" },
  {
    buttonName: "U2 · Sign-in handoff",
    heading: "Continue with your verified inbox",
  },
  { buttonName: "U2 · Wrong inbox", heading: "Wrong inbox signed in" },
  {
    buttonName: "U2 · Quota cooldown",
    heading: "Wait before requesting another link",
  },
  {
    buttonName: "U2 · Expired session",
    heading: "Your sign-in session expired",
  },
] as const;

test.describe("U2 Welcome and return gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U2 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U2_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: view.heading }),
        ).toBeVisible();

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (vp.width === 390 && view.buttonName === "U2 · Returning empty") {
          await page.screenshot({
            path: "test-results/u2-returning-empty-390px.png",
            fullPage: true,
          });
        }
        if (vp.width === 390 && view.buttonName === "U2 · Returning active") {
          await page.screenshot({
            path: "test-results/u2-returning-active-390px.png",
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard traversal and reduced motion across U2 screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await selectGalleryView(page, "U2 · New visitor");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Write a letter, draw a friend, keep the postmark",
      }),
    ).toBeVisible();

    const firstFocusableText = await page.evaluate(() =>
      document.querySelector("a[href], button")?.textContent?.trim(),
    );
    expect(firstFocusableText).toBe("Skip to main content");

    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await skipLink.focus();
    await expect(skipLink).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Sign in with verified inbox" }).first(),
    ).toBeFocused();

    const switcherToggle = page.getByRole("button", { name: /Switch fixture/ });
    await switcherToggle.focus();
    await page.keyboard.press("Enter");
    const switcherButton = page.getByRole("button", {
      name: "U2 · Returning active",
      exact: true,
    });
    await switcherButton.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", { level: 1, name: "My letters" }),
    ).toBeVisible();
  });
});

const U3_E2E_VIEWS = [
  {
    buttonName: "U3 · Terms ₹700",
    heading: "Set up room terms",
    screenshot: "u3-terms-700",
  },
  {
    buttonName: "U3 · Unordered dates",
    heading: "Update room terms",
    screenshot: "u3-unordered-dates",
  },
  { buttonName: "U3 · Host empty roster", heading: "Studio Chai Circle" },
  {
    buttonName: "U3 · Host ready playing",
    heading: "Monsoon Book Club",
    screenshot: "u3-host-ready-playing",
  },
  { buttonName: "U3 · Host copy fallback", heading: "North Wing Winter Post" },
  {
    buttonName: "U3 · Invite ₹0 offer",
    heading: "Studio Chai Circle",
    screenshot: "u3-invite-zero-offer",
  },
  {
    buttonName: "U3 · Invite ₹700 offer",
    heading: "Monsoon Book Club",
    screenshot: "u3-invite-700-offer",
  },
  {
    buttonName: "U3 · Invite full room",
    heading: "Monsoon Book Club is full",
    screenshot: "u3-invite-full-room",
  },
  {
    buttonName: "U3 · Invite revoked",
    heading: "This invitation was revoked",
    screenshot: "u3-invite-revoked",
  },
  {
    buttonName: "U3 · Invite unavailable",
    heading: "This invitation could not be opened",
  },
  {
    buttonName: "U3 · Invite wrong inbox",
    heading: "Wrong inbox for this invite",
  },
] as const;

test.describe("U3 Host and accept gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U3 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U3_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: view.heading }),
        ).toBeVisible();

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (vp.width === 390 && "screenshot" in view && view.screenshot) {
          await page.screenshot({
            path: `test-results/${view.screenshot}-390px.png`,
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard navigation, ConfirmDialog Escape restoration, 200% zoom, and reduced motion across U3 screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await selectGalleryView(page, "U3 · Host empty roster");
    await expect(
      page.getByRole("heading", { level: 1, name: "Studio Chai Circle" }),
    ).toBeVisible();

    const freezeTrigger = page.getByRole("button", {
      name: "Freeze admissions",
    });
    await freezeTrigger.focus();
    await expect(freezeTrigger).toBeFocused();
    await page.keyboard.press("Enter");

    const freezeDialog = page.getByRole("dialog", {
      name: "Freeze room admissions?",
    });
    await expect(freezeDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(freezeDialog).toBeHidden();
    await expect(freezeTrigger).toBeFocused();

    await page.setViewportSize({ width: 640, height: 450 });
    await selectGalleryView(page, "U3 · Invite ₹0 offer");
    await expect(
      page.getByRole("heading", { level: 1, name: "Studio Chai Circle" }),
    ).toBeVisible();
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const U4_E2E_VIEWS = [
  { buttonName: "U4 · Wish default", heading: "Monsoon Book Club" },
  { buttonName: "U4 · Wish roster changed", heading: "North Wing Winter Post" },
  {
    buttonName: "U4 · Wish long aliases",
    heading: "Coastal Winter Letter Circle",
    screenshot: "u4-wish-long-aliases",
  },
  {
    buttonName: "U4 · Waiting 9 of 10",
    heading: "December Post Office Exchange",
  },
  { buttonName: "U4 · Waiting sealing", heading: "Monsoon Book Club" },
  { buttonName: "U4 · Waiting infeasible", heading: "Studio Chai Circle" },
  {
    buttonName: "U4 · Waiting forced hold",
    heading: "North Wing Winter Post",
    screenshot: "u4-waiting-forced-hold",
  },
  {
    buttonName: "U4 · Waiting retry error",
    heading: "Could not load waiting room status",
  },
] as const;

test.describe("U4 Wish and wait gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U4 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U4_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: view.heading }),
        ).toBeVisible();

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (vp.width === 390 && "screenshot" in view && view.screenshot) {
          await page.screenshot({
            path: `test-results/${view.screenshot}-390px.png`,
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard navigation, ConfirmDialog Escape restoration, 200% zoom, and reduced motion across U4 screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await selectGalleryView(page, "U4 · Waiting forced hold");
    await expect(
      page.getByRole("heading", { level: 1, name: "North Wing Winter Post" }),
    ).toBeVisible();

    const endTrigger = page.getByRole("button", {
      name: "End room incomplete",
    });
    await endTrigger.focus();
    await expect(endTrigger).toBeFocused();
    await page.keyboard.press("Enter");

    const endDialog = page.getByRole("dialog", {
      name: "End this room incomplete?",
    });
    await expect(endDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(endDialog).toBeHidden();
    await expect(endTrigger).toBeFocused();

    await page.setViewportSize({ width: 640, height: 450 });
    await selectGalleryView(page, "U4 · Wish long aliases");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Coastal Winter Letter Circle",
      }),
    ).toBeVisible();
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const U5_E2E_VIEWS = [
  {
    buttonName: "U5 · Letter sealed",
    heading: "Monsoon Book Club",
    screenshot: "u5-sealed",
  },
  {
    buttonName: "U5 · Open v1 (server-only)",
    heading: "Studio Chai Circle",
    screenshot: "u5-open-server-only",
  },
  {
    buttonName: "U5 · Open v1 (included)",
    heading: "Monsoon Book Club",
    screenshot: "u5-open-included",
  },
  { buttonName: "U5 · Open v2 (needs ack)", heading: "Monsoon Book Club" },
  {
    buttonName: "U5 · Stale v1",
    heading: "Monsoon Book Club",
    screenshot: "u5-stale",
  },
  {
    buttonName: "U5 · Pending",
    heading: "Monsoon Book Club",
    screenshot: "u5-pending",
  },
  { buttonName: "U5 · Paused offline", heading: "Monsoon Book Club" },
  {
    buttonName: "U5 · Mismatch",
    heading: "Monsoon Book Club",
    screenshot: "u5-mismatch",
  },
  { buttonName: "U5 · Receipt checking", heading: "Monsoon Book Club" },
  { buttonName: "U5 · Receipt included", heading: "Monsoon Book Club" },
  { buttonName: "U5 · Receipt historical", heading: "Monsoon Book Club" },
  { buttonName: "U5 · Receipt unavailable", heading: "Monsoon Book Club" },
  { buttonName: "U5 · Receipt mismatch", heading: "Monsoon Book Club" },
  { buttonName: "U5 · Receipt server-only", heading: "Studio Chai Circle" },
] as const;

test.describe("U5 Open the letter and receipt gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U5 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      test.setTimeout(60_000);
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U5_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: view.heading }),
        ).toBeVisible();

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (vp.width === 390 && "screenshot" in view && view.screenshot) {
          await page.screenshot({
            path: `test-results/${view.screenshot}-390px.png`,
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard Open -> focus heading -> Hide -> restore focus, ConfirmDialog Escape, 200% zoom, and reduced motion across U5 screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await selectGalleryView(page, "U5 · Letter sealed");
    const openBtn = page.getByRole("button", {
      name: "Open privately",
      exact: true,
    });
    await openBtn.focus();
    await expect(openBtn).toBeFocused();

    await page.keyboard.press("Enter");
    const revealedHeading = page.getByRole("heading", {
      level: 2,
      name: "You are giving to Frosty Cardamom",
    });
    await expect(revealedHeading).toBeVisible();
    await expect(revealedHeading).toBeFocused();

    const hideBtn = page.getByRole("button", { name: "Hide", exact: true });
    await hideBtn.focus();
    await expect(hideBtn).toBeFocused();
    await page.keyboard.press("Space");

    await expect(
      page.getByRole("button", { name: "Open privately", exact: true }),
    ).toBeFocused();
    await expect(page.getByText("Frosty Cardamom")).toHaveCount(0);

    // ReceiptDetails ConfirmDialog Escape focus restoration
    await selectGalleryView(page, "U5 · Receipt included");
    const exportBtn = page.getByRole("button", {
      name: "Export local receipt",
      exact: true,
    });
    await exportBtn.focus();
    await page.keyboard.press("Enter");
    const exportDialog = page.getByRole("dialog", {
      name: "Export local receipt?",
    });
    await expect(exportDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(exportDialog).toBeHidden();
    await expect(exportBtn).toBeFocused();

    // 200% zoom check (640px CSS viewport)
    await page.setViewportSize({ width: 640, height: 450 });
    await selectGalleryView(page, "U5 · Open v2 (needs ack)");
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "You are giving to Amber Thistle",
      }),
    ).toBeVisible();
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const U6_E2E_VIEWS = [
  { buttonName: "U6 · Purchase unreserved", heading: "Monsoon Book Club" },
  {
    buttonName: "U6 · Purchase pending lock",
    heading: "Monsoon Book Club",
    screenshot: "u6-purchase-pending",
  },
  {
    buttonName: "U6 · Purchase reserved protected",
    heading: "Monsoon Book Club",
    screenshot: "u6-purchase-protected",
  },
  { buttonName: "U6 · Purchase handmade sent", heading: "Studio Chai Circle" },
  { buttonName: "U6 · Purchase blocked check", heading: "Monsoon Book Club" },
  { buttonName: "U6 · Purchase received", heading: "Monsoon Book Club" },
  { buttonName: "U6 · Exit prompt", heading: "Monsoon Book Club" },
  { buttonName: "U6 · Exit blocked sent", heading: "Monsoon Book Club" },
  {
    buttonName: "U6 · Exit withdrawn",
    heading: "Monsoon Book Club",
    screenshot: "u6-exit-withdrawn",
  },
  {
    buttonName: "U6 · Revision unchanged",
    heading: "Monsoon Book Club",
    screenshot: "u6-revision-unchanged",
  },
  {
    buttonName: "U6 · Revision sealed",
    heading: "Monsoon Book Club",
    screenshot: "u6-revision-affected-giver",
  },
  {
    buttonName: "U6 · Protection hold",
    heading: "Monsoon Book Club",
    screenshot: "u6-protection-hold",
  },
] as const;

test.describe("U6 Purchase and exit gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U6 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U6_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: view.heading }),
        ).toBeVisible();

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (vp.width === 390 && "screenshot" in view && view.screenshot) {
          await page.screenshot({
            path: `test-results/${view.screenshot}-390px.png`,
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard ConfirmDialog Escape restoration, 200% zoom, and reduced motion across U6 screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await selectGalleryView(page, "U6 · Purchase reserved protected");
    const boughtBtn = page.getByRole("button", {
      name: "Confirm gift bought",
      exact: true,
    });
    await boughtBtn.focus();
    await expect(boughtBtn).toBeFocused();
    await page.keyboard.press("Enter");

    const boughtDialog = page.getByRole("dialog", {
      name: "Lock gift as bought?",
    });
    await expect(boughtDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(boughtDialog).toBeHidden();
    await expect(boughtBtn).toBeFocused();

    await selectGalleryView(page, "U6 · Exit prompt");
    const exitBtn = page.getByRole("button", {
      name: "Leave exchange round",
      exact: true,
    });
    await exitBtn.focus();
    await page.keyboard.press("Enter");

    const exitDialog = page.getByRole("dialog", {
      name: "Leave this exchange round?",
    });
    await expect(exitDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(exitDialog).toBeHidden();
    await expect(exitBtn).toBeFocused();

    // 200% zoom check (640px CSS viewport)
    await page.setViewportSize({ width: 640, height: 450 });
    await selectGalleryView(page, "U6 · Purchase handmade sent");
    await expect(
      page.getByRole("heading", { level: 1, name: "Studio Chai Circle" }),
    ).toBeVisible();
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const U8_E2E_VIEWS = [
  {
    buttonName: "U8 · Safety account",
    heading: "Safety, privacy & account",
    screenshot: "u8-safety-account",
  },
  { buttonName: "U8 · Deletion blocked", heading: "Safety, privacy & account" },
  {
    buttonName: "U8 · Deletion retry",
    heading: "Safety, privacy & account",
    screenshot: "u8-deletion-retry",
  },
  {
    buttonName: "U8 · Deletion signed out",
    heading: "Account deleted",
    screenshot: "u8-deletion-signed-out",
  },
  {
    buttonName: "U8 · Report open",
    heading: "Safety, privacy & account",
    screenshot: "u8-report-open",
  },
  {
    buttonName: "U8 · Report retry",
    heading: "Safety, privacy & account",
    screenshot: "u8-report-retry",
  },
  {
    buttonName: "U8 · Report submitted",
    heading: "Safety, privacy & account",
    screenshot: "u8-report-submitted",
  },
  { buttonName: "U8 · Help & privacy", heading: "Safety, privacy & account" },
] as const;

test.describe("U8 Safety surfaces gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U8 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U8_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: view.heading }),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: /Switch fixture/ }),
        ).toHaveAttribute("aria-expanded", "false");

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (vp.width === 390 && "screenshot" in view && view.screenshot) {
          await page.screenshot({
            path: `test-results/${view.screenshot}-390px.png`,
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard cancel & confirm with focus restoration for ReportSheet and deletion ConfirmDialog, 200% zoom, and reduced motion", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await selectGalleryView(page, "U8 · Safety account");

    // ReportSheet keyboard Escape cancel -> focus restoration -> keyboard confirm
    const reportTrigger = page.getByRole("button", {
      name: "Report an issue",
      exact: true,
    });
    await reportTrigger.focus();
    await expect(reportTrigger).toBeFocused();
    await page.keyboard.press("Enter");

    const reportDialog = page.getByRole("dialog", {
      name: "Send a safety report",
    });
    await expect(reportDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(reportDialog).toBeHidden();
    await expect(reportTrigger).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(reportDialog).toBeVisible();
    await reportDialog.getByRole("radio", { name: /Unwanted invite/i }).click();
    await reportDialog
      .getByLabel(/Plain-text summary/i)
      .fill("Received an unexpected invite link.");
    const sendReportBtn = reportDialog.getByRole("button", {
      name: "Send report",
      exact: true,
    });
    await sendReportBtn.focus();
    await page.keyboard.press("Enter");

    const submittedDialog = page.getByRole("dialog", {
      name: "Safety report received",
    });
    await expect(submittedDialog).toBeVisible();
    await expect(
      submittedDialog.getByText("SLG-••••-7K2P").first(),
    ).toBeVisible();
    const doneBtn = submittedDialog.getByRole("button", {
      name: "Done",
      exact: true,
    });
    await doneBtn.focus();
    await page.keyboard.press("Enter");
    await expect(submittedDialog).toBeHidden();
    await expect(reportTrigger).toBeFocused();

    // Account deletion ConfirmDialog keyboard Escape cancel -> focus restoration -> keyboard confirm
    const deleteTrigger = page.getByRole("button", {
      name: "Delete account",
      exact: true,
    });
    await deleteTrigger.focus();
    await expect(deleteTrigger).toBeFocused();
    await page.keyboard.press("Enter");

    const deleteDialog = page.getByRole("dialog", {
      name: "Delete your Sledge account?",
    });
    await expect(deleteDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(deleteDialog).toBeHidden();
    await expect(deleteTrigger).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(deleteDialog).toBeVisible();
    const confirmDeleteBtn = deleteDialog.getByRole("button", {
      name: "Confirm delete account",
      exact: true,
    });
    await confirmDeleteBtn.focus();
    await page.keyboard.press("Enter");

    await expect(
      page.getByRole("heading", { level: 1, name: "Account deleted" }),
    ).toBeVisible();
    await expect(page.getByText(/Signed out:/)).toBeVisible();
    await expect(page.getByText("Cedar Sparrow")).toHaveCount(0);
    await expect(page.getByText("sparrow@postbox.example")).toHaveCount(0);

    // 200% zoom check (640px CSS viewport)
    await page.setViewportSize({ width: 640, height: 450 });
    await selectGalleryView(page, "U8 · Report open");
    await expect(
      page.getByRole("heading", { level: 2, name: "Send a safety report" }),
    ).toBeVisible();
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const U7_E2E_VIEWS = [
  {
    buttonName: "U7 · Themes browse all",
    heading: "Festival gift themes",
    screenshot: "u7-themes-all",
  },
  {
    buttonName: "U7 · Themes handmade",
    heading: "Festival gift themes",
    screenshot: "u7-themes-handmade",
  },
  {
    buttonName: "U7 · Themes empty",
    heading: "Festival gift themes",
    screenshot: "u7-themes-empty",
  },
  {
    buttonName: "U7 · Themes error",
    heading: "Could not load festival theme previews",
  },
] as const;

test.describe("U7 Festival themes gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U7 views with zero overflow, >=48px touch targets, 0 axe violations, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U7_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: view.heading }),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: /Switch fixture/ }),
        ).toHaveAttribute("aria-expanded", "false");

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (vp.width === 390 && "screenshot" in view && view.screenshot) {
          await page.screenshot({
            path: `test-results/${view.screenshot}-390px.png`,
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard filter Books -> Indie -> Handmade -> empty -> Reset filters with focus on All, non-joinable cues, 200% zoom, and reduced motion", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await selectGalleryView(page, "U7 · Themes browse all");

    const cards = page.locator('article[data-preview-only="true"]');
    await expect(cards).toHaveCount(3);
    for (let index = 0; index < 3; index += 1) {
      const card = cards.nth(index);
      await expect(card).toHaveAttribute("data-joinable", "false");
      await expect(card.getByText("Preview only · Not joinable")).toBeVisible();
      await expect(card.getByText("Example terms")).toBeVisible();
      await expect(
        card.getByRole("button", { name: /Use style in a private room/ }),
      ).toBeVisible();
      const text = await card.textContent();
      expect(text).not.toMatch(/\b(Join|Enroll|Claim seat)\b/i);
    }

    const allButton = page.getByRole("button", { name: "All", exact: true });
    const booksButton = page.getByRole("button", {
      name: "Books",
      exact: true,
    });
    const indieButton = page.getByRole("button", {
      name: "Indie",
      exact: true,
    });
    const handmadeButton = page.getByRole("button", {
      name: "Handmade",
      exact: true,
    });

    await booksButton.focus();
    await expect(booksButton).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(booksButton).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(1);
    await expect(
      page.getByRole("heading", {
        level: 3,
        name: "Winter Paperbacks & Zines",
      }),
    ).toBeVisible();

    await indieButton.focus();
    await expect(indieButton).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(indieButton).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(1);
    await expect(
      page.getByRole("heading", {
        level: 3,
        name: "Indie Makers & Small Press",
      }),
    ).toBeVisible();

    await handmadeButton.focus();
    await expect(handmadeButton).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(handmadeButton).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(1);
    await expect(
      page.getByRole("heading", {
        level: 3,
        name: "Handmade Post & Tea Craft",
      }),
    ).toBeVisible();

    const searchInput = page.getByLabel("Filter by keyword");
    await searchInput.focus();
    await searchInput.fill("ceramics");
    await expect(cards).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "No sample themes match these filters",
      }),
    ).toBeVisible();

    const resetButton = page.getByRole("button", {
      name: "Reset filters",
      exact: true,
    });
    await resetButton.focus();
    await expect(resetButton).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(allButton).toBeFocused();
    await expect(allButton).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(3);
    await expect(
      page.getByText("Showing 3 of 3 theme previews."),
    ).toBeVisible();

    // 200% zoom check (640px CSS viewport)
    await page.setViewportSize({ width: 640, height: 450 });
    await expect(
      page.getByRole("heading", { level: 1, name: "Festival gift themes" }),
    ).toBeVisible();
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const U9_E2E_VIEWS = [
  {
    buttonName: "U9 · Missing board",
    heading: "Prompt board unavailable",
    screenshot: "u9-missing-board",
  },
  { buttonName: "U9 · Empty board", heading: "No preset answers yet" },
  { buttonName: "U9 · Loading", heading: "Loading preset prompt board" },
  {
    buttonName: "U9 · Active board",
    heading: "Preset prompt board",
    screenshot: "u9-active",
  },
  {
    buttonName: "U9 · Cooldown",
    heading: "Wait 60 seconds before posting again",
  },
  {
    buttonName: "U9 · 3-post limit",
    heading: "3-post room limit reached",
  },
  {
    buttonName: "U9 · Stale revision",
    heading: "Room revision is out of date",
  },
  { buttonName: "U9 · Blocked", heading: "Personal block active" },
  { buttonName: "U9 · Paused", heading: "Board paused for safety hold" },
  {
    buttonName: "U9 · No reviewer",
    heading: "Board paused: independent reviewers unavailable",
  },
  {
    buttonName: "U9 · Post-draw",
    heading: "Draw started — prompt board removed",
  },
  { buttonName: "U9 · Forbidden role", heading: "Board paused for case review" },
  {
    buttonName: "U9 · Missing reason",
    heading: "Board paused for independent review",
    screenshot: "u9-missing-reason",
  },
  {
    buttonName: "U9 · Refresh conflict",
    heading: "Room revision changed during review",
  },
] as const;

test.describe("U9 Local postcard prompt room gallery views", () => {
  for (const vp of VIEWPORTS) {
    test(`renders all U9 views with zero overflow, >=48px touch targets, 0 axe violations, 0 forbidden controls, and 0 console errors at ${vp.width}px`, async ({
      page,
    }) => {
      test.setTimeout(60_000);
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      for (const view of U9_E2E_VIEWS) {
        await selectGalleryView(page, view.buttonName);
        await expect(
          page.getByRole("heading", { level: 1, name: "Winter Postcard Pilot" }),
        ).toBeVisible();
        await expect(
          page.getByRole("heading", { level: 2, name: view.heading }),
        ).toBeVisible();

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view.buttonName} overflow at ${vp.width}px`).toBe(
          false,
        );

        const forbiddenCount = await page
          .locator(
            'main textarea, main input[type="text"], main input[type="file"], main a[href]',
          )
          .count();
        expect(
          forbiddenCount,
          `${view.buttonName} forbidden elements at ${vp.width}px`,
        ).toBe(0);

        const smallTargets = await getSmallTouchTargets(page);
        expect(
          smallTargets,
          `${view.buttonName} touch targets at ${vp.width}px`,
        ).toEqual([]);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axeResults.violations,
          `${view.buttonName} axe at ${vp.width}px`,
        ).toEqual([]);

        if (
          (vp.width === 390 || vp.width === 1440) &&
          "screenshot" in view &&
          view.screenshot
        ) {
          await page.screenshot({
            path: `/tmp/sledge-u9-screenshots/${view.screenshot}-${vp.width}px.png`,
            fullPage: true,
          });
        }
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("supports keyboard consent toggle, Books/Cocoa choice, hide, hidden-entry report dialog with focus restoration, and reduced motion", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    // Missing board vs Empty board via keyboard opt-in toggle
    await selectGalleryView(page, "U9 · Missing board");
    await expect(
      page.getByRole("heading", { level: 2, name: "Prompt board unavailable" }),
    ).toBeVisible();
    const consentBox = page.getByRole("checkbox", {
      name: /Opt in to preset room prompts/i,
    });
    await consentBox.focus();
    await expect(consentBox).toBeFocused();
    await page.keyboard.press("Space");
    await expect(consentBox).toBeChecked();
    await expect(
      page.getByRole("heading", { level: 2, name: "No preset answers yet" }),
    ).toBeVisible();

    // Books/Cocoa selection + post
    const booksRadio = page.getByRole("radio", { name: "Books" });
    await booksRadio.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: "Cocoa" })).toBeChecked();
    await page.getByRole("button", { name: "Post preset answer" }).click();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Wait 60 seconds before posting again",
      }),
    ).toBeVisible();

    // Active board: hide entry + open/Escape/submit report on hidden entry with focus restoration
    await selectGalleryView(page, "U9 · Active board");
    const hideBtn = page.getByRole("button", { name: "Hide answer from CedarOwl" });
    await hideBtn.focus();
    await page.keyboard.press("Enter");
    const hiddenCedarEntry = page.getByTestId(
      "prompt-entry-11111111-1111-4111-8111-111111111101",
    );
    await expect(hiddenCedarEntry).toContainText("Hidden response");
    await expect(hiddenCedarEntry).not.toContainText("Books");

    const hiddenReportBtn = page.getByRole("button", {
      name: "Report hidden answer 11111111-1111-4111-8111-111111111103",
    });
    await hiddenReportBtn.focus();
    await expect(hiddenReportBtn).toBeFocused();
    await page.keyboard.press("Enter");

    const reportDialog = page.getByRole("dialog", {
      name: "Report preset prompt answer",
    });
    await expect(reportDialog).toBeVisible();
    await expect(
      reportDialog.getByText(/A report alone does not suspend anyone/i),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(reportDialog).toBeHidden();
    await expect(hiddenReportBtn).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(reportDialog).toBeVisible();
    await reportDialog.getByRole("radio", { name: "Privacy" }).click();
    await reportDialog
      .getByRole("button", { name: "Send private report" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Private report received" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(hiddenReportBtn).toBeFocused();

    // 200% zoom check on safety/case states
    await page.setViewportSize({ width: 640, height: 450 });
    await selectGalleryView(page, "U9 · Missing reason");
    await expect(page.getByText(/Reason required:/)).toBeVisible();
    const zoomedOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(zoomedOverflow).toBe(false);
  });
});

const STICKY_VIEWS = [
  "U5 · Open v1 (included)",
  "U6 · Purchase reserved protected",
  "U6 · Purchase unreserved",
];

test.describe("U10 Responsive pass", () => {
  for (const vp of VIEWPORTS) {
    test(`focused controls stay above the sticky action at ${vp.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");
      for (const view of STICKY_VIEWS) {
        await selectGalleryView(page, view);
        const bar = page.locator('[aria-label="Quick actions"]');
        if ((await bar.count()) === 0) continue;
        for (let i = 0; i < 40; i++) {
          await page.keyboard.press("Tab");
          const result = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            const bar = document.querySelector('[aria-label="Quick actions"]');
            if (!el || el === document.body || !bar || bar.contains(el))
              return null;
            // The gallery's own fixture switcher lives in a footer outside the product screen.
            if (el.closest("footer")) return null;
            const r = el.getBoundingClientRect();
            const b = bar.getBoundingClientRect();
            const barVisible =
              getComputedStyle(bar).position === "sticky" &&
              b.top < innerHeight;
            const desc = `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}"`;
            return {
              bottom: r.bottom,
              top: r.top,
              barTop: b.top,
              barVisible,
              desc,
            };
          });
          if (result && result.barVisible) {
            expect(
              result.bottom,
              `${view} @${vp.width}: ${result.desc} is hidden behind the sticky bar`,
            ).toBeLessThanOrEqual(result.barTop + 1);
            expect(
              result.top,
              `${view} @${vp.width}: ${result.desc} above viewport`,
            ).toBeGreaterThanOrEqual(0);
          }
        }
      }
    });

    test(`long wish and ₹1,00,000 budget do not overflow or clip at ${vp.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      const checkLayout = async (name: string) => {
        const noOverflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        );
        expect(noOverflow, `${name} overflow @${vp.width}`).toBe(true);

        const clipped = await page.evaluate(() =>
          [...document.querySelectorAll('button, a, [role="button"]')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.width > 1 &&
                r.height > 1 &&
                (r.left < 0 || r.right > innerWidth + 1)
              );
            })
            .map((el) => el.textContent?.trim()),
        );
        expect(clipped, `${name} clipped actions @${vp.width}`).toEqual([]);

        await page.screenshot({
          path: `test-results/u10-${name.replace(/\W+/g, "-")}-${vp.width}px.png`,
          fullPage: true,
        });
      };

      await selectGalleryView(page, "U3 · Terms ₹700");
      await page
        .getByRole("spinbutton", { name: "Gift budget (INR)" })
        .fill("100000");
      await page
        .getByRole("textbox", { name: /Room title/ })
        .fill("T".repeat(60));
      await checkLayout("U3 terms");

      await selectGalleryView(page, "U4 · Wish default");
      const longText =
        "Wordlesslongwish".repeat(12) + " long wish text ".repeat(10);
      for (const box of await page
        .locator(
          'main textarea, main input:not([type="checkbox"]):not([type="radio"]):not([type="number"])',
        )
        .all()) {
        await box.fill(longText);
      }
      await checkLayout("U4 wish");
    });
  }
});

const SECRETS = [
  "Velvet Robin",
  "Frosty Cardamom",
  "Amber Thistle",
  "Hand-stitched tea cozy",
  "Cardamom loose-leaf blend",
  "Ceramic mugs",
  "Hardcover short story collection",
  "Filter coffee beans",
  "Scented candles",
];

async function liveRegionText(page: Page) {
  const texts = await page
    .locator('[aria-live], [role="status"], [role="alert"]')
    .allInnerTexts();
  return texts.join(" | ");
}

test.describe("U11 Accessible release", () => {
  test.use({ deviceScaleFactor: 2, reducedMotion: "reduce" });
  test("live regions never announce a recipient alias or wish text", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page.getByRole("button", { name: /Switch fixture/ }).click();
    const views = await page.getByRole("navigation", { name: "Gallery views" })
      .getByRole("button").allInnerTexts();
    for (const view of views.filter(label => /^U[56] /.test(label))) {
      await selectGalleryView(page, view);
      const text = await liveRegionText(page);
      expect(SECRETS.some(secret => text.includes(secret)), view).toBe(false);
    }

    // Opening the letter deliberately moves focus to its heading, without broadcasting it.
    await selectGalleryView(page, "U5 · Letter sealed");
    const open = page.getByRole("button", { name: "Open privately", exact: true });
    await open.press("Enter");
    const heading = page.getByRole("heading", { level: 2, name: /You are giving to/ });
    await expect(heading).toBeFocused();
    const opened = await liveRegionText(page);
    expect(SECRETS.some(secret => opened.includes(secret))).toBe(false);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Hide", exact: true })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(open).toBeFocused();
    await expect(heading).toHaveCount(0);
    const hidden = await liveRegionText(page);
    expect(SECRETS.some(secret => hidden.includes(secret))).toBe(false);
  });

  test("every gallery view is clean at 200% zoom with reduced motion", async ({ page }) => {
    test.setTimeout(240_000);
    // 1280 × 900 at 200% zoom, emulated with half the CSS viewport and double pixel density.
    await page.setViewportSize({ width: 640, height: 450 });
    const errors: string[] = [];
    page.on("pageerror", () => errors.push("page error"));
    page.on("console", msg => { if (msg.type() === "error") errors.push("console error"); });
    await page.goto("/");
    const toggle = page.getByRole("button", { name: /Switch fixture|Hide fixtures/ });
    await page.keyboard.press("Shift+Tab");
    await expect(toggle).toBeFocused();
    await page.keyboard.press("Enter");
    const labels = await page
      .getByRole("navigation", { name: "Gallery views" })
      .getByRole("button")
      .allInnerTexts();
    expect(labels.length).toBeGreaterThan(50);

    const problems: string[] = [];
    for (const [index, label] of labels.entries()) {
      if (index) await page.keyboard.press("Enter");
      for (let i = 0; i <= index; i++) await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: label, exact: true })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(toggle, label).toBeFocused({ timeout: 1000 });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");

      // Walk the controls on the selected screen, wrapping from the last gallery button.
      await page.keyboard.press("Tab");
      if (await page.locator("body").evaluate(el => document.activeElement === el))
        await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main")).toBeFocused();
      for (let step = 0; step < 80; step++) {
        await page.keyboard.press("Tab");
        if (await toggle.evaluate(el => el === document.activeElement)) break;
        const visible = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return false;
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        });
        if (!visible) problems.push(label + ": hidden keyboard target " + step);
      }
      await expect(toggle, label).toBeFocused();

      if (label === "U2 · Retry error" || label === "U4 · Waiting retry error") {
        const retry = label.startsWith("U2") ? "Retry loading letters" : "Retry status check";
        await expect(page.getByRole("button", { name: retry })).toBeEnabled();
        await page.getByRole("main").screenshot({ path: "test-results/u11/" + label.slice(0, 2) + ".png" });
      }

      const live = await liveRegionText(page);
      if (SECRETS.some(secret => live.includes(secret))) problems.push(label + ": private live text");
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      if (overflow) problems.push(`${label}: horizontal overflow at 200% zoom`);

      const looping = await page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              (a) => a.effect?.getComputedTiming().iterations === Infinity,
            ).length,
      );
      if (looping > 0)
        problems.push(
          `${label}: ${looping} looping animation(s) under reduced motion`,
        );

      const axe = await new AxeBuilder({ page }).analyze();
      for (const v of axe.violations)
        problems.push(`${label}: axe ${v.id} (${v.nodes.length})`);
      // AxeBuilder's scan can shift focus (e.g. skip-link checks); restore toggle focus for the next view.
      await toggle.focus();
    }
    expect(errors).toEqual([]);
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("every gallery view has one h1 and no skipped heading levels", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page
      .getByRole("button", { name: /Switch fixture|Hide fixtures/ })
      .click();
    const labels = await page
      .getByRole("navigation", { name: "Gallery views" })
      .getByRole("button")
      .allInnerTexts();

    const problems: string[] = [];
    for (const label of labels) {
      await selectGalleryView(page, label.trim());
      const levels = await page.evaluate(() =>
        [
          ...document.querySelectorAll("main h1, main h2, main h3, main h4, main h5, main h6"),
        ].map((h) => Number(h.tagName[1])),
      );
      if (levels.filter((l) => l === 1).length !== 1) {
        problems.push(
          `${label}: expected exactly one h1, found ${levels.filter((l) => l === 1).length}`,
        );
      }
      for (let i = 1; i < levels.length; i++) {
        if (levels[i] - levels[i - 1] > 1) {
          problems.push(
            `${label}: heading jumps from h${levels[i - 1]} to h${levels[i]}`,
          );
          break;
        }
      }
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });
});
