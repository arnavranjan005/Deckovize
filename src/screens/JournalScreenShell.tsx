import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { GlassSurface, GlassVariant } from '../components/ui/GlassSurface';
import { useAppStore } from '../store/appStore';
import { CanvasCardTint } from '../types/app';

const TINT_TO_GLASS: Record<CanvasCardTint, GlassVariant> = {
  porcelain: 'elevated',
  navy: 'navyTint',
  teal: 'tealWash',
};

export const JournalScreenShell: React.FC = () => {
  const canvasItems = useAppStore((s) => s.canvasItems);

  return (
    <ScrollView
      testID="journal-screen-shell"
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[typography.editorialDate, styles.dateLabel]}>
          Sunday Reflection · Living Board
        </Text>
        <Text style={[typography.editorialTitle, styles.title]}>
          Multimodal Journal
        </Text>
        <Text style={[typography.caption, styles.subtitle]}>
          {canvasItems.length} curated cards & pinned voice insights
        </Text>
      </View>

      <View style={styles.cardsStack}>
        {canvasItems.map((item) => (
          <GlassSurface
            key={item.id}
            testID={`journal-card-${item.id}`}
            variant={TINT_TO_GLASS[item.tint]}
            style={styles.card}
            contentStyle={styles.cardInner}
          >
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.typeChip,
                  item.type === 'quote' && styles.quoteChip,
                ]}
              >
                <Text style={[typography.label, styles.chipText]}>
                  {item.type === 'quote' ? 'Voice Insight' : 'Journal Note'}
                </Text>
              </View>
              <Text style={[typography.caption, styles.zIndexMeta]}>
                z:{item.zIndex}
              </Text>
            </View>
            <Text
              style={[
                item.type === 'quote' ? typography.editorialQuote : typography.body,
                styles.cardBody,
              ]}
            >
              {item.content}
            </Text>
          </GlassSurface>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  header: {
    gap: 4,
    paddingVertical: spacing.xs,
  },
  dateLabel: {
    color: colors.tealDeep,
  },
  title: {
    color: colors.navyPrimary,
  },
  subtitle: {
    color: colors.navyMuted,
  },
  cardsStack: {
    gap: spacing.md,
  },
  card: {
    width: '100%',
  },
  cardInner: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
  },
  quoteChip: {
    backgroundColor: colors.tealWash,
    borderWidth: 1,
    borderColor: 'rgba(43, 184, 196, 0.35)',
  },
  chipText: {
    color: colors.navyPrimary,
    fontSize: 10,
  },
  zIndexMeta: {
    color: colors.navyMuted,
  },
  cardBody: {
    color: colors.navyPrimary,
  },
});
