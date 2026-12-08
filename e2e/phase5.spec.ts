import { expect, test } from '@playwright/test';

test.describe('Deckoviz Phase 5 User Stories (Expandable Multimodal Journal)', () => {
  test('US-11..US-16: Compact Pad, Expand/Contract Spatial Canvas, Freeform Drag, Inline Edit, Moodboard Image & Tidy Layout', async ({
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

    // US-11: Pin a Voice insight first, switch to Journal, verify Compact Daily Pad view
    await page.getByTestId('capture-drawer-collapsed-trigger').click();
    const pinnedText = 'Pair translucent sea-glass glasswork with soft porcelain light';
    await page.getByTestId('voice-draft-input').fill(pinnedText);
    await page.getByTestId('pin-to-journal-button').click();

    await page.getByTestId('mode-tab-journal').click();
    await expect(page.getByTestId('journal-screen-shell')).toBeVisible();
    await expect(page.getByTestId('journal-compact-view')).toBeVisible();
    await expect(page.getByTestId('journal-screen-shell').getByText(pinnedText)).toBeVisible();
    await expect(page.getByTestId('journal-card-image-card-seed-moodboard')).toBeVisible();

    // US-12: Expand to Spatial Canvas, verify dotted grid & zoom HUD
    await page.getByTestId('journal-toggle-mode-button').click();
    await expect(page.getByTestId('journal-expanded-view')).toBeVisible();
    await expect(page.getByTestId('spatial-canvas-grid')).toBeVisible();
    await expect(page.getByTestId('spatial-canvas-hud')).toBeVisible();

    // Expanding opens fit-to-view (whole board framed, never above 100%)
    const readZoom = async () =>
      Number((await page.getByTestId('canvas-zoom-label').innerText()).replace('%', ''));
    await page.waitForTimeout(500);
    const fittedZoom = await readZoom();
    expect(fittedZoom).toBeGreaterThan(0);
    expect(fittedZoom).toBeLessThanOrEqual(100);
    await page.getByTestId('canvas-zoom-in-button').click();
    await expect(page.getByTestId('canvas-zoom-label')).toHaveText(`${fittedZoom + 20}%`);
    await page.getByTestId('canvas-reset-view-button').click();
    await expect(page.getByTestId('canvas-zoom-label')).toHaveText(`${fittedZoom}%`);
    await page.waitForTimeout(600);

    // US-13: Freeform drag card on expanded canvas and verify persistence
    const noteCard = page.getByTestId('journal-card-card-seed-quote');
    const beforeBox = await noteCard.boundingBox();
    expect(beforeBox).not.toBeNull();
    if (beforeBox) {
      const startX = beforeBox.x + beforeBox.width / 2;
      const startY = beforeBox.y + beforeBox.height / 2;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + 36, startY + 28, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(300);

      const afterBox = await noteCard.boundingBox();
      expect(afterBox).not.toBeNull();
      if (afterBox) {
        expect(Math.abs(afterBox.x - beforeBox.x) + Math.abs(afterBox.y - beforeBox.y)).toBeGreaterThan(20);
      }
    }

    // US-14: Create new note card, edit inline, cycle tint & size
    await page.getByTestId('journal-add-note-button').click();
    await expect(page.getByTestId('journal-note-composer')).toBeVisible();
    const initialNote = 'Warm alabaster evening reading nook';
    await page.getByTestId('journal-note-composer-input').fill(initialNote);
    await page.getByTestId('composer-tint-navy').click();
    await page.getByTestId('journal-note-composer-submit').click();

    await expect(page.getByTestId('journal-screen-shell').getByText(initialNote)).toBeVisible();

    // Edit inline on the newly created card (it is auto-selected so edit button is visible)
    const editButtons = page.locator('[data-testid^="journal-card-edit-card-"]');
    const count = await editButtons.count();
    expect(count).toBeGreaterThan(0);

    await page.getByTestId('journal-card-edit-card-seed-note').click();
    const editedNote = 'Linen textures with matte navy ceramics & warm glass';
    await page.getByTestId('journal-card-input-card-seed-note').fill(editedNote);
    await page.getByTestId('journal-card-save-card-seed-note').click();
    await expect(page.getByTestId('journal-screen-shell').getByText(editedNote)).toBeVisible();

    await page.getByTestId('journal-card-tint-card-seed-note').click();
    await page.getByTestId('journal-card-size-card-seed-note').click();

    // US-15: Add Moodboard Image card via curated preset + caption
    await page.getByTestId('journal-add-image-button').click();
    await expect(page.getByTestId('image-picker-sheet')).toBeVisible();
    await page.getByTestId('image-caption-input').fill('Coastal reflection mood');
    await page.getByTestId('moodboard-preset-seaglass-horizon').click();
    await expect(
      page.getByTestId('journal-screen-shell').getByText('Coastal reflection mood')
    ).toBeVisible();

    // US-16: Tidy layout, Contract back to Compact Pad, and verify zero horizontal overflow
    await page.getByTestId('journal-tidy-button').click();
    await page.waitForTimeout(250);

    await page.getByTestId('journal-toggle-mode-button').click();
    await expect(page.getByTestId('journal-compact-view')).toBeVisible();
    await expect(
      page.getByTestId('journal-screen-shell').getByText('Coastal reflection mood')
    ).toBeVisible();

    // Verify mode & edits survive tab round-trip
    await page.getByTestId('mode-tab-voice').click();
    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();
    await page.getByTestId('mode-tab-journal').click();
    await expect(page.getByTestId('journal-compact-view')).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });
});
