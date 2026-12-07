import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { GlassSurface } from '../components/ui/GlassSurface';
import { TactileButton } from '../components/ui/TactileButton';
import { useAppStore } from '../store/appStore';

const SWATCHES = [
  { name: 'Porcelain', hex: colors.canvasBase },
  { name: 'Alabaster', hex: colors.canvasElevated },
  { name: 'Core Navy', hex: colors.navyPrimary },
  { name: 'Deep Navy', hex: colors.navySecondary },
  { name: 'Icy Teal', hex: colors.tealGlow },
  { name: 'Coastal Teal', hex: colors.tealDeep },
];

export const DesignSystemPreviewScreen: React.FC = () => {
  const setShowDesignKitPreview = useAppStore((s) => s.setShowDesignKitPreview);

  return (
    <ScrollView
      testID="design-system-preview"
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text style={[typography.label, styles.kicker]}>Phase 1 UI Kit</Text>
          <Text style={[typography.editorialTitle, styles.title]}>
            Light Glassmorphism
          </Text>
        </View>
        <TactileButton
          testID="close-ui-kit-button"
          label="Back"
          variant="glass"
          onPress={() => setShowDesignKitPreview(false)}
        />
      </View>

      <GlassSurface variant="elevated" style={styles.sectionCard} contentStyle={styles.sectionInner}>
        <Text style={[typography.label, styles.sectionLabel]}>Palette Tokens</Text>
        <View style={styles.swatchGrid}>
          {SWATCHES.map((swatch) => (
            <View key={swatch.name} style={styles.swatchItem}>
              <View style={[styles.swatchDot, { backgroundColor: swatch.hex }]} />
              <Text style={[typography.caption, styles.swatchName]}>{swatch.name}</Text>
            </View>
          ))}
        </View>
      </GlassSurface>

      <GlassSurface variant="default" style={styles.sectionCard} contentStyle={styles.sectionInner}>
        <Text style={[typography.label, styles.sectionLabel]}>Typography Hierarchy</Text>
        <Text style={[typography.editorialQuote, styles.quoteText]}>
          “Soft morning light anchored in midnight navy and icy teal.”
        </Text>
        <Text style={[typography.heading, styles.navyText]}>
          Plus Jakarta Sans — Interface Heading
        </Text>
        <Text style={[typography.body, styles.mutedText]}>
          Warm alabaster glass surfaces preserve clarity and depth across tactile gestures.
        </Text>
      </GlassSurface>

      <GlassSurface variant="navyTint" style={styles.sectionCard} contentStyle={styles.sectionInner}>
        <Text style={[typography.label, styles.sectionLabel]}>Glass Surface Variants</Text>
        <View style={styles.variantRow}>
          <GlassSurface variant="tealWash" borderRadius={radii.chip} style={styles.miniGlass} contentStyle={styles.miniGlassInner}>
            <Text style={[typography.caption, styles.navyText]}>Teal Wash</Text>
          </GlassSurface>
          <GlassSurface variant="elevated" borderRadius={radii.chip} style={styles.miniGlass} contentStyle={styles.miniGlassInner}>
            <Text style={[typography.caption, styles.navyText]}>Elevated</Text>
          </GlassSurface>
        </View>
      </GlassSurface>

      <GlassSurface variant="tealWash" style={styles.sectionCard} contentStyle={styles.sectionInner}>
        <Text style={[typography.label, styles.sectionLabel]}>Tactile Buttons</Text>
        <View style={styles.buttonStack}>
          <TactileButton testID="kit-btn-navy" label="Primary Navy Action" variant="navy" />
          <TactileButton testID="kit-btn-glass" label="Frosted Glass Action" variant="glass" />
          <TactileButton testID="kit-btn-teal" label="Icy Teal Quick Chip" variant="tealChip" />
        </View>
      </GlassSurface>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerCopy: {
    flex: 1,
  },
  kicker: {
    color: colors.tealDeep,
    marginBottom: 4,
  },
  title: {
    color: colors.navyPrimary,
  },
  sectionCard: {
    width: '100%',
  },
  sectionInner: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionLabel: {
    color: colors.navyMuted,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  swatchItem: {
    width: '28%',
    alignItems: 'center',
    gap: 6,
  },
  swatchDot: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
  },
  swatchName: {
    color: colors.navyPrimary,
    textAlign: 'center',
  },
  quoteText: {
    color: colors.navyPrimary,
    marginVertical: spacing.xs,
  },
  navyText: {
    color: colors.navyPrimary,
  },
  mutedText: {
    color: colors.navyMuted,
  },
  variantRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  miniGlass: {
    flex: 1,
  },
  miniGlassInner: {
    padding: spacing.md,
    alignItems: 'center',
  },
  buttonStack: {
    gap: spacing.sm,
  },
});
