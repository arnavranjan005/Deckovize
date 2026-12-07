import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { VoiceState } from '../../types/app';
import { colors, radii, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { GlassSurface } from '../ui/GlassSurface';

export interface TranscriptPillProps {
  text: string;
  voiceState: VoiceState;
  speakerLabel?: string;
  drawerProgress?: SharedValue<number>;
}

const STATE_KICKER: Record<VoiceState, string> = {
  idle: 'Vizzy · Ready',
  listening: 'Vizzy · Listening',
  thinking: 'Vizzy · Synthesizing',
  speaking: 'Vizzy · Speaking',
};

export const TranscriptPill: React.FC<TranscriptPillProps> = ({
  text,
  voiceState,
  speakerLabel,
  drawerProgress,
}) => {
  const fade = useSharedValue(1);
  const rise = useSharedValue(0);

  useEffect(() => {
    fade.value = 0.25;
    rise.value = 6;
    fade.value = withTiming(1, { duration: 280 });
    rise.value = withTiming(0, { duration: 280 });
  }, [text, voiceState, fade, rise]);

  const containerStyle = useAnimatedStyle(() => {
    const progress = drawerProgress ? drawerProgress.value : 0;
    const hideFactor = Math.max(0, Math.min(1, 1 - Math.max(0, progress - 0.35) * 1.4));
    return {
      opacity: fade.value * hideFactor,
      transform: [{ translateY: rise.value - Math.min(progress, 1) * 10 }],
    };
  });

  return (
    <Animated.View style={[styles.wrap, containerStyle]}>
      <GlassSurface
        testID="transcript-pill"
        variant="elevated"
        borderRadius={radii.card}
        style={styles.card}
        contentStyle={styles.cardInner}
      >
        <View style={styles.headerRow}>
          <View style={styles.dot} />
          <Text style={[typography.label, styles.kicker]}>
            {speakerLabel ?? STATE_KICKER[voiceState]}
          </Text>
        </View>
        <Text
          testID="latest-ai-reflection"
          numberOfLines={3}
          style={[typography.editorialQuote, styles.quote]}
        >
          {text}
        </Text>
      </GlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  card: {
    width: '100%',
  },
  cardInner: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 4,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.tealDeep,
  },
  kicker: {
    color: colors.tealDeep,
    fontSize: 11,
  },
  quote: {
    color: colors.navyPrimary,
    fontSize: 17,
    lineHeight: 23,
  },
});
