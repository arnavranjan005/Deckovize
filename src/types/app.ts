export type AppTab = 'voice' | 'journal';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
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
  imageUri?: string;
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

export interface AppState {
  activeTab: AppTab;
  voiceState: VoiceState;
  conversationTurns: ConversationTurn[];
  scratchNotes: ScratchNote[];
  canvasItems: CanvasItem[];
  unreadJournalCount: number;
  lastSavedToast: ToastNotice | null;
  showDesignKitPreview: boolean;
}

export interface AppActions {
  setActiveTab: (tab: AppTab) => void;
  setVoiceState: (state: VoiceState) => void;
  cycleVoiceState: () => VoiceState;
  addConversationTurn: (role: 'user' | 'assistant', text: string) => ConversationTurn | null;
  advanceConversationTurn: () => ConversationTurn;
  addScratchNote: (text: string, pinnedItemId?: string) => ScratchNote | null;
  saveSnippetToJournal: (text: string, options?: SaveSnippetOptions) => CanvasItem | null;
  pinNoteToJournal: (
    text: string,
    options?: SaveSnippetOptions
  ) => { note: ScratchNote; item: CanvasItem } | null;
  updateCanvasItem: (id: string, patch: Partial<CanvasItem>) => void;
  bringCanvasItemToFront: (id: string) => void;
  clearJournalBadge: () => void;
  dismissToast: () => void;
  setShowDesignKitPreview: (visible: boolean) => void;
  resetStore: () => void;
}

export type AppStore = AppState & AppActions;
