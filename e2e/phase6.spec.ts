import { expect, test } from '@playwright/test';

test.describe('Deckoviz Phase 6 User Stories (Seeded Content, Polish & Performance)', () => {
  test('US-17..US-21: Seeded 5-card board, zero-shift toast overlay, Demo Cadence, spatial non-overlap & frame cadence', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');

    // US-21: Verify healthy animation frame cadence on Voice screen while orb & backdrop animate
    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();
    await expect(page.getByTestId('living-orb-button')).toBeVisible();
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
    await page.waitForTimeout(420);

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

    // Compact card Size S/M/L visually resizes card width & image height in Compact Daily Pad
    const compactScroll = page.getByTestId('journal-compact-view');
    const moodboardCard = page.getByTestId('journal-card-card-seed-moodboard');
    const moodboardSizeBtn = page.getByTestId('journal-card-size-card-seed-moodboard');

    // Scroll moodboard card near top of Compact scroll view so Size controls stay well above JournalActionBar
    await compactScroll.evaluate((el) => {
      el.scrollTop = 360;
    });
    await page.waitForTimeout(150);

    await page.getByTestId('journal-card-body-card-seed-moodboard').click();
    await expect(moodboardSizeBtn).toBeVisible();

    const waitForCardSettle = async () => {
      let prevW = -1;
      let prevH = -1;
      await expect
        .poll(
          async () => {
            const box = await moodboardCard.boundingBox();
            if (!box) return false;
            const settled =
              Math.abs(box.width - prevW) < 0.5 && Math.abs(box.height - prevH) < 0.5;
            prevW = box.width;
            prevH = box.height;
            return settled;
          },
          { intervals: [140], timeout: 4000 }
        )
        .toBe(true);
    };

    await waitForCardSettle();
    const compactCardM = await moodboardCard.boundingBox();
    expect(compactCardM).not.toBeNull();

    // M -> L
    await moodboardSizeBtn.click();
    await expect
      .poll(async () => (await moodboardCard.boundingBox())?.width ?? 0)
      .toBeGreaterThan((compactCardM?.width ?? 0) + 12);
    await waitForCardSettle();
    const compactCardL = await moodboardCard.boundingBox();
    expect(compactCardL).not.toBeNull();

    // L -> S
    await moodboardSizeBtn.click();
    await expect
      .poll(async () => (await moodboardCard.boundingBox())?.width ?? 9999)
      .toBeLessThan((compactCardM?.width ?? 0) - 12);
    await waitForCardSettle();
    const compactCardS = await moodboardCard.boundingBox();
    expect(compactCardS).not.toBeNull();

    if (compactCardM && compactCardL && compactCardS) {
      expect(compactCardL.width).toBeGreaterThan(compactCardM.width);
      expect(compactCardS.width).toBeLessThan(compactCardM.width);
    }

    // Restore M for subsequent expanded overlap assertion
    await moodboardSizeBtn.click();
    await waitForCardSettle();

    // US-20: Expand to Spatial Canvas and verify seeded cards render cleanly with no overlap
    await page.getByTestId('journal-toggle-mode-button').click();
    await expect(page.getByTestId('journal-expanded-view')).toBeVisible();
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

    const reflectionBeforeDemo = await page
      .getByTestId('latest-ai-reflection')
      .innerText();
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
