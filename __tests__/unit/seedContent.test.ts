import {
  CONVERSATION_EXCHANGES,
  formatJournalDateLabel,
  INITIAL_CANVAS_ITEMS,
  INITIAL_CONVERSATION_TURNS,
  SCRIPTED_DEMO_TURNS,
} from '../../src/data/seedContent';
import {
  CANVAS_BOARD_HEIGHT,
  CANVAS_BOARD_WIDTH,
  estimateCardHeight,
} from '../../src/components/journal/canvasGeometry';

describe('seedContent (Phase 6 Cohesive Seed Data)', () => {
  it('provides a realistic 3-turn Deckoviz-inspired initial conversation and 3 scripted follow-up turns', () => {
    expect(INITIAL_CONVERSATION_TURNS).toHaveLength(3);
    expect(INITIAL_CONVERSATION_TURNS.map((t) => t.role)).toEqual([
      'assistant',
      'user',
      'assistant',
    ]);
    for (const turn of INITIAL_CONVERSATION_TURNS) {
      expect(turn.id).toBeTruthy();
      expect(turn.text.trim().length).toBeGreaterThan(10);
    }

    expect(SCRIPTED_DEMO_TURNS).toHaveLength(3);
    for (const turn of SCRIPTED_DEMO_TURNS) {
      expect(turn.role).toBe('assistant');
      expect(turn.text.trim().length).toBeGreaterThan(10);
    }

    expect(CONVERSATION_EXCHANGES.length).toBeGreaterThanOrEqual(4);
    for (const exchange of CONVERSATION_EXCHANGES) {
      expect(exchange.userText.trim().length).toBeGreaterThan(10);
      expect(exchange.assistantText.trim().length).toBeGreaterThan(10);
    }
  });

  it('pre-populates 5 non-overlapping curated cards including 2 moodboard images, a quote, and 2 reflections', () => {
    expect(INITIAL_CANVAS_ITEMS).toHaveLength(5);

    const imageCards = INITIAL_CANVAS_ITEMS.filter((item) => item.type === 'image');
    const quoteCards = INITIAL_CANVAS_ITEMS.filter((item) => item.type === 'quote');
    const textCards = INITIAL_CANVAS_ITEMS.filter((item) => item.type === 'text');

    expect(imageCards).toHaveLength(2);
    expect(new Set(imageCards.map((c) => c.presetId)).size).toBe(2);
    expect(quoteCards).toHaveLength(1);
    expect(textCards).toHaveLength(2);

    const ids = new Set(INITIAL_CANVAS_ITEMS.map((item) => item.id));
    const zIndexes = new Set(INITIAL_CANVAS_ITEMS.map((item) => item.zIndex));
    expect(ids.size).toBe(INITIAL_CANVAS_ITEMS.length);
    expect(zIndexes.size).toBe(INITIAL_CANVAS_ITEMS.length);

    // Verify bounds and pairwise non-overlap on the spatial board
    for (let i = 0; i < INITIAL_CANVAS_ITEMS.length; i++) {
      const a = INITIAL_CANVAS_ITEMS[i];
      const aHeight = estimateCardHeight(a);
      expect(a.x).toBeGreaterThanOrEqual(12);
      expect(a.y).toBeGreaterThanOrEqual(12);
      expect(a.x + a.width).toBeLessThanOrEqual(CANVAS_BOARD_WIDTH - 12);
      expect(a.y + aHeight).toBeLessThanOrEqual(CANVAS_BOARD_HEIGHT);

      for (let j = i + 1; j < INITIAL_CANVAS_ITEMS.length; j++) {
        const b = INITIAL_CANVAS_ITEMS[j];
        const bHeight = estimateCardHeight(b);
        const overlapsX = a.x < b.x + b.width + 12 && a.x + a.width + 12 > b.x;
        const overlapsY = a.y < b.y + bHeight + 12 && a.y + aHeight + 12 > b.y;
        expect(overlapsX && overlapsY).toBe(false);
      }
    }
  });

  it('formats dynamic editorial journal date labels per weekday', () => {
    // 2026-12-07 is a Monday (UTC)
    const monday = new Date(2026, 11, 7);
    const sunday = new Date(2026, 11, 6);
    expect(formatJournalDateLabel(monday)).toBe('Monday Reflection · Living Board');
    expect(formatJournalDateLabel(sunday)).toBe('Sunday Reflection · Living Board');
  });
});
