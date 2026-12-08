import { expect, test } from '@playwright/test';

test.describe('Hero orb, quiet chrome, drawer fit & journal overview', () => {
  test('US-26..US-30: dev chrome hidden, hero orb, word reveal, half-drawer CTAs on screen, fit-to-view canvas', async ({
    page,
  }) => {
    test.setTimeout(45_000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByTestId('voice-screen-shell')).toBeVisible();

    // US-26: Demo/dev affordances are hidden by default
    await expect(page.getByTestId('open-ui-kit-button')).toHaveCount(0);
    await expect(page.getByTestId('voice-states-toggle')).toHaveCount(0);

    // US-27: The orb is the hero — at least ~55% of the viewport width
    const viewport = page.viewportSize()!;
    const orbBox = await page.getByTestId('globular-orb-container').boundingBox();
    expect(orbBox).not.toBeNull();
    expect(orbBox!.width).toBeGreaterThanOrEqual(viewport.width * 0.55);

    // US-28: AI reply is revealed word-by-word after Tap to Talk
    await page.getByTestId('voice-talk-button').click();
    await expect(page.getByTestId('voice-state-badge')).toContainText(/speaking/i, {
      timeout: 5000,
    });
    const wordOpacities = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="latest-ai-reflection"]');
      return root
        ? Array.from(root.children).map((el) => Number(getComputedStyle(el).opacity))
        : [];
    });
    expect(wordOpacities.length).toBeGreaterThan(4);
    await page.waitForTimeout(2500);
    const settled = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="latest-ai-reflection"]');
      return root
        ? Array.from(root.children).every((el) => Number(getComputedStyle(el).opacity) > 0.98)
        : false;
    });
    expect(settled).toBe(true);
    await expect(page.getByTestId('voice-state-badge')).toContainText(/idle/i, {
      timeout: 6000,
    });

    // US-29: Half drawer keeps Save/Pin fully on screen and the orb clear of the sheet
    await page.getByTestId('capture-drawer-collapsed-trigger').click();
    await page.waitForTimeout(900);
    const pinBox = await page.getByTestId('pin-to-journal-button').boundingBox();
    expect(pinBox).not.toBeNull();
    expect(pinBox!.y + pinBox!.height).toBeLessThanOrEqual(viewport.height);
    const drawerBox = await page.getByTestId('capture-drawer').boundingBox();
    const orbHalf = await page.getByTestId('globular-orb-container').boundingBox();
    // Visible sphere is ~60% of the canvas; its bottom must sit above the sheet
    const sphereBottom = orbHalf!.y + orbHalf!.height * 0.8;
    expect(sphereBottom).toBeLessThanOrEqual(drawerBox!.y + 4);

    // Expanded: orb remains visible (not faded out) above the notebook
    await page.getByTestId('capture-drawer-expand-button').click();
    await page.waitForTimeout(900);
    const orbOpacity = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="globular-orb-container"]');
      return el ? Number(getComputedStyle(el).opacity) : 0;
    });
    expect(orbOpacity).toBeGreaterThan(0.9);
    await page.getByTestId('capture-drawer-collapse-button').click();
    await page.waitForTimeout(700);

    // US-30: Expanding the journal frames every card inside the canvas viewport
    await page.getByText('Journal', { exact: true }).first().click();
    await page.getByTestId('journal-toggle-mode-button').click();
    await page.waitForTimeout(1200);
    const vp = await page.getByTestId('spatial-canvas-viewport').boundingBox();
    const cardBoxes = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-testid^="journal-card-card-"]'))
        .filter((el) => /^journal-card-card-[^]*$/.test(el.getAttribute('data-testid') ?? ''))
        .filter((el) => !/-(body|cancel|image)-/.test(el.getAttribute('data-testid') ?? ''))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
        })
    );
    expect(cardBoxes.length).toBeGreaterThanOrEqual(5);
    for (const box of cardBoxes) {
      expect(box.x).toBeGreaterThanOrEqual(vp!.x - 6);
      expect(box.right).toBeLessThanOrEqual(vp!.x + vp!.width + 6);
      expect(box.y).toBeGreaterThanOrEqual(vp!.y - 6);
      expect(box.bottom).toBeLessThanOrEqual(vp!.y + vp!.height + 6);
    }

    expect(errors).toEqual([]);
  });
});
