import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { VoiceState } from '../../types/app';
import { colors, radii, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { GlassSurface } from '../ui/GlassSurface';
import { TactileButton } from '../ui/TactileButton';
import { triggerLightHaptic } from '../../utils/haptics';

export interface VoiceControlsBarProps {
  voiceState: VoiceState;
  isDemoAutoPlaying: boolean;
  onSelectState: (state: VoiceState) => void;
  onCycleState: () => void;
  onToggleDemoAutoPlay: () => void;
}

const STATE_ITEMS: Array<{ state: VoiceState; shortLabel: string }> = [
  { state: 'idle', shortLabel: 'Idle' },
  { state: 'listening', shortLabel: 'Listen' },
  { state: 'thinking', shortLabel: 'Think' },
  { state: 'speaking', shortLabel: 'Speak' },
];

export const VoiceControlsBar: React.FC<VoiceControlsBarProps> = ({
  voiceState,
  isDemoAutoPlaying,
  onSelectState,
  onCycleState,
  onToggleDemoAutoPlay,
}) => {
  return (
    <View testID="voice-controls-bar" style={styles.wrapper}>
      <GlassSurface
        variant="default"
        borderRadius={radii.pill}
        style={styles.stateBar}
        contentStyle={styles.stateBarInner}
      >
        {STATE_ITEMS.map((item) => {
          const isActive = item.state === voiceState;
          return (
            <Pressable
              key={item.state}
              testID={`voice-state-chip-${item.state}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                void triggerLightHaptic();
                onSelectState(item.state);
              }}
              style={[styles.stateChip, isActive && styles.stateChipActive]}
            >
              <Text
                style={[
                  typography.caption,
                  styles.stateChipText,
                  isActive && styles.stateChipTextActive,
                ]}
              >
                {item.shortLabel}
              </Text>
            </Pressable>
          );
        })}
      </GlassSurface>

      <View style={styles.actionRow}>
        <TactileButton
          testID="cycle-voice-state-button"
          label="Cycle Orb State"
          variant="glass"
          onPress={onCycleState}
          style={styles.actionBtn}
        />
        <TactileButton
          testID="voice-demo-toggle"
          label={isDemoAutoPlaying ? 'Pause Cadence' : 'Demo Cadence'}
          variant={isDemoAutoPlaying ? 'navy' : 'tealChip'}
          onPress={onToggleDemoAutoPlay}
          style={styles.actionBtn}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: spacing.sm,
    alignItems: 'center',
  },
  stateBar: {
    width: '100%',
  },
  stateBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 4,
    gap: 4,
  },
  stateChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  stateChipActive: {
    backgroundColor: colors.navyPrimary,
  },
  stateChipText: {
    color: colors.navyMuted,
    fontSize: 12,
  },
  stateChipTextActive: {
    color: colors.white,
  },
  actionRow: {
    width: '100%',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
});
