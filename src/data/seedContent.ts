import { CanvasItem, ConversationExchange, ConversationTurn } from '../types/app';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/**
 * Formats a warm editorial header label for the Compact Daily Pad.
 */
export function formatJournalDateLabel(date: Date = new Date()): string {
  const weekday = WEEKDAYS[date.getDay()] ?? 'Daily';
  return `${weekday} Reflection · Living Board`;
}

export const SCRIPTED_DEMO_TURNS: ReadonlyArray<{
  role: 'user' | 'assistant';
  text: string;
}> = [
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

export const CONVERSATION_EXCHANGES: ReadonlyArray<ConversationExchange> = [
  {
    userText: 'Settle the room into a late-afternoon coastal studio mood.',
    assistantText:
      'Softening the room glow to translucent porcelain with a gentle sea-glass rim along the wall.',
  },
  {
    userText: 'Can you add a quiet creative prompt for tonight’s journal?',
    assistantText:
      'Prompt ready: “What texture or light from today felt most worth keeping?”',
  },
  {
    userText: 'Pair that with deep navy contrast so the white plaster still pops.',
    assistantText:
      'Anchored the edges in midnight navy while keeping the center light airy and unhurried.',
  },
  {
    userText: 'Save that feeling as something calm before I wind down.',
    assistantText:
      'Holding a steady sea-glass cadence—tap Capture anytime to pin this mood to your board.',
  },
];

/**
 * Warm 3-turn Deckoviz-inspired conversation seeded on first launch.
 */
export const INITIAL_CONVERSATION_TURNS: readonly ConversationTurn[] = [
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

/**
 * Curated first-launch Journal cards: editorial voice insight, 2 moodboard images,
 * a morning tactile note, and an evening lighting cadence reflection.
 */
export const INITIAL_CANVAS_ITEMS: readonly CanvasItem[] = [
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
    x: 296,
    y: 32,
    width: 244,
    rotation: 1.4,
    zIndex: 5,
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
    y: 306,
    width: 236,
    rotation: 1.0,
    zIndex: 2,
    tint: 'porcelain',
    content: 'Morning note: pair linen textures with matte navy ceramics and frosted glass.',
    createdAt: '2026-12-06T09:05:00.000Z',
  },
  {
    id: 'card-seed-moodboard-horizon',
    type: 'image',
    x: 296,
    y: 348,
    width: 244,
    rotation: -1.0,
    zIndex: 4,
    tint: 'teal',
    presetId: 'seaglass-horizon',
    content: 'Sea-Glass Horizon',
    caption: 'Translucent coastal mist anchored by midnight navy ripples',
    createdAt: '2026-12-06T09:12:00.000Z',
  },
  {
    id: 'card-seed-reflection',
    type: 'text',
    x: 28,
    y: 522,
    width: 236,
    rotation: -0.7,
    zIndex: 3,
    tint: 'navy',
    content: 'Evening cadence: lower brightness 20%, shift ambient halo toward sea-glass teal.',
    createdAt: '2026-12-06T09:10:00.000Z',
  },
];
