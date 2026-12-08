import { expect, test } from '@playwright/test';

test.describe('Deckoviz Phases 0, 1 & 2 User Stories', () => {
  test('US-01..US-06: Light-mode UI kit, Voice cycling, Voice-to-Journal pin & responsive layout', async ({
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

    // US-01: Boots cleanly in Voice mode on light-mode canvas
    await expect(page.getByTestId('app-shell-root')).toBeVisible();
    await expect(page.getByTestId('mode-switcher')).toBeVisible();
    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();

    // US-06: Zero horizontal overflow on mobile viewport
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(overflow).toBe(false);

    // US-02: Design System Preview screen & glass/button hierarchy
    await page.getByTestId('open-ui-kit-button').click();
    await expect(page.getByTestId('design-system-preview')).toBeVisible();
    await expect(page.getByTestId('kit-btn-navy')).toBeVisible();
    await expect(page.getByTestId('kit-btn-glass')).toBeVisible();
    await expect(page.getByTestId('kit-btn-teal')).toBeVisible();
    await page.getByTestId('close-ui-kit-button').click();
    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();

    // US-03: Voice state cycling (idle -> listening -> thinking -> speaking)
    await expect(page.getByTestId('voice-state-badge')).toContainText(/idle/i);
    await page.getByTestId('voice-states-toggle').click();
    await page.getByTestId('cycle-voice-state-button').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/listening/i);
    await page.getByTestId('cycle-voice-state-button').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/thinking/i);

    // US-04: Open Capture drawer, capture custom thought in Voice mode and pin to Journal
    const noteText = 'Icy teal reflections over warm alabaster plaster';
    await page.getByTestId('capture-drawer-collapsed-trigger').click();
    await page.getByTestId('voice-draft-input').fill(noteText);
    await page.getByTestId('pin-to-journal-button').click();

    await expect(page.getByTestId('saved-toast-banner')).toBeVisible();
    await expect(page.getByTestId('journal-unread-badge')).toHaveText('1');

    // US-05: Switch to Journal, verify card appears and badge clears, then return preserving voiceState
    await page.getByTestId('mode-tab-journal').click();
    await expect(page.getByTestId('journal-screen-shell')).toBeVisible();
    await expect(
      page.getByTestId('journal-screen-shell').getByText(noteText)
    ).toBeVisible();
    await expect(page.getByTestId('journal-unread-badge')).toHaveCount(0);

    await page.getByTestId('mode-tab-voice').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/thinking/i);

    expect(consoleErrors).toEqual([]);
  });
});
