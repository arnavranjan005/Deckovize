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

const VOICE_STATE_ORDER: VoiceState[] = ['idle', 'listening', 'thinking', 'speaking'];

const SCRIPTED_DEMO_TURNS: Array<{ role: 'user' | 'assistant'; text: string }> = [
  {
    role: 'assistant',
    text: 'Softening the room glow to translucent porcelain with a gentle sea-glass rim along the wall.',
  },
  {
    role: 'assistant',
    text: 'Would you like to pair tonight’s palette with a quiet ambient rain cadence and an editorial prompt?',
  },
  {
    role: 'assistant',
    text: 'Pinned that mood: pale alabaster light anchored in deep midnight navy and a quiet coastal glow.',
  },
];

let demoTurnCursor = 0;

const INITIAL_CONVERSATION_TURNS: ConversationTurn[] = [
  {
    id: 'turn-seed-1',
    role: 'assistant',
    text: 'Good evening. Shall we tune the room toward soft morning mist or warm architectural amber?',
    createdAt: '2026-12-06T09:00:00.000Z',
  },
  {
    id: 'turn-seed-2',
    role: 'user',
    text: 'Keep it calm and airy—like porcelain light with icy teal reflections.',
    createdAt: '2026-12-06T09:00:18.000Z',
  },
  {
    id: 'turn-seed-3',
    role: 'assistant',
    text: 'Pinned that mood: pale alabaster light anchored in deep midnight navy and a quiet coastal glow.',
    createdAt: '2026-12-06T09:00:32.000Z',
  },
];

const INITIAL_CANVAS_ITEMS: CanvasItem[] = [
  {
    id: 'card-seed-quote',
    type: 'quote',
    x: 24,
    y: 28,
    width: 240,
    rotation: -1.2,
    zIndex: 1,
    tint: 'teal',
    content: '“Let the living room breathe like morning light over still water.”',
    sourceTurnId: 'turn-seed-3',
    createdAt: '2026-12-06T09:01:00.000Z',
  },
  {
    id: 'card-seed-moodboard',
    type: 'image',
    x: 292,
    y: 32,
    width: 244,
    rotation: 1.4,
    zIndex: 4,
    tint: 'porcelain',
    presetId: 'alabaster-arch',
    content: 'Alabaster Archway',
    caption: 'Sunlit plaster & sea-glass rim through arched threshold',
    createdAt: '2026-12-06T09:14:00.000Z',
  },
  {
    id: 'card-seed-note',
    type: 'text',
    x: 28,
    y: 256,
    width: 230,
    rotation: 1.1,
    zIndex: 2,
    tint: 'porcelain',
    content: 'Pair linen textures with matte navy ceramics and frosted glass.',
    createdAt: '2026-12-06T09:05:00.000Z',
  },
  {
    id: 'card-seed-reflection',
    type: 'text',
    x: 296,
    y: 292,
    width: 236,
    rotation: -0.8,
    zIndex: 3,
    tint: 'navy',
    content: 'Evening cadence: lower brightness 20%, shift ambient halo toward sea-glass teal.',
    createdAt: '2026-12-06T09:10:00.000Z',
  },
];

let idSequence = 100;
function nextId(prefix: string): string {
  idSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSequence}`;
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

    resetStore: () => {
      set(getInitialState());
    },
  }));
}

export const appStore = createAppStore();

export function useAppStore<T>(selector: (state: AppStore) => T): T {
  return useStore(appStore, selector);
}
