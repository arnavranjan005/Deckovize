import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { VoiceState } from '../../types/app';
import { colors, radii, spacing } from '../../theme/tokens';
import { fontFamilies, typography } from '../../theme/typography';
import { triggerLightHaptic } from '../../utils/haptics';

export interface TranscriptPillProps {
  text: string;
  userText?: string;
  turnCount?: number;
  voiceState: VoiceState;
  speakerLabel?: string;
  drawerProgress?: SharedValue<number>;
  onOpenHistory?: () => void;
}

/** Milliseconds between consecutive words appearing — roughly speech cadence. */
const WORD_STAGGER_MS = 62;

interface RevealWordProps {
  word: string;
  index: number;
  progress: SharedValue<number>;
}

const RevealWord: React.FC<RevealWordProps> = ({ word, index, progress }) => {
  const style = useAnimatedStyle(() => {
    // Each word fades/rises over ~1.6 "word slots" so the reveal feels like a
    // soft wave travelling through the sentence rather than a typewriter.
    const local = Math.max(0, Math.min(1, (progress.value - index) / 1.6));
    return {
      opacity: local,
      transform: [{ translateY: (1 - local) * 6 }],
    };
  });

  return (
    <Animated.Text
      importantForAccessibility="no"
      style={[typography.editorialQuote, styles.word, style]}
    >
      {word}
    </Animated.Text>
  );
};

/**
 * Floating editorial caption for the voice conversation. Deliberately not a
 * chat bubble: the latest AI line sits directly on the backdrop in serif,
 * revealed word-by-word as Vizzy "speaks", with the user's last utterance as a
 * quiet sans line above it.
 */
export const TranscriptPill: React.FC<TranscriptPillProps> = ({
  text,
  userText,
  turnCount = 0,
  voiceState,
  drawerProgress,
  onOpenHistory,
}) => {
  const words = useMemo(
    () => text.split(/\s+/).filter((w) => w.length > 0),
    [text]
  );
  const reveal = useSharedValue(words.length + 2);
  const userFade = useSharedValue(1);

  useEffect(() => {
    reveal.value = 0;
    reveal.value = withTiming(words.length + 2, {
      duration: (words.length + 2) * WORD_STAGGER_MS,
      easing: Easing.linear,
    });
  }, [text, words.length, reveal]);

  useEffect(() => {
    userFade.value = 0;
    userFade.value = withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) });
  }, [userText, userFade]);

  const containerStyle = useAnimatedStyle(() => {
    const progress = drawerProgress ? drawerProgress.value : 0;
    const hideFactor = Math.max(0, Math.min(1, 1 - progress * 1.6));
    return {
      opacity: hideFactor,
      transform: [{ translateY: progress * 18 }],
    };
  });

  const userStyle = useAnimatedStyle(() => ({
    opacity: userFade.value,
    transform: [{ translateY: (1 - userFade.value) * 4 }],
  }));

  const isThinking = voiceState === 'thinking';

  return (
    <Animated.View
      testID="transcript-pill"
      style={[styles.wrap, containerStyle]}
      pointerEvents="box-none"
    >
      {userText ? (
        <Animated.View style={userStyle}>
          <Text
            testID="latest-user-utterance"
            numberOfLines={1}
            style={[typography.caption, styles.userLine]}
          >
            You: {userText}
          </Text>
        </Animated.View>
      ) : null}

      <View
        testID="latest-ai-reflection"
        accessible
        accessibilityRole="text"
        accessibilityLabel={text}
        style={[styles.quoteRow, isThinking && styles.quoteRowDimmed]}
      >
        {words.map((word, i) => (
          <RevealWord
            key={`${text.length}-${i}-${word}`}
            word={word}
            index={i}
            progress={reveal}
          />
        ))}
      </View>

      {onOpenHistory && turnCount > 0 ? (
        <Pressable
          testID="transcript-history-toggle"
          accessibilityRole="button"
          accessibilityLabel={`Open conversation history, ${turnCount} turns`}
          hitSlop={10}
          onPress={() => {
            void triggerLightHaptic();
            onOpenHistory();
          }}
          style={({ pressed }) => [styles.historyLink, pressed && styles.historyLinkPressed]}
        >
          <Text style={[typography.caption, styles.historyLinkText]}>
            History ({turnCount})
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
  },
  userLine: {
    color: colors.navyMuted,
    fontFamily: fontFamilies.sansMedium,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 320,
  },
  quoteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 6,
    maxWidth: 340,
    minHeight: 60,
  },
  quoteRowDimmed: {
    opacity: 0.45,
  },
  word: {
    color: colors.navyPrimary,
    fontSize: 22,
    lineHeight: 29,
  },
  historyLink: {
    marginTop: 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  historyLinkPressed: {
    backgroundColor: colors.navySubtle,
  },
  historyLinkText: {
    color: colors.tealDeep,
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 12,
    letterSpacing: 0.3,
  },
});
