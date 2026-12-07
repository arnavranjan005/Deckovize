import { CanvasCardTint, CanvasItem } from '../../types/app';

export const CANVAS_MIN_ZOOM = 0.6;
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

export function clampCardPosition(
  x: number,
  y: number,
  cardWidth = 244
): { x: number; y: number } {
  'worklet';
  const minX = 12;
  const minY = 12;
  const maxX = Math.max(minX, CANVAS_BOARD_WIDTH - cardWidth - 16);
  const maxY = Math.max(minY, CANVAS_BOARD_HEIGHT - 160);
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
  viewportHeight: number
): { x: number; y: number } {
  'worklet';
  const safeZoom = clampZoom(zoom);
  const scaledW = CANVAS_BOARD_WIDTH * safeZoom;
  const scaledH = CANVAS_BOARD_HEIGHT * safeZoom;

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

export function getCardSizeLabel(width: number): 'S' | 'M' | 'L' {
  if (width <= 215) return 'S';
  if (width >= 278) return 'L';
  return 'M';
}

function estimateCardHeight(item: CanvasItem): number {
  if (item.type === 'image') {
    return item.caption || item.content ? 226 : 184;
  }
  const lines = Math.max(2, Math.ceil((item.content?.length ?? 40) / 28));
  return Math.min(260, 88 + lines * 22);
}

/**
 * Computes clean, non-overlapping 2-column coordinates for all canvas cards.
 */
export function computeTidyPositions(
  items: CanvasItem[],
  boardOriginX = 24
): Array<{ id: string; x: number; y: number; rotation: number; zIndex: number }> {
  const columnWidth = 264;
  const columnGap = 20;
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
