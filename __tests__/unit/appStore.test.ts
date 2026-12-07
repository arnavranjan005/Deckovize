import { createAppStore } from '../../src/store/appStore';
import { computeBoardHeight, estimateCardHeight } from '../../src/components/journal/canvasGeometry';

describe('appStore (Phase 2 Shared State)', () => {
  it('cycles voiceState sequentially across all 4 states', () => {
    const store = createAppStore();
    expect(store.getState().voiceState).toBe('idle');

    expect(store.getState().cycleVoiceState()).toBe('listening');
    expect(store.getState().cycleVoiceState()).toBe('thinking');
    expect(store.getState().cycleVoiceState()).toBe('speaking');
    expect(store.getState().cycleVoiceState()).toBe('idle');
  });

  it('rejects empty or whitespace-only scratch notes and snippets', () => {
    const store = createAppStore();
    const initialCount = store.getState().canvasItems.length;

    expect(store.getState().addScratchNote('   ')).toBeNull();
    expect(store.getState().saveSnippetToJournal('   \n  ')).toBeNull();
    expect(store.getState().scratchNotes).toHaveLength(0);
    expect(store.getState().canvasItems).toHaveLength(initialCount);
  });

  it('pins snippet from Voice mode to Journal, increments badge, and clears on tab switch', () => {
    const store = createAppStore();
    const initialCount = store.getState().canvasItems.length;
    const maxZBefore = Math.max(...store.getState().canvasItems.map((i) => i.zIndex));

    const created = store.getState().saveSnippetToJournal('  Warm morning sea-glass glow  ', {
      type: 'quote',
      tint: 'teal',
    });

    expect(created).not.toBeNull();
    expect(created?.content).toBe('Warm morning sea-glass glow');
    expect(created?.zIndex).toBeGreaterThan(maxZBefore);
    expect(store.getState().canvasItems).toHaveLength(initialCount + 1);
    expect(store.getState().unreadJournalCount).toBe(1);
    expect(store.getState().lastSavedToast?.message).toBe('Pinned to Journal');

    store.getState().setActiveTab('journal');
    expect(store.getState().activeTab).toBe('journal');
    expect(store.getState().unreadJournalCount).toBe(0);
  });

  it('atomically pins a scratch note to the journal with pinnedItemId and advances demo turns', () => {
    const store = createAppStore();
    const beforeTurns = store.getState().conversationTurns.length;
    const turn = store.getState().advanceConversationTurn();
    expect(turn.role).toBe('assistant');
    expect(store.getState().conversationTurns).toHaveLength(beforeTurns + 1);

    const pinned = store.getState().pinNoteToJournal('Captured evening light note', {
      type: 'text',
      tint: 'porcelain',
    });
    expect(pinned).not.toBeNull();
    expect(pinned?.note.pinnedItemId).toBe(pinned?.item.id);
    expect(store.getState().scratchNotes[0].id).toBe(pinned?.note.id);
    expect(store.getState().canvasItems[0].id).toBe(pinned?.item.id);
    expect(store.getState().unreadJournalCount).toBe(1);
  });

  it('brings a canvas item strictly to front and resets cleanly', () => {
    const store = createAppStore();
    const target = store.getState().canvasItems[0];
    const maxZ = Math.max(...store.getState().canvasItems.map((i) => i.zIndex));

    store.getState().bringCanvasItemToFront(target.id);
    const updated = store.getState().canvasItems.find((i) => i.id === target.id);
    expect(updated?.zIndex).toBeGreaterThan(maxZ);

    store.getState().setActiveTab('journal');
    store.getState().setJournalMode('expanded');
    store.getState().setVoiceState('speaking');
    store.getState().resetStore();

    expect(store.getState().activeTab).toBe('voice');
    expect(store.getState().journalMode).toBe('compact');
    expect(store.getState().voiceState).toBe('idle');
  });

  it('supports Phase 5 journal mode toggling, adding/updating/removing cards, and tidying layout', () => {
    const store = createAppStore();
    expect(store.getState().journalMode).toBe('compact');
    expect(store.getState().toggleJournalMode()).toBe('expanded');
    expect(store.getState().journalMode).toBe('expanded');

    // Rejects invalid empty text or image without source
    expect(store.getState().addCanvasCard({ type: 'text', content: '   ' })).toBeNull();
    expect(store.getState().addCanvasCard({ type: 'image', content: 'Empty' })).toBeNull();

    const textCard = store.getState().addCanvasCard({
      type: 'text',
      tint: 'navy',
      content: 'Evening alabaster study',
    });
    const imageCard = store.getState().addCanvasCard({
      type: 'image',
      tint: 'teal',
      presetId: 'seaglass-horizon',
      content: 'Sea-Glass Horizon',
      caption: 'Sea-glass light',
    });

    expect(textCard).not.toBeNull();
    expect(imageCard).not.toBeNull();
    expect(imageCard?.type).toBe('image');

    store.getState().updateCanvasItem(textCard!.id, { x: 640, y: 720, tint: 'teal' });
    store.getState().tidyCanvasItems(24);

    const tidied = store.getState().canvasItems.find((i) => i.id === textCard!.id);
    expect(tidied?.x).toBe(348);
    expect(tidied?.tint).toBe('teal');

    store.getState().removeCanvasItem(imageCard!.id);
    expect(store.getState().canvasItems.some((i) => i.id === imageCard!.id)).toBe(false);
  });

  it('keeps generated fallback cards inside dynamic board bounds even past 20 cards', () => {
    const store = createAppStore();
    for (let i = 0; i < 20; i++) {
      store.getState().addCanvasCard({
        type: 'text',
        content: `Generated note ${i}`,
      });
    }
    const items = store.getState().canvasItems;
    const boardHeight = computeBoardHeight(items);
    for (const item of items) {
      expect(item.x).toBeGreaterThanOrEqual(12);
      expect(item.x + item.width).toBeLessThanOrEqual(1200);
      expect(item.y).toBeLessThanOrEqual(boardHeight - 160);
    }
  });

  it('picks an unoccupied slot after deleting a non-last card so newly added cards never cover existing ones', () => {
    const store = createAppStore();
    const fifth = store.getState().addCanvasCard({
      type: 'text',
      content: 'Fifth card',
    });
    expect(fifth).not.toBeNull();

    // Delete an earlier seeded card instead of the fifth card
    store.getState().removeCanvasItem('card-seed-note');

    const sixth = store.getState().addCanvasCard({
      type: 'text',
      content: 'Sixth card after deleting earlier note',
    });
    expect(sixth).not.toBeNull();

    const remaining = store.getState().canvasItems.filter((i) => i.id !== sixth!.id);
    const sixthHeight = estimateCardHeight(sixth!);
    for (const existing of remaining) {
      const existingHeight = estimateCardHeight(existing);
      const xOverlap =
        sixth!.x < existing.x + existing.width && sixth!.x + sixth!.width > existing.x;
      const yOverlap =
        sixth!.y < existing.y + existingHeight && sixth!.y + sixthHeight > existing.y;
      expect(xOverlap && yOverlap).toBe(false);
    }
  });

  it('seeds 5 curated cards on launch and resets demoTurnCursor cleanly in resetStore', () => {
    const store = createAppStore();
    expect(store.getState().canvasItems).toHaveLength(5);
    expect(store.getState().conversationTurns).toHaveLength(3);

    const firstAdvance = store.getState().advanceConversationTurn();
    const secondAdvance = store.getState().advanceConversationTurn();
    expect(firstAdvance.text).not.toBe(secondAdvance.text);

    store.getState().resetStore();
    expect(store.getState().canvasItems).toHaveLength(5);
    expect(store.getState().conversationTurns).toHaveLength(3);

    const afterResetFirst = store.getState().advanceConversationTurn();
    expect(afterResetFirst.text).toBe(firstAdvance.text);
  });

  it('consumes paired conversation exchanges and resets cursor cleanly', () => {
    const store = createAppStore();
    const first = store.getState().consumeNextExchange();
    const second = store.getState().consumeNextExchange();
    expect(first.userText).not.toBe(second.userText);
    expect(first.assistantText).not.toBe(second.assistantText);

    store.getState().resetStore();
    const afterReset = store.getState().consumeNextExchange();
    expect(afterReset.userText).toBe(first.userText);
  });

  it('supports saving, editing, promoting to journal, and removing local scratch notes', () => {
    const store = createAppStore();
    const initialCardCount = store.getState().canvasItems.length;

    const note = store.getState().addScratchNote('Soft indigo linen swatch');
    expect(note).not.toBeNull();
    expect(note?.pinnedItemId).toBeUndefined();
    expect(store.getState().canvasItems).toHaveLength(initialCardCount);

    store.getState().updateScratchNote(note!.id, 'Soft indigo linen with frosted glass');
    expect(store.getState().scratchNotes[0].text).toBe(
      'Soft indigo linen with frosted glass'
    );

    // Whitespace-only edit is ignored
    store.getState().updateScratchNote(note!.id, '   ');
    expect(store.getState().scratchNotes[0].text).toBe(
      'Soft indigo linen with frosted glass'
    );

    const promoted = store.getState().promoteScratchNoteToJournal(note!.id);
    expect(promoted).not.toBeNull();
    expect(promoted?.content).toBe('Soft indigo linen with frosted glass');
    expect(store.getState().scratchNotes[0].pinnedItemId).toBe(promoted?.id);
    expect(store.getState().canvasItems).toHaveLength(initialCardCount + 1);
    expect(store.getState().unreadJournalCount).toBe(1);

    // Re-promoting is idempotent and does not duplicate card
    const repromoted = store.getState().promoteScratchNoteToJournal(note!.id);
    expect(repromoted?.id).toBe(promoted?.id);
    expect(store.getState().canvasItems).toHaveLength(initialCardCount + 1);

    // Editing a promoted scratch note also syncs its linked canvas card content
    store.getState().updateScratchNote(note!.id, 'Synced porcelain & indigo linen');
    const syncedCard = store
      .getState()
      .canvasItems.find((item) => item.id === promoted?.id);
    expect(syncedCard?.content).toBe('Synced porcelain & indigo linen');

    // Removing the linked canvas card clears pinnedItemId so the note can be re-pinned
    store.getState().removeCanvasItem(promoted!.id);
    expect(store.getState().scratchNotes[0].pinnedItemId).toBeUndefined();
    const repinned = store.getState().promoteScratchNoteToJournal(note!.id);
    expect(repinned).not.toBeNull();
    expect(repinned?.id).not.toBe(promoted?.id);
    expect(store.getState().scratchNotes[0].pinnedItemId).toBe(repinned?.id);

    store.getState().removeScratchNote(note!.id);
    expect(store.getState().scratchNotes).toHaveLength(0);
  });
});
