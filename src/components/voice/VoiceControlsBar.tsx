import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { VoiceState } from '../../types/app';
import { colors, radii, spacing } from '../../theme/tokens';
import { fontFamilies, typography } from '../../theme/typography';
import { GlassSurface } from '../ui/GlassSurface';
import { TactileButton } from '../ui/TactileButton';
import { triggerLightHaptic } from '../../utils/haptics';

export interface VoiceControlsBarProps {
  voiceState: VoiceState;
  isDemoAutoPlaying: boolean;
  onTalkPress: () => void;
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

const TALK_BUTTON_COPY: Record<VoiceState, string> = {
  idle: 'Tap to Talk',
  listening: 'Listening… Tap to Send',
  thinking: 'Weaving Context…',
  speaking: 'Speaking… Tap to Stop',
};

export const VoiceControlsBar: React.FC<VoiceControlsBarProps> = ({
  voiceState,
  isDemoAutoPlaying,
  onTalkPress,
  onSelectState,
  onCycleState,
  onToggleDemoAutoPlay,
}) => {
  const [showManualStates, setShowManualStates] = useState(false);

  return (
    <View testID="voice-controls-bar" style={styles.wrapper}>
      <View style={styles.primaryRow}>
        <TactileButton
          testID="voice-talk-button"
          accessibilityLabel={TALK_BUTTON_COPY[voiceState]}
          variant={voiceState === 'idle' ? 'navy' : 'tealChip'}
          onPress={onTalkPress}
          style={styles.talkButton}
        >
          <View
            style={[
              styles.talkDot,
              voiceState === 'idle' ? styles.talkDotIdle : styles.talkDotActive,
            ]}
          />
          <Text
            style={[
              typography.button,
              voiceState === 'idle' ? styles.talkTextLight : styles.talkTextDark,
            ]}
          >
            {TALK_BUTTON_COPY[voiceState]}
          </Text>
        </TactileButton>

        <Pressable
          testID="voice-states-toggle"
          accessibilityRole="button"
          accessibilityLabel="Toggle manual orb states"
          accessibilityState={{ expanded: showManualStates }}
          onPress={() => {
            void triggerLightHaptic();
            setShowManualStates((v) => !v);
          }}
          style={[styles.statesToggle, showManualStates && styles.statesToggleActive]}
        >
          <Text
            style={[
              typography.caption,
              styles.statesToggleText,
              showManualStates && styles.statesToggleTextActive,
            ]}
          >
            States
          </Text>
        </Pressable>
      </View>

      {showManualStates ? (
        <View testID="voice-manual-states-tray" style={styles.manualTray}>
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
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: spacing.sm,
    alignItems: 'center',
  },
  primaryRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  talkButton: {
    flex: 1,
  },
  talkDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
  },
  talkDotIdle: {
    backgroundColor: colors.tealGlow,
  },
  talkDotActive: {
    backgroundColor: colors.tealDeep,
  },
  talkTextLight: {
    color: colors.white,
  },
  talkTextDark: {
    color: colors.navyPrimary,
  },
  statesToggle: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  statesToggleActive: {
    backgroundColor: colors.navySubtle,
    borderColor: colors.tealDeep,
  },
  statesToggleText: {
    color: colors.navyMuted,
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 12,
  },
  statesToggleTextActive: {
    color: colors.navyPrimary,
  },
  manualTray: {
    width: '100%',
    gap: spacing.xs + 2,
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
