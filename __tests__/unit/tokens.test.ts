import { colors, radii, springs, themeTokens } from '../../src/theme/tokens';
import { fontFamilies, resolveFontFamily, typography } from '../../src/theme/typography';

describe('Deckoviz Design System Tokens', () => {
  it('defines light-mode porcelain, navy, and icy teal colors', () => {
    expect(colors.canvasBase).toBe('#F6F9FC');
    expect(colors.navyPrimary).toBe('#0C1F3F');
    expect(colors.tealGlow).toBe('#5CE1E6');
    expect(themeTokens.radii.card).toBe(radii.card);
    expect(themeTokens.radii.pill).toBe(999);
  });

  it('defines tactile and gentle spring physics', () => {
    expect(springs.tactile.damping).toBeGreaterThan(0);
    expect(springs.tactile.stiffness).toBeGreaterThan(springs.gentle.stiffness);
  });

  it('pairs geometric sans with editorial serif typography', () => {
    expect(typography.editorialTitle.fontFamily).toBe(fontFamilies.serifRegular);
    expect(typography.editorialQuote.fontFamily).toBe(fontFamilies.serifItalic);
    expect(typography.body.fontFamily).toBe(fontFamilies.sansRegular);
    expect(resolveFontFamily('serifRegular', true)).toBe(fontFamilies.serifRegular);
    expect(resolveFontFamily('serifRegular', false)).not.toBe(fontFamilies.serifRegular);
    expect(resolveFontFamily('sansRegular', false)).not.toBe(fontFamilies.sansRegular);
  });
});
