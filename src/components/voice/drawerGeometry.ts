export type DrawerDetent = 'collapsed' | 'half' | 'expanded';

export const DETENT_PROGRESS: Record<DrawerDetent, number> = {
  collapsed: 0,
  half: 1,
  expanded: 2,
};

export interface DrawerMetrics {
  stageHeight: number;
  drawerHeight: number;
  collapsedY: number;
  halfY: number;
  expandedY: number;
}

export interface OrbTransformState {
  scale: number;
  translateY: number;
  opacity: number;
}

const MIN_COLLAPSED_PEEK = 90;
const FLICK_VELOCITY_THRESHOLD = 460;

/**
 * Computes responsive Y-offsets (translateY from expanded resting position 0)
 * for the 3 CaptureDrawer detents based on the available Voice stage height.
 */
export function computeDrawerMetrics(
  stageHeight: number,
  bottomInset = 0
): DrawerMetrics {
  'worklet';
  const safeHeight = Math.max(360, Math.round(stageHeight));
  const drawerHeight = Math.max(320, Math.round(safeHeight * 0.85));
  const halfVisible = Math.max(245, Math.round(safeHeight * 0.5));
  const collapsedPeek = MIN_COLLAPSED_PEEK + Math.min(bottomInset, 16);

  const expandedY = 0;
  const halfY = Math.max(60, drawerHeight - halfVisible);
  const collapsedY = Math.max(halfY + 72, drawerHeight - collapsedPeek);

  return {
    stageHeight: safeHeight,
    drawerHeight,
    collapsedY,
    halfY,
    expandedY,
  };
}

export function getTranslateYForDetent(
  detent: DrawerDetent,
  metrics: DrawerMetrics
): number {
  'worklet';
  switch (detent) {
    case 'expanded':
      return metrics.expandedY;
    case 'half':
      return metrics.halfY;
    case 'collapsed':
    default:
      return metrics.collapsedY;
  }
}

/**
 * Resolves the target detent after a pan gesture ends, accounting for both
 * current Y position and vertical release velocity (flick up/down).
 */
export function resolveNearestDetent(
  currentY: number,
  velocityY: number,
  metrics: DrawerMetrics,
  startDetent: DrawerDetent = 'collapsed'
): DrawerDetent {
  'worklet';
  if (velocityY < -FLICK_VELOCITY_THRESHOLD) {
    if (startDetent === 'collapsed' && currentY > metrics.halfY) {
      return 'half';
    }
    return 'expanded';
  }

  if (velocityY > FLICK_VELOCITY_THRESHOLD) {
    if (startDetent === 'expanded' && currentY < metrics.halfY) {
      return 'half';
    }
    return 'collapsed';
  }

  const distExpanded = Math.abs(currentY - metrics.expandedY);
  const distHalf = Math.abs(currentY - metrics.halfY);
  const distCollapsed = Math.abs(currentY - metrics.collapsedY);

  if (distExpanded <= distHalf && distExpanded <= distCollapsed) {
    return 'expanded';
  }
  if (distHalf <= distCollapsed) {
    return 'half';
  }
  return 'collapsed';
}

export interface OrbDrawerLayout {
  /** Upward shift (px, positive) of the orb at the half detent. */
  halfLift: number;
  /** Upward shift (px, positive) of the orb at the expanded detent. */
  expandedLift: number;
  halfScale: number;
  expandedScale: number;
  expandedOpacity: number;
}

export const DEFAULT_ORB_DRAWER_LAYOUT: OrbDrawerLayout = {
  halfLift: 34,
  expandedLift: 64,
  halfScale: 0.66,
  expandedScale: 0.52,
  expandedOpacity: 0.35,
};

/**
 * Maps drawerProgress (0 = collapsed, 1 = half, 2 = expanded) to the living
 * orb's scale, vertical lift, and opacity so Co-Pilot mode cleanly shares space.
 * Pass a layout computed from the real stage geometry to land the orb in the
 * free band above the sheet at each detent.
 */
export function getOrbTransformForProgress(
  progress: number,
  layout: OrbDrawerLayout = DEFAULT_ORB_DRAWER_LAYOUT
): OrbTransformState {
  'worklet';
  const clamped = Math.max(0, Math.min(2, progress));

  if (clamped <= 1) {
    return {
      scale: 1 - clamped * (1 - layout.halfScale),
      translateY: clamped === 0 ? 0 : -clamped * layout.halfLift,
      opacity: 1,
    };
  }

  const t = clamped - 1;
  return {
    scale: layout.halfScale + t * (layout.expandedScale - layout.halfScale),
    translateY: -layout.halfLift - t * (layout.expandedLift - layout.halfLift),
    opacity: 1 - t * (1 - layout.expandedOpacity),
  };
}

/**
 * Converts a continuous translateY value into clamped drawerProgress (0..2).
 */
export function translateYToProgress(
  translateY: number,
  metrics: DrawerMetrics
): number {
  'worklet';
  if (translateY >= metrics.collapsedY) {
    return 0;
  }
  if (translateY <= metrics.expandedY) {
    return 2;
  }
  if (translateY >= metrics.halfY) {
    const span = Math.max(1, metrics.collapsedY - metrics.halfY);
    return (metrics.collapsedY - translateY) / span;
  }
  const span = Math.max(1, metrics.halfY - metrics.expandedY);
  return 1 + (metrics.halfY - translateY) / span;
}
