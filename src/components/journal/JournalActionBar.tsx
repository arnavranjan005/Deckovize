import React from 'react';
import { StyleSheet, View } from 'react-native';
import { JournalMode } from '../../types/app';
import { radii, shadows, spacing } from '../../theme/tokens';
import { GlassSurface } from '../ui/GlassSurface';
import { TactileButton } from '../ui/TactileButton';

export interface JournalActionBarProps {
  journalMode: JournalMode;
  onAddNote: () => void;
  onAddImage: () => void;
  onToggleMode: () => void;
  onTidyLayout: () => void;
}

export const JournalActionBar: React.FC<JournalActionBarProps> = ({
  journalMode,
  onAddNote,
  onAddImage,
  onToggleMode,
  onTidyLayout,
}) => {
  const isExpanded = journalMode === 'expanded';

  return (
    <View testID="journal-action-bar-wrap" style={styles.wrapper} pointerEvents="box-none">
      <GlassSurface
        testID="journal-action-bar"
        variant="elevated"
        borderRadius={radii.pill}
        style={[styles.bar, shadows.floating]}
        contentStyle={styles.barInner}
      >
        <TactileButton
          testID="journal-add-note-button"
          label="+ Note"
          variant="glass"
          onPress={onAddNote}
          style={styles.compactButton}
          textStyle={styles.compactButtonText}
        />

        <TactileButton
          testID="journal-add-image-button"
          label="+ Image"
          variant="glass"
          onPress={onAddImage}
          style={styles.compactButton}
          textStyle={styles.compactButtonText}
        />

        <TactileButton
          testID="journal-toggle-mode-button"
          label={isExpanded ? 'Contract' : 'Expand'}
          variant={isExpanded ? 'tealChip' : 'navy'}
          onPress={onToggleMode}
          style={styles.compactButton}
          textStyle={styles.compactButtonText}
        />

        {isExpanded ? (
          <TactileButton
            testID="journal-tidy-button"
            label="Tidy"
            variant="glass"
            onPress={onTidyLayout}
            style={styles.compactButton}
            textStyle={styles.compactButtonText}
          />
        ) : null}
      </GlassSurface>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    alignItems: 'center',
    zIndex: 40,
  },
  bar: {
    maxWidth: '100%',
  },
  barInner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: spacing.xs + 2,
    gap: spacing.xs,
  },
  compactButton: {
    flexShrink: 1,
  },
  compactButtonText: {
    fontSize: 13,
  },
});
