import {
  computeDrawerMetrics,
  getOrbTransformForProgress,
  getTranslateYForDetent,
  resolveNearestDetent,
  translateYToProgress,
} from '../../src/components/voice/drawerGeometry';

describe('drawerGeometry (Phase 4 Detent & Co-Pilot Physics)', () => {
  it('computes strictly ordered detent offsets across compact and tall viewports', () => {
    for (const height of [560, 720, 844]) {
      const metrics = computeDrawerMetrics(height, 24);
      expect(metrics.expandedY).toBe(0);
      expect(metrics.halfY).toBeGreaterThan(metrics.expandedY);
      expect(metrics.collapsedY).toBeGreaterThan(metrics.halfY);
      expect(metrics.drawerHeight).toBeGreaterThan(metrics.collapsedY);

      expect(getTranslateYForDetent('expanded', metrics)).toBe(metrics.expandedY);
      expect(getTranslateYForDetent('half', metrics)).toBe(metrics.halfY);
      expect(getTranslateYForDetent('collapsed', metrics)).toBe(metrics.collapsedY);
    }
  });

  it('resolves velocity-aware flicks and midpoint settles accurately', () => {
    const metrics = computeDrawerMetrics(720, 0);

    // Fast upward flick from collapsed stops at half if still below halfY
    expect(
      resolveNearestDetent(metrics.collapsedY - 30, -800, metrics, 'collapsed')
    ).toBe('half');

    // Fast upward flick past half reaches expanded
    expect(
      resolveNearestDetent(metrics.halfY - 20, -800, metrics, 'half')
    ).toBe('expanded');

    // Fast downward flick from expanded lands at half when above halfY
    expect(
      resolveNearestDetent(metrics.expandedY + 40, 800, metrics, 'expanded')
    ).toBe('half');

    // Slow release snaps to nearest detent
    expect(resolveNearestDetent(metrics.halfY + 15, 10, metrics, 'collapsed')).toBe(
      'half'
    );
    expect(
      resolveNearestDetent(metrics.collapsedY - 12, -10, metrics, 'collapsed')
    ).toBe('collapsed');
  });

  it('maps translateY <-> progress and scales/lifts orb cleanly in Co-Pilot mode', () => {
    const metrics = computeDrawerMetrics(720, 0);

    expect(translateYToProgress(metrics.collapsedY, metrics)).toBeCloseTo(0, 4);
    expect(translateYToProgress(metrics.halfY, metrics)).toBeCloseTo(1, 4);
    expect(translateYToProgress(metrics.expandedY, metrics)).toBeCloseTo(2, 4);

    // Clamps out-of-range inputs
    expect(translateYToProgress(metrics.collapsedY + 100, metrics)).toBe(0);
    expect(translateYToProgress(-50, metrics)).toBe(2);

    const atRest = getOrbTransformForProgress(0);
    const atHalf = getOrbTransformForProgress(1);
    const atExpanded = getOrbTransformForProgress(2);

    expect(atRest).toEqual({ scale: 1, translateY: 0, opacity: 1 });
    expect(atHalf.scale).toBeCloseTo(0.66, 2);
    expect(atHalf.translateY).toBeLessThan(0);
    expect(atHalf.opacity).toBe(1);
    expect(atExpanded.scale).toBeLessThan(atHalf.scale);
    expect(atExpanded.opacity).toBeLessThan(1);
  });
});
