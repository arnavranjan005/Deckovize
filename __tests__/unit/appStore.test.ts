import { createAppStore } from '../../src/store/appStore';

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
    store.getState().setVoiceState('speaking');
    store.getState().resetStore();

    expect(store.getState().activeTab).toBe('voice');
    expect(store.getState().voiceState).toBe('idle');
  });
});
