import { CanvasCardTint, CanvasItem } from '../../types/app';

export const CANVAS_MIN_ZOOM = 0.4;
export const CANVAS_MAX_ZOOM = 2.0;
export const CANVAS_DEFAULT_ZOOM = 1.0;
export const CANVAS_BOARD_WIDTH = 1200;
export const CANVAS_BOARD_HEIGHT = 1400;

export const CARD_WIDTH_PRESETS = [200, 244, 300] as const;
export const CARD_TINT_ORDER: readonly CanvasCardTint[] = ['porcelain', 'navy', 'teal'];

const EXPAND_PINCH_THRESHOLD = 1.18;
const CONTRACT_PINCH_THRESHOLD = 0.78;

export function clampZoom(scale: number): number {
  'worklet';
  if (!Number.isFinite(scale)) {
    return CANVAS_DEFAULT_ZOOM;
  }
  return Math.max(CANVAS_MIN_ZOOM, Math.min(CANVAS_MAX_ZOOM, scale));
}

function estimateWrappedLines(text: string, charsPerLine: number): number {
  const safeLimit = Math.max(8, charsPerLine);
  return text.split('\n').reduce((total, paragraph) => {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      return total + 1;
    }
    const words = trimmed.split(/\s+/);
    let lines = 1;
    let lineLen = 0;
    for (const word of words) {
      if (word.length > safeLimit) {
        if (lineLen > 0) {
          lines += 1;
          lineLen = 0;
        }
        const extraLines = Math.floor((word.length - 1) / safeLimit);
        lines += extraLines;
        lineLen = word.length - extraLines * safeLimit;
        continue;
      }
      const needed = lineLen === 0 ? word.length : word.length + 1;
      if (lineLen + needed > safeLimit) {
        lines += 1;
        lineLen = word.length;
      } else {
        lineLen += needed;
      }
    }
    return total + lines;
  }, 0);
}

export function estimateCardHeight(item: CanvasItem): number {
  const text =
    item.type === 'image'
      ? (item.caption ?? item.content ?? '')
      : (item.content ?? '');
  const avgCharWidth =
    item.type === 'quote' ? 12.5 : item.type === 'image' ? 7.5 : 8.5;
  const charsPerLine = Math.max(10, Math.floor((item.width - 36) / avgCharWidth));
  const lines = estimateWrappedLines(text, charsPerLine);
  const lineHeight = item.type === 'quote' ? 30 : item.type === 'image' ? 20 : 22;
  const textHeight = Math.max(2, lines) * lineHeight;

  if (item.type === 'image') {
    const { imageHeight } = getCardSizeLayout(item.width);
    return 92 + imageHeight + textHeight;
  }
  return 104 + textHeight;
}

export function computeBoardHeight(items: CanvasItem[]): number {
  const maxBottom = items.reduce((max, item) => {
    return Math.max(max, item.y + estimateCardHeight(item));
  }, 0);
  return Math.max(CANVAS_BOARD_HEIGHT, Math.ceil(maxBottom + 240));
}

export function clampCardPosition(
  x: number,
  y: number,
  cardWidth = 244,
  boardHeight = CANVAS_BOARD_HEIGHT
): { x: number; y: number } {
  'worklet';
  const minX = 12;
  const minY = 12;
  const safeBoardHeight = Math.max(CANVAS_BOARD_HEIGHT, boardHeight);
  const maxX = Math.max(minX, CANVAS_BOARD_WIDTH - cardWidth - 16);
  const maxY = Math.max(minY, safeBoardHeight - 160);
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, x))),
    y: Math.round(Math.max(minY, Math.min(maxY, y))),
  };
}

export function clampBoardPan(
  tx: number,
  ty: number,
  zoom: number,
  viewportWidth: number,
  viewportHeight: number,
  boardHeight = CANVAS_BOARD_HEIGHT
): { x: number; y: number } {
  'worklet';
  const safeZoom = clampZoom(zoom);
  const safeBoardHeight = Math.max(CANVAS_BOARD_HEIGHT, boardHeight);
  const scaledW = CANVAS_BOARD_WIDTH * safeZoom;
  const scaledH = safeBoardHeight * safeZoom;

  const minX = Math.min(0, viewportWidth - scaledW - 32);
  const minY = Math.min(0, viewportHeight - scaledH - 32);
  const maxX = 48;
  const maxY = 48;

  return {
    x: Math.max(minX, Math.min(maxX, tx)),
    y: Math.max(minY, Math.min(maxY, ty)),
  };
}

export function cycleCardTint(current: CanvasCardTint): CanvasCardTint {
  const idx = CARD_TINT_ORDER.indexOf(current);
  return CARD_TINT_ORDER[(idx + 1) % CARD_TINT_ORDER.length];
}

export function cycleCardWidth(current: number): number {
  const idx = CARD_WIDTH_PRESETS.findIndex((preset) => Math.abs(preset - current) <= 12);
  if (idx === -1) {
    return CARD_WIDTH_PRESETS[1];
  }
  return CARD_WIDTH_PRESETS[(idx + 1) % CARD_WIDTH_PRESETS.length];
}

export type CardSizeLabel = 'S' | 'M' | 'L';

export interface CardSizeLayout {
  compactWidthPercent: `${number}%`;
  compactWidthRatio: number;
  imageHeight: number;
  compactPadding: number;
  compactMinHeight?: number;
}

export const CARD_SIZE_LAYOUTS: Record<CardSizeLabel, CardSizeLayout> = {
  S: {
    compactWidthPercent: '76%',
    compactWidthRatio: 0.76,
    imageHeight: 96,
    compactPadding: 12,
  },
  M: {
    compactWidthPercent: '88%',
    compactWidthRatio: 0.88,
    imageHeight: 132,
    compactPadding: 18,
  },
  L: {
    compactWidthPercent: '100%',
    compactWidthRatio: 1,
    imageHeight: 172,
    compactPadding: 22,
    compactMinHeight: 152,
  },
};

export function getCardSizeLabel(width: number): CardSizeLabel {
  if (width <= 215) return 'S';
  if (width >= 278) return 'L';
  return 'M';
}

export function getCardSizeLayout(width: number): CardSizeLayout {
  return CARD_SIZE_LAYOUTS[getCardSizeLabel(width)];
}

/**
 * Computes clean, non-overlapping 2-column coordinates for all canvas cards.
 */
export function computeTidyPositions(
  items: CanvasItem[],
  boardOriginX = 24
): Array<{ id: string; x: number; y: number; rotation: number; zIndex: number }> {
  const maxPresetWidth = CARD_WIDTH_PRESETS[CARD_WIDTH_PRESETS.length - 1];
  const columnWidth = Math.max(
    maxPresetWidth,
    ...items.map((item) => item.width)
  );
  const columnGap = 24;
  const rowGap = 22;
  const colHeights = [28, 28];

  return items.map((item, index) => {
    const col = colHeights[0] <= colHeights[1] ? 0 : 1;
    const x = boardOriginX + col * (columnWidth + columnGap);
    const y = colHeights[col];
    const estimatedHeight = estimateCardHeight(item);
    colHeights[col] += estimatedHeight + rowGap;

    return {
      id: item.id,
      x,
      y,
      rotation: index % 2 === 0 ? -0.6 : 0.6,
      zIndex: index + 1,
    };
  });
}

export function shouldExpandFromPinch(scale: number): boolean {
  'worklet';
  return scale >= EXPAND_PINCH_THRESHOLD;
}

export function shouldContractFromPinch(scale: number): boolean {
  'worklet';
  return scale <= CONTRACT_PINCH_THRESHOLD;
}

export interface CardRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CardTransitionDelta {
  dx: number;
  dy: number;
  fromWidth: number;
  fromRotation: number;
  transitionKey: number;
}

const COMPACT_HEADER_ESTIMATE = 112;
const COMPACT_CARD_GAP = 14;

/**
 * Estimates compact vertical stack rects relative to the Journal viewport
 * when exact DOM/native layout measurements aren't available yet.
 */
export function estimateCompactCardRects(
  items: CanvasItem[],
  viewportWidth: number,
  horizontalPadding = 20
): Record<string, CardRect> {
  const maxCompactWidth = Math.max(240, viewportWidth - horizontalPadding * 2);
  let cursorY = COMPACT_HEADER_ESTIMATE;
  const rects: Record<string, CardRect> = {};

  for (const item of items) {
    const layout = getCardSizeLayout(item.width);
    const width = Math.round(maxCompactWidth * layout.compactWidthRatio);
    const x = Math.round((viewportWidth - width) / 2);
    const height = estimateCardHeight({ ...item, width });
    rects[item.id] = { x, y: cursorY, width, height };
    cursorY += height + COMPACT_CARD_GAP;
  }

  return rects;
}

function clampDelta(value: number, limit = 720): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-limit, Math.min(limit, Math.round(value)));
}

/**
 * Computes the starting transform delta for a card entering either Expanded
 * Spatial Canvas or Compact Daily Pad from its previous screen-space rect.
 */
export function computeCardTransitionDelta(params: {
  item: CanvasItem;
  toExpanded: boolean;
  fromRect: CardRect;
  toRect: CardRect;
  transitionKey: number;
}): CardTransitionDelta {
  const { item, toExpanded, fromRect, toRect, transitionKey } = params;

  return {
    dx: clampDelta(fromRect.x - toRect.x),
    dy: clampDelta(fromRect.y - toRect.y),
    fromWidth: Math.max(140, Math.round(fromRect.width)),
    fromRotation: toExpanded ? 0 : item.rotation,
    transitionKey,
  };
}

export interface BoardFitTransform {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Computes a top-left-origin board transform that frames every card inside the
 * given viewport (with padding), never zooming in past 100%. Used when the
 * journal expands so the whole board is visible as an overview first.
 */
export function computeBoardFitTransform(
  items: readonly CanvasItem[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 20
): BoardFitTransform {
  if (items.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0, zoom: CANVAS_DEFAULT_ZOOM };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const item of items) {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.y);
    maxX = Math.max(maxX, item.x + item.width);
    maxY = Math.max(maxY, item.y + estimateCardHeight(item));
  }
  const boundsW = Math.max(1, maxX - minX);
  const boundsH = Math.max(1, maxY - minY);
  const zoom = clampZoom(
    Math.min(
      CANVAS_DEFAULT_ZOOM,
      (viewportWidth - padding * 2) / boundsW,
      (viewportHeight - padding * 2) / boundsH
    )
  );
  const x = (viewportWidth - boundsW * zoom) / 2 - minX * zoom;
  const fittedH = boundsH * zoom;
  const y =
    fittedH < viewportHeight - padding * 2
      ? (viewportHeight - fittedH) / 2 - minY * zoom
      : padding - minY * zoom;
  return { x: Math.round(x), y: Math.round(y), zoom };
}
