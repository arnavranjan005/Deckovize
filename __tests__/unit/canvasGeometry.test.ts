import {
  CANVAS_MAX_ZOOM,
  CANVAS_MIN_ZOOM,
  clampBoardPan,
  clampCardPosition,
  clampZoom,
  computeBoardHeight,
  computeCardTransitionDelta,
  computeTidyPositions,
  cycleCardTint,
  cycleCardWidth,
  estimateCardHeight,
  estimateCompactCardRects,
  getCardSizeLabel,
  getCardSizeLayout,
  shouldContractFromPinch,
  shouldExpandFromPinch,
} from '../../src/components/journal/canvasGeometry';
import { CanvasItem } from '../../src/types/app';

describe('canvasGeometry (Phase 5 spatial canvas math)', () => {
  it('clamps zoom within CANVAS_MIN_ZOOM and CANVAS_MAX_ZOOM', () => {
    expect(clampZoom(0.2)).toBe(CANVAS_MIN_ZOOM);
    expect(clampZoom(1.25)).toBe(1.25);
    expect(clampZoom(4.5)).toBe(CANVAS_MAX_ZOOM);
    expect(clampZoom(Number.NaN)).toBe(1.0);
  });

  it('clamps card coordinates within board bounds accounting for card width', () => {
    expect(clampCardPosition(-40, -15, 244)).toEqual({ x: 12, y: 12 });
    const farRight = clampCardPosition(2000, 2000, 300);
    expect(farRight.x).toBeLessThanOrEqual(1200 - 300);
    expect(farRight.y).toBeLessThanOrEqual(1400 - 160);
  });

  it('clamps board pan offsets relative to zoom and viewport dimensions', () => {
    const pan = clampBoardPan(500, 500, 1.0, 390, 640);
    expect(pan.x).toBe(48);
    expect(pan.y).toBe(48);

    const farPan = clampBoardPan(-5000, -5000, 1.5, 390, 640);
    expect(farPan.x).toBeGreaterThanOrEqual(-1800);
    expect(farPan.y).toBeGreaterThanOrEqual(-2100);
  });

  it('cycles card tints and card width presets sequentially', () => {
    expect(cycleCardTint('porcelain')).toBe('navy');
    expect(cycleCardTint('navy')).toBe('teal');
    expect(cycleCardTint('teal')).toBe('porcelain');

    expect(cycleCardWidth(200)).toBe(244);
    expect(cycleCardWidth(244)).toBe(300);
    expect(cycleCardWidth(300)).toBe(200);

    expect(getCardSizeLabel(200)).toBe('S');
    expect(getCardSizeLabel(244)).toBe('M');
    expect(getCardSizeLabel(300)).toBe('L');

    expect(getCardSizeLayout(200)).toEqual({
      compactWidthPercent: '76%',
      compactWidthRatio: 0.76,
      imageHeight: 96,
      compactPadding: 12,
    });
    expect(getCardSizeLayout(244)).toEqual({
      compactWidthPercent: '88%',
      compactWidthRatio: 0.88,
      imageHeight: 132,
      compactPadding: 18,
    });
    expect(getCardSizeLayout(300)).toEqual({
      compactWidthPercent: '100%',
      compactWidthRatio: 1,
      imageHeight: 172,
      compactPadding: 22,
      compactMinHeight: 152,
    });
  });

  it('computes non-overlapping 2-column tidy positions with monotonic zIndex', () => {
    const items: CanvasItem[] = [
      {
        id: 'c1',
        type: 'quote',
        x: 500,
        y: 500,
        width: 244,
        rotation: 4,
        zIndex: 10,
        tint: 'teal',
        content: 'First quote',
        createdAt: '2026-12-07T00:00:00Z',
      },
      {
        id: 'c2',
        type: 'image',
        x: 510,
        y: 510,
        width: 244,
        rotation: -3,
        zIndex: 2,
        tint: 'porcelain',
        presetId: 'alabaster-arch',
        content: 'Second image',
        createdAt: '2026-12-07T00:01:00Z',
      },
      {
        id: 'c3',
        type: 'text',
        x: 515,
        y: 515,
        width: 244,
        rotation: 2,
        zIndex: 5,
        tint: 'navy',
        content: 'Third note',
        createdAt: '2026-12-07T00:02:00Z',
      },
    ];

    const placements = computeTidyPositions(items, 24);
    expect(placements).toHaveLength(3);
    expect(placements[0].x).toBe(24);
    expect(placements[1].x).toBeGreaterThanOrEqual(placements[0].x + 300);
    expect(placements[2].y).toBeGreaterThan(placements[0].y);
    expect(placements.map((p) => p.zIndex)).toEqual([1, 2, 3]);
  });

  it('spaces adjacent Tidy columns without overlap even for max-width 300px cards', () => {
    const wideItems: CanvasItem[] = [
      {
        id: 'w1',
        type: 'text',
        x: 0,
        y: 0,
        width: 300,
        rotation: 0,
        zIndex: 1,
        tint: 'porcelain',
        content: 'Wide card 1',
        createdAt: '2026-12-07T00:00:00Z',
      },
      {
        id: 'w2',
        type: 'text',
        x: 0,
        y: 0,
        width: 300,
        rotation: 0,
        zIndex: 2,
        tint: 'navy',
        content: 'Wide card 2',
        createdAt: '2026-12-07T00:01:00Z',
      },
    ];
    const placements = computeTidyPositions(wideItems, 24);
    expect(placements[1].x - placements[0].x).toBeGreaterThanOrEqual(324);
  });

  it('scales Tidy vertical spacing for unrestricted long notes without capping at 260px', () => {
    const longContent = 'A warm sunlit porcelain reflection '.repeat(12);
    const items: CanvasItem[] = [
      {
        id: 'long-1',
        type: 'text',
        x: 0,
        y: 0,
        width: 244,
        rotation: 0,
        zIndex: 1,
        tint: 'porcelain',
        content: longContent,
        createdAt: '2026-12-07T00:00:00Z',
      },
      ...Array.from({ length: 6 }, (_, idx) => ({
        id: `follow-${idx}`,
        type: 'text' as const,
        x: 0,
        y: 0,
        width: 244,
        rotation: 0,
        zIndex: idx + 2,
        tint: 'navy' as const,
        content: `Short card ${idx}`,
        createdAt: `2026-12-07T00:0${idx + 1}:00Z`,
      })),
    ];

    const longHeight = estimateCardHeight(items[0]);
    expect(longHeight).toBeGreaterThan(360);

    const placements = computeTidyPositions(items, 24);
    const col0Follower = placements.slice(1).find((p) => p.x === 24);
    expect(col0Follower).toBeDefined();
    expect(col0Follower!.y).toBeGreaterThanOrEqual(placements[0].y + longHeight);
    expect(computeBoardHeight(items)).toBeGreaterThanOrEqual(placements[0].y + longHeight);
  });

  it('estimates taller wrapping for 22px editorialQuote cards than body text cards of equal length', () => {
    const sample = 'Soft translucent alabaster and icy teal reflections across morning water '.repeat(3);
    const bodyCard: CanvasItem = {
      id: 'body-1',
      type: 'text',
      x: 0,
      y: 0,
      width: 244,
      rotation: 0,
      zIndex: 1,
      tint: 'porcelain',
      content: sample,
      createdAt: '2026-12-07T00:00:00Z',
    };
    const quoteCard: CanvasItem = {
      ...bodyCard,
      id: 'quote-1',
      type: 'quote',
      tint: 'teal',
    };

    expect(estimateCardHeight(quoteCard)).toBeGreaterThan(estimateCardHeight(bodyCard));
  });

  it('evaluates pinch thresholds for expanding and contracting mode', () => {
    expect(shouldExpandFromPinch(1.05)).toBe(false);
    expect(shouldExpandFromPinch(1.22)).toBe(true);
    expect(shouldContractFromPinch(0.9)).toBe(false);
    expect(shouldContractFromPinch(0.74)).toBe(true);
    expect(shouldContractFromPinch(clampZoom(1.0 * 0.74))).toBe(true);
  });

  it('expands board height dynamically for large card collections so pan reaches all cards', () => {
    const manyItems: CanvasItem[] = Array.from({ length: 22 }, (_, i) => ({
      id: `item-${i}`,
      type: 'text',
      x: 24 + (i % 2) * 284,
      y: 28 + Math.floor(i / 2) * 220,
      width: 244,
      rotation: 0,
      zIndex: i + 1,
      tint: 'porcelain',
      content: `Card ${i}`,
      createdAt: '2026-12-07T00:00:00Z',
    }));

    const boardHeight = computeBoardHeight(manyItems);
    expect(boardHeight).toBeGreaterThan(2400);

    const farPan = clampBoardPan(0, -3000, 1.0, 390, 640, boardHeight);
    expect(farPan.y).toBeLessThan(-1800);
  });

  it('estimates compact card rects and computes clamped Expand/Contract transition deltas', () => {
    const items: CanvasItem[] = [
      {
        id: 't1',
        type: 'quote',
        x: 24,
        y: 28,
        width: 244,
        rotation: -1.2,
        zIndex: 1,
        tint: 'teal',
        content: 'Morning sea-glass glow',
        createdAt: '2026-12-07T00:00:00Z',
      },
      {
        id: 't2',
        type: 'text',
        x: 296,
        y: 36,
        width: 244,
        rotation: 1.4,
        zIndex: 2,
        tint: 'porcelain',
        content: 'Porcelain plaster study',
        createdAt: '2026-12-07T00:01:00Z',
      },
    ];

    const compactRects = estimateCompactCardRects(items, 390, 20);
    expect(compactRects.t1.width).toBe(Math.round(350 * 0.88));
    expect(compactRects.t2.y).toBeGreaterThan(compactRects.t1.y);

    const expandDelta = computeCardTransitionDelta({
      item: items[1],
      toExpanded: true,
      fromRect: compactRects.t2,
      toRect: { x: 304, y: 88, width: 244, height: 160 },
      transitionKey: 1,
    });
    expect(expandDelta.fromRotation).toBe(0);
    expect(expandDelta.fromWidth).toBe(compactRects.t2.width);
    expect(expandDelta.dx).toBe(compactRects.t2.x - 304);

    const contractDelta = computeCardTransitionDelta({
      item: items[1],
      toExpanded: false,
      fromRect: { x: 304, y: 88, width: 244, height: 160 },
      toRect: compactRects.t2,
      transitionKey: 2,
    });
    expect(contractDelta.fromRotation).toBe(1.4);
    expect(contractDelta.fromWidth).toBe(244);

    const extremeDelta = computeCardTransitionDelta({
      item: items[0],
      toExpanded: true,
      fromRect: { x: -3000, y: 5000, width: 200, height: 140 },
      toRect: { x: 24, y: 28, width: 244, height: 160 },
      transitionKey: 3,
    });
    expect(extremeDelta.dx).toBe(-720);
    expect(extremeDelta.dy).toBe(720);
  });

  it('computeBoardFitTransform frames every card inside the viewport without zooming past 100%', () => {
    const { computeBoardFitTransform, estimateCardHeight } = require('../../src/components/journal/canvasGeometry');
    const { INITIAL_CANVAS_ITEMS } = require('../../src/data/seedContent');
    const vw = 374;
    const vh = 460;
    const fit = computeBoardFitTransform(INITIAL_CANVAS_ITEMS, vw, vh);
    expect(fit.zoom).toBeLessThanOrEqual(1);
    for (const item of INITIAL_CANVAS_ITEMS) {
      const left = fit.x + item.x * fit.zoom;
      const top = fit.y + item.y * fit.zoom;
      const right = left + item.width * fit.zoom;
      const bottom = top + estimateCardHeight(item) * fit.zoom;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(vw);
      expect(bottom).toBeLessThanOrEqual(vh);
    }

    // A single small card is never magnified beyond 100%
    const single = computeBoardFitTransform([INITIAL_CANVAS_ITEMS[0]], 2000, 2000);
    expect(single.zoom).toBe(1);
  });
});
