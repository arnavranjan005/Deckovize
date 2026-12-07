import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii, shadows, spacing, springs } from '../theme/tokens';
import { typography } from '../theme/typography';
import { GlassSurface } from '../components/ui/GlassSurface';
import { TactileButton } from '../components/ui/TactileButton';
import { useAppStore } from '../store/appStore';
import { VoiceState } from '../types/app';
import { triggerLightHaptic } from '../utils/haptics';

const VOICE_STATE_COPY: Record<VoiceState, { title: string; subtitle: string }> = {
  idle: {
    title: 'Calm & Ready',
    subtitle: 'Tap the living orb or cycle state to interact with Vizzy.',
  },
  listening: {
    title: 'Listening Attentively',
    subtitle: 'Capturing tone, cadence, and room mood cues…',
  },
  thinking: {
    title: 'Weaving Context',
    subtitle: 'Synthesizing atmosphere & literary reflections…',
  },
  speaking: {
    title: 'Vizzy Speaking',
    subtitle: 'Sharing a tailored reflection you can pin to your journal.',
  },
};

export const VoiceScreenShell: React.FC = () => {
  const voiceState = useAppStore((s) => s.voiceState);
  const conversationTurns = useAppStore((s) => s.conversationTurns);
  const scratchNotes = useAppStore((s) => s.scratchNotes);
  const cycleVoiceState = useAppStore((s) => s.cycleVoiceState);
  const addScratchNote = useAppStore((s) => s.addScratchNote);
  const saveSnippetToJournal = useAppStore((s) => s.saveSnippetToJournal);

  const [draftText, setDraftText] = useState('');
  const orbScale = useSharedValue(1);

  useEffect(() => {
    const targetScale =
      voiceState === 'listening'
        ? 1.07
        : voiceState === 'thinking'
          ? 0.95
          : voiceState === 'speaking'
            ? 1.1
            : 1;

    orbScale.value = withRepeat(
      withTiming(targetScale, { duration: voiceState === 'idle' ? 2400 : 900 }),
      -1,
      true
    );
  }, [voiceState, orbScale]);

  const orbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(orbScale.value, springs.gentle) }],
  }));

  const latestAssistantTurn =
    [...conversationTurns].reverse().find((t) => t.role === 'assistant') ??
    conversationTurns[0];

  const handleSaveThought = () => {
    const textToPin = draftText.trim() || latestAssistantTurn?.text || '';
    if (!textToPin) return;
    if (draftText.trim()) {
      addScratchNote(draftText.trim());
    }
    saveSnippetToJournal(textToPin, {
      type: draftText.trim() ? 'text' : 'quote',
      tint: draftText.trim() ? 'porcelain' : 'teal',
      sourceTurnId: draftText.trim() ? undefined : latestAssistantTurn?.id,
    });
    setDraftText('');
  };

  const handleOrbPress = () => {
    void triggerLightHaptic();
    cycleVoiceState();
  };

  return (
    <ScrollView
      testID="voice-screen-shell"
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.orbSection}>
        <Pressable
          testID="living-orb-button"
          accessibilityRole="button"
          accessibilityLabel="Living voice orb, tap to cycle state"
          onPress={handleOrbPress}
        >
          <Animated.View style={[styles.orbHalo, orbAnimatedStyle]}>
            <View style={styles.orbCore} />
          </Animated.View>
        </Pressable>
        <View testID="voice-state-badge" style={styles.stateBadge}>
          <View style={styles.stateDot} />
          <Text style={[typography.label, styles.stateLabel]}>
            {voiceState}
          </Text>
        </View>
        <Text style={[typography.editorialTitle, styles.stateTitle]}>
          {VOICE_STATE_COPY[voiceState].title}
        </Text>
        <Text style={[typography.caption, styles.stateSubtitle]}>
          {VOICE_STATE_COPY[voiceState].subtitle}
        </Text>
      </View>

      <GlassSurface
        variant="elevated"
        style={styles.transcriptCard}
        contentStyle={styles.cardInner}
      >
        <Text style={[typography.label, styles.cardKicker]}>
          Latest AI Reflection
        </Text>
        <Text
          testID="latest-ai-reflection"
          style={[typography.editorialQuote, styles.quoteText]}
        >
          {latestAssistantTurn?.text}
        </Text>
        <View style={styles.actionRow}>
          <TactileButton
            testID="cycle-voice-state-button"
            label="Cycle Orb State"
            variant="glass"
            onPress={() => {
              cycleVoiceState();
            }}
            style={styles.flexBtn}
          />
          <TactileButton
            testID="pin-ai-insight-button"
            label="Pin Insight"
            variant="tealChip"
            onPress={() => {
              if (latestAssistantTurn) {
                saveSnippetToJournal(latestAssistantTurn.text, {
                  type: 'quote',
                  tint: 'teal',
                  sourceTurnId: latestAssistantTurn.id,
                });
              }
            }}
            style={styles.flexBtn}
          />
        </View>
      </GlassSurface>

      <GlassSurface
        variant="default"
        style={styles.captureCard}
        contentStyle={styles.cardInner}
      >
        <Text style={[typography.label, styles.cardKicker]}>
          Quick Capture Pad ({scratchNotes.length} saved)
        </Text>
        <TextInput
          testID="voice-draft-input"
          value={draftText}
          onChangeText={setDraftText}
          placeholder="Jot a thought during voice mode…"
          placeholderTextColor={colors.navyMuted}
          multiline
          style={[typography.body, styles.input]}
        />
        <TactileButton
          testID="pin-to-journal-button"
          label="Pin to Journal"
          variant="navy"
          onPress={handleSaveThought}
        />
      </GlassSurface>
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
  orbSection: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.xs + 2,
  },
  orbHalo: {
    width: 148,
    height: 148,
    borderRadius: radii.pill,
    backgroundColor: colors.tealHalo,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  orbCore: {
    width: 108,
    height: 108,
    borderRadius: radii.pill,
    backgroundColor: colors.navySecondary,
    borderWidth: 2,
    borderColor: colors.tealSoft,
    ...shadows.tealGlow,
  },
  stateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  stateDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.tealDeep,
  },
  stateLabel: {
    color: colors.navyPrimary,
  },
  stateTitle: {
    color: colors.navyPrimary,
    textAlign: 'center',
    width: '100%',
    paddingHorizontal: spacing.sm,
  },
  stateSubtitle: {
    color: colors.navyMuted,
    textAlign: 'center',
    width: '100%',
    maxWidth: 320,
    paddingHorizontal: spacing.sm,
  },
  transcriptCard: {
    width: '100%',
  },
  captureCard: {
    width: '100%',
  },
  cardInner: {
    padding: spacing.lg,
    gap: spacing.sm + 2,
  },
  cardKicker: {
    color: colors.tealDeep,
  },
  quoteText: {
    color: colors.navyPrimary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  flexBtn: {
    flex: 1,
  },
  input: {
    minHeight: 72,
    padding: spacing.md,
    borderRadius: radii.chip,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    color: colors.navyPrimary,
    textAlignVertical: 'top',
  },
});
