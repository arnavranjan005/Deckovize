import { expect, test } from '@playwright/test';

test.describe('Deckoviz Phases 3 & 4 User Stories (Orb & Capture Drawer)', () => {
  test('US-07..US-10: Living Skia Orb choreography, Co-Pilot drawer resize, Capture AI chip & Journal continuity', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/?dev=1');

    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();
    await expect(page.getByTestId('living-orb-button')).toBeVisible();

    // Verify zero horizontal overflow across mobile viewports
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(overflow).toBe(false);

    // US-07: Cycle all 4 states via orb tap + state chip
    await expect(page.getByTestId('voice-state-badge')).toContainText(/idle/i);
    await page.getByTestId('living-orb-button').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/listening/i);
    await page.getByTestId('voice-states-toggle').click();
    await page.getByTestId('voice-state-chip-thinking').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/thinking/i);

    const initialReflection = (await page
      .getByTestId('latest-ai-reflection')
      .getAttribute('aria-label')) ?? '';
    await page.getByTestId('voice-state-chip-speaking').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/speaking/i);
    const updatedReflection = (await page
      .getByTestId('latest-ai-reflection')
      .getAttribute('aria-label')) ?? '';
    expect(updatedReflection.length).toBeGreaterThan(10);
    expect(updatedReflection).not.toBe(initialReflection);

    // US-08: Measure orb before opening CaptureDrawer, then open Half-Open Co-Pilot mode
    const orbBefore = await page.getByTestId('living-orb-button').boundingBox();
    expect(orbBefore).not.toBeNull();

    await page.getByTestId('capture-drawer-collapsed-trigger').click();
    await expect(page.getByTestId('voice-draft-input')).toBeVisible();
    // Allow Reanimated spring transition to settle
    await page.waitForTimeout(450);

    const orbCoPilot = await page.getByTestId('living-orb-button').boundingBox();
    expect(orbCoPilot).not.toBeNull();
    if (orbBefore && orbCoPilot) {
      expect(orbCoPilot.width).toBeLessThan(orbBefore.width);
      // The orb shrinks toward the centre of the free band above the sheet;
      // its centre must never drop (bounding-box top moves down as it scales).
      expect(orbCoPilot.y + orbCoPilot.height / 2).toBeLessThanOrEqual(
        orbBefore.y + orbBefore.height / 2 + 2
      );
    }

    // US-09: Expand drawer, capture AI thought chip, append custom note, and Pin to Journal
    await page.getByTestId('capture-drawer-expand-button').click();
    await page.waitForTimeout(350);

    await page.getByTestId('capture-ai-thought-chip').click();
    const capturedValue = await page.getByTestId('voice-draft-input').inputValue();
    expect(capturedValue).toContain(updatedReflection.trim());

    const customSuffix = ' — pair with warm porcelain lamp';
    await page.getByTestId('voice-draft-input').fill(`${capturedValue}${customSuffix}`);
    await page.getByTestId('pin-to-journal-button').click();

    await expect(page.getByTestId('saved-toast-banner')).toBeVisible();
    await expect(page.getByTestId('journal-unread-badge')).toHaveText('1');
    await expect(page.getByTestId('scratch-notes-list')).toContainText(
      'pair with warm porcelain lamp'
    );

    // US-10: Collapse drawer back to resting state, verify orb restores & Journal receives card
    await page.getByTestId('capture-drawer-collapse-button').click();
    await expect(page.getByTestId('voice-draft-input')).toBeHidden();
    await page.waitForTimeout(450);

    const orbRestored = await page.getByTestId('living-orb-button').boundingBox();
    if (orbBefore && orbRestored) {
      expect(orbRestored.width).toBeGreaterThan(orbCoPilot!.width);
    }

    await page.getByTestId('mode-tab-journal').click();
    await expect(page.getByTestId('journal-screen-shell')).toBeVisible();
    await expect(
      page.getByTestId('journal-screen-shell').getByText(`${capturedValue}${customSuffix}`)
    ).toBeVisible();
    await expect(page.getByTestId('journal-unread-badge')).toHaveCount(0);

    await page.getByTestId('mode-tab-voice').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/speaking/i);

    expect(consoleErrors).toEqual([]);
  });
});
