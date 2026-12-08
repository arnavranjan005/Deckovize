import { expect, test } from '@playwright/test';

test.describe('Deckoviz Phase 6 User Stories (Seeded Content, Polish & Performance)', () => {
  test('US-17..US-21: Seeded 5-card board, zero-shift toast overlay, Demo Cadence, spatial non-overlap & frame cadence', async ({
    page,
  }) => {
    test.setTimeout(45_000);
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/?dev=1');

    // US-21: Verify healthy animation frame cadence on Voice screen while orb & backdrop animate
    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();
    await expect(page.getByTestId('living-orb-button')).toBeVisible();
    // Measure steady-state cadence, not the first frames while CanvasKit's
    // WASM and the orb shader are still initialising.
    await expect(page.getByTestId('globular-orb-skia-canvas')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(800);
    const frameCount = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let count = 0;
          const start = performance.now();
          function tick(now: number) {
            count += 1;
            if (now - start >= 500) {
              resolve(count);
            } else {
              requestAnimationFrame(tick);
            }
          }
          requestAnimationFrame(tick);
        })
    );
    expect(frameCount).toBeGreaterThanOrEqual(10);

    // US-18: Verify floating toast overlay causes zero vertical layout jump on the living orb
    const orbBeforePin = await page.getByTestId('living-orb-button').boundingBox();
    expect(orbBeforePin).not.toBeNull();

    await page.getByTestId('capture-drawer-collapsed-trigger').click();
    await expect(page.getByTestId('voice-draft-input')).toBeVisible();
    let prevOrbY = -1;
    await expect
      .poll(
        async () => {
          const box = await page.getByTestId('living-orb-button').boundingBox();
          if (!box) return false;
          const settled = Math.abs(box.y - prevOrbY) < 0.5;
          prevOrbY = box.y;
          return settled;
        },
        { intervals: [120], timeout: 3000 }
      )
      .toBe(true);

    const orbDuringCoPilot = await page.getByTestId('living-orb-button').boundingBox();
    expect(orbDuringCoPilot).not.toBeNull();

    const customThought = 'Evening porcelain sconce paired with sea-glass mist';
    await page.getByTestId('voice-draft-input').fill(customThought);
    await page.getByTestId('pin-to-journal-button').click();

    await expect(page.getByTestId('saved-toast-banner')).toBeVisible();
    const orbWithToast = await page.getByTestId('living-orb-button').boundingBox();
    expect(orbWithToast).not.toBeNull();
    if (orbDuringCoPilot && orbWithToast) {
      expect(Math.abs(orbWithToast.y - orbDuringCoPilot.y)).toBeLessThan(2);
    }

    // Jump directly to Journal via toast View link
    await page.getByTestId('toast-view-journal-button').click();
    await expect(page.getByTestId('journal-screen-shell')).toBeVisible();
    await expect(page.getByTestId('saved-toast-banner')).toHaveCount(0);
    await expect(page.getByTestId('journal-unread-badge')).toHaveCount(0);

    // US-17: Verify dynamic date header + 5 seeded cards (including 2 moodboard images) + pinned note
    await expect(page.getByTestId('journal-date-label')).toContainText(
      /Reflection · Living Board$/
    );
    await expect(page.getByTestId('journal-card-card-seed-quote')).toBeVisible();
    await expect(page.getByTestId('journal-card-image-card-seed-moodboard')).toBeVisible();
    await expect(
      page.getByTestId('journal-card-image-card-seed-moodboard-horizon')
    ).toBeVisible();
    await expect(page.getByTestId('journal-card-card-seed-note')).toBeVisible();
    await expect(page.getByTestId('journal-card-card-seed-reflection')).toBeVisible();
    await expect(
      page.getByTestId('journal-screen-shell').getByText(customThought)
    ).toBeVisible();

    // Compact card Size S/M/L visually resizes card dimensions in Compact Daily Pad
    // Test on the top pinned card so controls sit cleanly above JournalActionBar on all viewports.
    const topCard = page.locator('[data-testid^="journal-card-card-"]').first();
    const topCardTestId = await topCard.getAttribute('data-testid');
    expect(topCardTestId).toBeTruthy();
    const topCardId = topCardTestId!.replace('journal-card-', '');
    const topCardBody = page.getByTestId(`journal-card-body-${topCardId}`);
    const topCardSizeBtn = page.getByTestId(`journal-card-size-${topCardId}`);

    await topCardBody.click();
    await expect(topCardSizeBtn).toBeVisible();

    const waitForCardSettle = async () => {
      let prevW = -1;
      let prevH = -1;
      await expect
        .poll(
          async () => {
            const box = await topCard.boundingBox();
            if (!box) return false;
            const settled =
              Math.abs(box.width - prevW) < 0.5 && Math.abs(box.height - prevH) < 0.5;
            prevW = box.width;
            prevH = box.height;
            return settled;
          },
          { intervals: [150], timeout: 4000 }
        )
        .toBe(true);
    };

    await waitForCardSettle();
    const compactCardM = await topCard.boundingBox();
    expect(compactCardM).not.toBeNull();

    // M -> L
    await topCardSizeBtn.click();
    await expect
      .poll(async () => (await topCard.boundingBox())?.width ?? 0)
      .toBeGreaterThan((compactCardM?.width ?? 0) + 12);
    await waitForCardSettle();
    const compactCardL = await topCard.boundingBox();
    expect(compactCardL).not.toBeNull();

    // L -> S
    await topCardSizeBtn.click();
    await expect
      .poll(async () => (await topCard.boundingBox())?.width ?? 9999)
      .toBeLessThan((compactCardM?.width ?? 0) - 12);
    await waitForCardSettle();
    const compactCardS = await topCard.boundingBox();
    expect(compactCardS).not.toBeNull();

    if (compactCardM && compactCardL && compactCardS) {
      expect(compactCardL.width).toBeGreaterThan(compactCardM.width);
      expect(compactCardS.width).toBeLessThan(compactCardM.width);
    }

    // Restore M
    await topCardSizeBtn.click();
    await waitForCardSettle();

    // US-20: Expand to Spatial Canvas and verify seeded cards render cleanly with no overlap
    await page.getByTestId('journal-toggle-mode-button').click();
    await expect(page.getByTestId('journal-expanded-view')).toBeVisible();
    await expect(page.getByTestId('journal-screen-shell')).not.toHaveAttribute('aria-busy', 'true');
    await page.waitForTimeout(450);
    const quoteBox = await page.getByTestId('journal-card-card-seed-quote').boundingBox();
    const archBox = await page
      .getByTestId('journal-card-card-seed-moodboard')
      .boundingBox();
    const horizonBox = await page
      .getByTestId('journal-card-card-seed-moodboard-horizon')
      .boundingBox();
    expect(quoteBox).not.toBeNull();
    expect(archBox).not.toBeNull();
    expect(horizonBox).not.toBeNull();
    if (quoteBox && archBox && horizonBox) {
      const quoteOverlapsArch =
        quoteBox.x < archBox.x + archBox.width &&
        quoteBox.x + quoteBox.width > archBox.x &&
        quoteBox.y < archBox.y + archBox.height &&
        quoteBox.y + quoteBox.height > archBox.y;
      const archOverlapsHorizon =
        archBox.x < horizonBox.x + horizonBox.width &&
        archBox.x + archBox.width > horizonBox.x &&
        archBox.y < horizonBox.y + horizonBox.height &&
        archBox.y + archBox.height > horizonBox.y;
      expect(quoteOverlapsArch).toBe(false);
      expect(archOverlapsHorizon).toBe(false);
    }

    await page.getByTestId('journal-tidy-button').click();
    await page.waitForTimeout(250);
    await page.getByTestId('journal-toggle-mode-button').click();
    await expect(page.getByTestId('journal-compact-view')).toBeVisible();

    // US-19: Return to Voice, collapse drawer, and verify Demo Cadence state progression
    await page.getByTestId('mode-tab-voice').click();
    await page.getByTestId('capture-drawer-collapse-button').click();
    await expect(page.getByTestId('voice-draft-input')).toBeHidden();

    const reflectionBeforeDemo = (await page
      .getByTestId('latest-ai-reflection')
      .getAttribute('aria-label')) ?? '';
    await page.getByTestId('voice-states-toggle').click();
    await page.getByTestId('voice-demo-toggle').click();
    await page.waitForTimeout(2600);
    await page.getByTestId('voice-demo-toggle').click();

    const stateAfterDemo = await page.getByTestId('voice-state-badge').innerText();
    expect(stateAfterDemo.toLowerCase()).not.toBe('idle');
    expect(reflectionBeforeDemo.length).toBeGreaterThan(10);

    // Zero horizontal overflow across viewports & zero console/page errors
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });
});
