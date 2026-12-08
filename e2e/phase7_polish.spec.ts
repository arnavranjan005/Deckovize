import { expect, test } from '@playwright/test';

test.describe('Deckoviz Polish & Conversational Flow (Items 1–3)', () => {
  test('US-22..US-25: Simulated Tap-to-Talk, History pinning, Multi-turn CaptureDrawer, Expand/Contract morph & Soft AmbientBackdrop', async ({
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

    await page.goto('/');

    // US-25: Soft radial AmbientBackdrop & hidden manual states tray by default
    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();
    await expect(page.getByTestId('voice-manual-states-tray')).toHaveCount(0);
    await expect(page.getByTestId('voice-talk-button')).toBeVisible();

    const auraCheck = await page.evaluate(() => {
      const ids = ['ambient-aura-teal', 'ambient-aura-mist', 'ambient-aura-navy'];
      return ids.map((id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return { id, found: false, hasRadial: false };
        const style = window.getComputedStyle(el);
        return {
          id,
          found: true,
          hasRadial: style.backgroundImage.includes('radial-gradient'),
        };
      });
    });
    for (const aura of auraCheck) {
      expect(aura.found).toBe(true);
      expect(aura.hasRadial).toBe(true);
    }

    // US-22: Simulated Tap-to-Talk conversational loop (idle -> listening -> thinking -> speaking -> idle)
    const initialAiText = (await page.getByTestId('latest-ai-reflection').getAttribute('aria-label')) ?? '';
    await page.getByTestId('voice-talk-button').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/listening/i);

    await expect(page.getByTestId('voice-state-badge')).toContainText(/thinking/i, {
      timeout: 3500,
    });
    await expect(page.getByTestId('latest-user-utterance')).toContainText(/^You:/);

    await expect(page.getByTestId('voice-state-badge')).toContainText(/speaking/i, {
      timeout: 3000,
    });
    const nextAiText = (await page.getByTestId('latest-ai-reflection').getAttribute('aria-label')) ?? '';
    expect(nextAiText).not.toBe(initialAiText);

    await expect(page.getByTestId('voice-state-badge')).toContainText(/idle/i, {
      timeout: 5000,
    });

    // Open Conversation History sheet and pin an earlier turn
    await page.getByTestId('transcript-history-toggle').click();
    await expect(page.getByTestId('transcript-history-sheet')).toBeVisible();
    await page.getByTestId('history-pin-turn-turn-seed-1').click();
    await expect(page.getByTestId('journal-unread-badge')).toHaveText('1');
    await page.getByTestId('transcript-history-close').click();
    await expect(page.getByTestId('transcript-history-sheet')).toHaveCount(0);

    // US-23: Multi-turn CaptureDrawer strip, local Save Note, inline edit, and promote to Journal
    await page.getByTestId('capture-drawer-collapsed-trigger').click();
    await expect(page.getByTestId('capture-conversation-strip')).toBeVisible();
    await page.getByTestId('capture-turn-chip-turn-seed-2').click();
    const drafted = await page.getByTestId('voice-draft-input').inputValue();
    expect(drafted).toContain('porcelain light');

    await page.getByTestId('save-scratch-note-button').click();
    await expect(page.getByTestId('journal-unread-badge')).toHaveText('1');

    const editBtn = page.locator('[data-testid^="scratch-note-edit-"]').first();
    const editTestId = await editBtn.getAttribute('data-testid');
    const noteId = editTestId!.replace('scratch-note-edit-', '');

    await editBtn.click();
    await page.getByTestId(`scratch-note-input-${noteId}`).fill('Porcelain light with sea-glass note');
    await page.getByTestId(`scratch-note-save-${noteId}`).click();
    await page.getByTestId(`scratch-note-pin-${noteId}`).click();
    await expect(page.getByTestId('journal-unread-badge')).toHaveText('2');

    // Switch to Journal and verify both pinned items are present
    await page.getByTestId('mode-tab-journal').click();
    await expect(page.getByTestId('journal-screen-shell')).toBeVisible();
    await expect(
      page.getByTestId('journal-screen-shell').getByText('Porcelain light with sea-glass note')
    ).toBeVisible();

    // US-24: Smooth Expand <-> Contract morph transitions settle cleanly with non-overlapping cards
    await page.getByTestId('journal-toggle-mode-button').click();
    await expect(page.getByTestId('journal-expanded-view')).toBeVisible();
    await expect(page.getByTestId('journal-screen-shell')).not.toHaveAttribute('aria-busy', 'true');
    await page.waitForTimeout(450);

    const quoteBox = await page.getByTestId('journal-card-card-seed-quote').boundingBox();
    const archBox = await page.getByTestId('journal-card-card-seed-moodboard').boundingBox();
    expect(quoteBox).not.toBeNull();
    expect(archBox).not.toBeNull();
    if (quoteBox && archBox) {
      const overlaps =
        quoteBox.x < archBox.x + archBox.width &&
        quoteBox.x + quoteBox.width > archBox.x &&
        quoteBox.y < archBox.y + archBox.height &&
        quoteBox.y + quoteBox.height > archBox.y;
      expect(overlaps).toBe(false);
    }

    await page.getByTestId('journal-toggle-mode-button').click();
    await expect(page.getByTestId('journal-compact-view')).toBeVisible();
    await expect(page.getByTestId('journal-screen-shell')).not.toHaveAttribute('aria-busy', 'true');
    await page.waitForTimeout(450);

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });
});
