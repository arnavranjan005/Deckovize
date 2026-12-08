export type AppTab = 'voice' | 'journal';

export type JournalMode = 'compact' | 'expanded';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface ConversationExchange {
  userText: string;
  assistantText: string;
}

export interface ScratchNote {
  id: string;
  text: string;
  createdAt: string;
  pinnedItemId?: string;
}

export type CanvasItemType = 'text' | 'image' | 'quote';
export type CanvasCardTint = 'porcelain' | 'navy' | 'teal';

export interface CanvasItem {
  id: string;
  type: CanvasItemType;
  x: number;
  y: number;
  width: number;
  rotation: number;
  zIndex: number;
  tint: CanvasCardTint;
  content: string;
  caption?: string;
  imageUri?: string;
  presetId?: string;
  sourceTurnId?: string;
  createdAt: string;
}

export interface ToastNotice {
  id: string;
  message: string;
}

export interface SaveSnippetOptions {
  type?: CanvasItemType;
  tint?: CanvasCardTint;
  sourceTurnId?: string;
}

export interface CreateCanvasCardInput {
  type?: CanvasItemType;
  tint?: CanvasCardTint;
  content: string;
  caption?: string;
  imageUri?: string;
  presetId?: string;
  width?: number;
  x?: number;
  y?: number;
}

export interface AppState {
  activeTab: AppTab;
  journalMode: JournalMode;
  voiceState: VoiceState;
  conversationTurns: ConversationTurn[];
  scratchNotes: ScratchNote[];
  canvasItems: CanvasItem[];
  unreadJournalCount: number;
  lastSavedToast: ToastNotice | null;
  showDesignKitPreview: boolean;
  /** Demo/dev affordances (UI Kit, manual orb states). Hidden by default. */
  showDevTools: boolean;
}

export interface AppActions {
  setActiveTab: (tab: AppTab) => void;
  setJournalMode: (mode: JournalMode) => void;
  toggleJournalMode: () => JournalMode;
  setVoiceState: (state: VoiceState) => void;
  cycleVoiceState: () => VoiceState;
  addConversationTurn: (role: 'user' | 'assistant', text: string) => ConversationTurn | null;
  advanceConversationTurn: () => ConversationTurn;
  consumeNextExchange: () => ConversationExchange;
  addScratchNote: (text: string, pinnedItemId?: string) => ScratchNote | null;
  updateScratchNote: (id: string, text: string) => void;
  removeScratchNote: (id: string) => void;
  promoteScratchNoteToJournal: (id: string, options?: SaveSnippetOptions) => CanvasItem | null;
  saveSnippetToJournal: (text: string, options?: SaveSnippetOptions) => CanvasItem | null;
  pinNoteToJournal: (
    text: string,
    options?: SaveSnippetOptions
  ) => { note: ScratchNote; item: CanvasItem } | null;
  addCanvasCard: (input: CreateCanvasCardInput) => CanvasItem | null;
  updateCanvasItem: (id: string, patch: Partial<CanvasItem>) => void;
  removeCanvasItem: (id: string) => void;
  bringCanvasItemToFront: (id: string) => void;
  tidyCanvasItems: (boardOriginX?: number) => void;
  clearJournalBadge: () => void;
  dismissToast: () => void;
  setShowDesignKitPreview: (visible: boolean) => void;
  setShowDevTools: (visible: boolean) => void;
  resetStore: () => void;
}

export type AppStore = AppState & AppActions;
