import { createStore, StoreApi, useStore } from 'zustand';
import {
  AppState,
  AppStore,
  AppTab,
  CanvasItem,
  ConversationTurn,
  CreateCanvasCardInput,
  JournalMode,
  SaveSnippetOptions,
  ScratchNote,
  VoiceState,
} from '../types/app';
import {
  clampCardPosition,
  computeBoardHeight,
  computeTidyPositions,
  estimateCardHeight,
} from '../components/journal/canvasGeometry';
import {
  CONVERSATION_EXCHANGES,
  INITIAL_CANVAS_ITEMS,
  INITIAL_CONVERSATION_TURNS,
  SCRIPTED_DEMO_TURNS,
} from '../data/seedContent';

const VOICE_STATE_ORDER: VoiceState[] = ['idle', 'listening', 'thinking', 'speaking'];

let idSequence = 100;
function nextId(prefix: string): string {
  idSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSequence}`;
}

function readDevToolsFlag(): boolean {
  if (typeof window === 'undefined' || !window.location?.search) return false;
  return /[?&]dev=1\b/.test(window.location.search);
}

function getInitialState(): AppState {
  return {
    activeTab: 'voice',
    journalMode: 'compact',
    voiceState: 'idle',
    conversationTurns: [...INITIAL_CONVERSATION_TURNS],
    scratchNotes: [],
    canvasItems: [...INITIAL_CANVAS_ITEMS],
    unreadJournalCount: 0,
    lastSavedToast: null,
    showDesignKitPreview: false,
    showDevTools: readDevToolsFlag(),
  };
}

function estimateNewCardHeight(
  type: CanvasItem['type'],
  width: number,
  content: string,
  caption?: string
): number {
  return estimateCardHeight({
    id: 'pending',
    type,
    x: 0,
    y: 0,
    width,
    rotation: 0,
    zIndex: 1,
    tint: 'porcelain',
    content,
    caption,
    createdAt: '',
  });
}

function doesRectOverlapAny(
  x: number,
  y: number,
  width: number,
  height: number,
  items: CanvasItem[],
  gap = 20
): boolean {
  return items.some((existing) => {
    const existingHeight = estimateCardHeight(existing);
    const horizontalOverlap =
      x < existing.x + existing.width + gap && x + width + gap > existing.x;
    const verticalOverlap =
      y < existing.y + existingHeight + gap && y + height + gap > existing.y;
    return horizontalOverlap && verticalOverlap;
  });
}

function computeNextCardPlacement(
  items: CanvasItem[],
  cardWidth = 244,
  estimatedHeight = 180
): {
  x: number;
  y: number;
  rotation: number;
  zIndex: number;
} {
  const maxZ = items.reduce((max, item) => Math.max(max, item.zIndex), 0);
  const maxSearchSlots = Math.max(items.length * 4, 200);
  for (let slot = 0; slot < maxSearchSlots; slot++) {
    const rawX = 24 + (slot % 2) * 324;
    const rawY = 28 + Math.floor(slot / 2) * 220;
    if (!doesRectOverlapAny(rawX, rawY, cardWidth, estimatedHeight, items)) {
      const nextBoardHeight = Math.max(
        computeBoardHeight(items),
        rawY + estimatedHeight + 160
      );
      const clamped = clampCardPosition(rawX, rawY, cardWidth, nextBoardHeight);
      return {
        x: clamped.x,
        y: clamped.y,
        rotation: slot % 2 === 0 ? -0.9 : 1.1,
        zIndex: maxZ + 1,
      };
    }
  }

  const maxBottom = items.reduce(
    (max, item) => Math.max(max, item.y + estimateCardHeight(item)),
    28
  );
  const rawY = Math.ceil(maxBottom + 24);
  const nextBoardHeight = Math.max(
    computeBoardHeight(items),
    rawY + estimatedHeight + 160
  );
  const clamped = clampCardPosition(24, rawY, cardWidth, nextBoardHeight);
  return {
    x: clamped.x,
    y: clamped.y,
    rotation: items.length % 2 === 0 ? -0.9 : 1.1,
    zIndex: maxZ + 1,
  };
}

export function createAppStore(): StoreApi<AppStore> {
  let demoTurnCursor = 0;
  let exchangeCursor = 0;

  return createStore<AppStore>((set, get) => ({
    ...getInitialState(),

    setActiveTab: (tab: AppTab) => {
      set((state) => ({
        activeTab: tab,
        unreadJournalCount: tab === 'journal' ? 0 : state.unreadJournalCount,
      }));
    },

    setJournalMode: (journalMode: JournalMode) => {
      set({ journalMode });
    },

    toggleJournalMode: () => {
      const next: JournalMode = get().journalMode === 'compact' ? 'expanded' : 'compact';
      set({ journalMode: next });
      return next;
    },

    setVoiceState: (voiceState: VoiceState) => {
      set({ voiceState });
    },

    cycleVoiceState: () => {
      const current = get().voiceState;
      const idx = VOICE_STATE_ORDER.indexOf(current);
      const next = VOICE_STATE_ORDER[(idx + 1) % VOICE_STATE_ORDER.length];
      set({ voiceState: next });
      return next;
    },

    addConversationTurn: (role, text) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return null;
      }
      const turn: ConversationTurn = {
        id: nextId('turn'),
        role,
        text: trimmed,
        createdAt: new Date().toISOString(),
      };
      set((state) => ({
        conversationTurns: [...state.conversationTurns, turn],
      }));
      return turn;
    },

    advanceConversationTurn: () => {
      const template =
        SCRIPTED_DEMO_TURNS[demoTurnCursor % SCRIPTED_DEMO_TURNS.length];
      demoTurnCursor += 1;
      const turn: ConversationTurn = {
        id: nextId('turn'),
        role: template.role,
        text: template.text,
        createdAt: new Date().toISOString(),
      };
      set((state) => ({
        conversationTurns: [...state.conversationTurns, turn],
      }));
      return turn;
    },

    consumeNextExchange: () => {
      const exchange =
        CONVERSATION_EXCHANGES[exchangeCursor % CONVERSATION_EXCHANGES.length];
      exchangeCursor += 1;
      return exchange;
    },

    addScratchNote: (text, pinnedItemId) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return null;
      }
      const note: ScratchNote = {
        id: nextId('note'),
        text: trimmed,
        createdAt: new Date().toISOString(),
        pinnedItemId,
      };
      set((state) => ({
        scratchNotes: [note, ...state.scratchNotes],
      }));
      return note;
    },

    updateScratchNote: (id, text) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      set((state) => {
        const target = state.scratchNotes.find((note) => note.id === id);
        if (!target) {
          return state;
        }
        return {
          scratchNotes: state.scratchNotes.map((note) =>
            note.id === id ? { ...note, text: trimmed } : note
          ),
          canvasItems: target.pinnedItemId
            ? state.canvasItems.map((item) =>
                item.id === target.pinnedItemId ? { ...item, content: trimmed } : item
              )
            : state.canvasItems,
        };
      });
    },

    removeScratchNote: (id) => {
      set((state) => ({
        scratchNotes: state.scratchNotes.filter((note) => note.id !== id),
      }));
    },

    promoteScratchNoteToJournal: (id, options) => {
      const note = get().scratchNotes.find((n) => n.id === id);
      if (!note) {
        return null;
      }
      if (note.pinnedItemId) {
        const existing = get().canvasItems.find((c) => c.id === note.pinnedItemId);
        if (existing) {
          return existing;
        }
      }
      const item = get().saveSnippetToJournal(note.text, {
        type: options?.type ?? 'text',
        tint: options?.tint ?? 'porcelain',
        sourceTurnId: options?.sourceTurnId,
      });
      if (!item) {
        return null;
      }
      set((state) => ({
        scratchNotes: state.scratchNotes.map((n) =>
          n.id === id ? { ...n, pinnedItemId: item.id } : n
        ),
      }));
      return item;
    },

    saveSnippetToJournal: (text: string, options?: SaveSnippetOptions) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return null;
      }

      const state = get();
      const type = options?.type ?? 'quote';
      const estimatedHeight = estimateNewCardHeight(type, 244, trimmed);
      const placement = computeNextCardPlacement(
        state.canvasItems,
        244,
        estimatedHeight
      );
      const item: CanvasItem = {
        id: nextId('card'),
        type,
        tint: options?.tint ?? 'teal',
        width: 244,
        content: trimmed,
        sourceTurnId: options?.sourceTurnId,
        createdAt: new Date().toISOString(),
        ...placement,
      };

      set((prev) => ({
        canvasItems: [item, ...prev.canvasItems],
        unreadJournalCount:
          prev.activeTab === 'voice' ? prev.unreadJournalCount + 1 : 0,
        lastSavedToast: {
          id: nextId('toast'),
          message: 'Pinned to Journal',
        },
      }));

      return item;
    },

    pinNoteToJournal: (text: string, options?: SaveSnippetOptions) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return null;
      }
      const state = get();
      const type = options?.type ?? 'text';
      const estimatedHeight = estimateNewCardHeight(type, 244, trimmed);
      const placement = computeNextCardPlacement(
        state.canvasItems,
        244,
        estimatedHeight
      );
      const item: CanvasItem = {
        id: nextId('card'),
        type,
        tint: options?.tint ?? 'porcelain',
        width: 244,
        content: trimmed,
        sourceTurnId: options?.sourceTurnId,
        createdAt: new Date().toISOString(),
        ...placement,
      };
      const note: ScratchNote = {
        id: nextId('note'),
        text: trimmed,
        createdAt: new Date().toISOString(),
        pinnedItemId: item.id,
      };
      set((prev) => ({
        scratchNotes: [note, ...prev.scratchNotes],
        canvasItems: [item, ...prev.canvasItems],
        unreadJournalCount:
          prev.activeTab === 'voice' ? prev.unreadJournalCount + 1 : 0,
        lastSavedToast: {
          id: nextId('toast'),
          message: 'Pinned to Journal',
        },
      }));
      return { note, item };
    },

    addCanvasCard: (input: CreateCanvasCardInput) => {
      const type = input.type ?? 'text';
      const trimmedContent = input.content.trim();
      const trimmedCaption = input.caption?.trim();
      if (type !== 'image' && !trimmedContent) {
        return null;
      }
      if (type === 'image' && !input.imageUri && !input.presetId) {
        return null;
      }

      const state = get();
      const width = input.width ?? 244;
      const resolvedContent = trimmedContent || trimmedCaption || 'Moodboard Inspiration';
      const estimatedHeight = estimateNewCardHeight(
        type,
        width,
        resolvedContent,
        trimmedCaption
      );
      const placement = computeNextCardPlacement(
        state.canvasItems,
        width,
        estimatedHeight
      );
      const boardHeight = Math.max(
        computeBoardHeight(state.canvasItems),
        (typeof input.y === 'number' ? input.y : placement.y) + estimatedHeight + 160
      );
      const pos =
        typeof input.x === 'number' && typeof input.y === 'number'
          ? clampCardPosition(input.x, input.y, width, boardHeight)
          : { x: placement.x, y: placement.y };

      const item: CanvasItem = {
        id: nextId('card'),
        type,
        tint: input.tint ?? 'porcelain',
        width,
        content: trimmedContent || trimmedCaption || 'Moodboard Inspiration',
        caption: trimmedCaption,
        imageUri: input.imageUri,
        presetId: input.presetId,
        createdAt: new Date().toISOString(),
        x: pos.x,
        y: pos.y,
        rotation: placement.rotation,
        zIndex: placement.zIndex,
      };

      set((prev) => ({
        canvasItems: [item, ...prev.canvasItems],
      }));
      return item;
    },

    updateCanvasItem: (id, patch) => {
      set((state) => ({
        canvasItems: state.canvasItems.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));
    },

    removeCanvasItem: (id) => {
      set((state) => ({
        canvasItems: state.canvasItems.filter((item) => item.id !== id),
        scratchNotes: state.scratchNotes.map((note) =>
          note.pinnedItemId === id ? { ...note, pinnedItemId: undefined } : note
        ),
      }));
    },

    bringCanvasItemToFront: (id) => {
      set((state) => {
        const maxZ = state.canvasItems.reduce(
          (max, item) => Math.max(max, item.zIndex),
          0
        );
        return {
          canvasItems: state.canvasItems.map((item) =>
            item.id === id ? { ...item, zIndex: maxZ + 1 } : item
          ),
        };
      });
    },

    tidyCanvasItems: (boardOriginX = 24) => {
      set((state) => {
        const placements = computeTidyPositions(state.canvasItems, boardOriginX);
        const byId = new Map(placements.map((p) => [p.id, p]));
        return {
          canvasItems: state.canvasItems.map((item) => {
            const next = byId.get(item.id);
            return next
              ? {
                  ...item,
                  x: next.x,
                  y: next.y,
                  rotation: next.rotation,
                  zIndex: next.zIndex,
                }
              : item;
          }),
        };
      });
    },

    clearJournalBadge: () => {
      set({ unreadJournalCount: 0 });
    },

    dismissToast: () => {
      set({ lastSavedToast: null });
    },

    setShowDesignKitPreview: (visible) => {
      set({ showDesignKitPreview: visible });
    },

    setShowDevTools: (visible) => {
      set({ showDevTools: visible });
    },

    resetStore: () => {
      demoTurnCursor = 0;
      exchangeCursor = 0;
      set(getInitialState());
    },
  }));
}

export const appStore = createAppStore();

export function useAppStore<T>(selector: (state: AppStore) => T): T {
  return useStore(appStore, selector);
}
