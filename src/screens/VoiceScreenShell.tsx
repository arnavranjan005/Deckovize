import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { colors, radii, spacing } from '../theme/tokens';
import { typography } from '../theme/typography';
import { useAppStore } from '../store/appStore';
import { VoiceState } from '../types/app';
import { GlobularOrb } from '../components/voice/GlobularOrb';
import { TranscriptPill } from '../components/voice/TranscriptPill';
import { VoiceControlsBar } from '../components/voice/VoiceControlsBar';
import { CaptureDrawer } from '../components/voice/CaptureDrawer';

const VOICE_STATE_COPY: Record<VoiceState, { title: string; subtitle: string }> = {
  idle: {
    title: 'Calm & Ready',
    subtitle: 'Tap the living orb or pull up Capture to jot a thought.',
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
  const insets = useSafeAreaInsets();
  const windowDims = useWindowDimensions();

  const activeTab = useAppStore((s) => s.activeTab);
  const showDesignKitPreview = useAppStore((s) => s.showDesignKitPreview);
  const voiceState = useAppStore((s) => s.voiceState);
  const conversationTurns = useAppStore((s) => s.conversationTurns);
  const scratchNotes = useAppStore((s) => s.scratchNotes);
  const setVoiceState = useAppStore((s) => s.setVoiceState);
  const cycleVoiceState = useAppStore((s) => s.cycleVoiceState);
  const advanceConversationTurn = useAppStore((s) => s.advanceConversationTurn);
  const pinNoteToJournal = useAppStore((s) => s.pinNoteToJournal);

  const isVoiceActive = activeTab === 'voice' && !showDesignKitPreview;

  const [stageHeight, setStageHeight] = useState(
    Math.max(480, windowDims.height - 110)
  );
  const [isDemoAutoPlaying, setIsDemoAutoPlaying] = useState(false);

  const drawerProgress = useSharedValue(0);

  const latestAssistantTurn =
    [...conversationTurns].reverse().find((t) => t.role === 'assistant') ??
    conversationTurns[0];

  const handleCycleState = useCallback(() => {
    const next = cycleVoiceState();
    if (next === 'speaking') {
      advanceConversationTurn();
    }
  }, [cycleVoiceState, advanceConversationTurn]);

  const handleSelectState = useCallback(
    (next: VoiceState) => {
      const prevState = voiceState;
      setVoiceState(next);
      if (next === 'speaking' && prevState !== 'speaking') {
        advanceConversationTurn();
      }
    },
    [voiceState, setVoiceState, advanceConversationTurn]
  );

  useEffect(() => {
    if (!isDemoAutoPlaying || !isVoiceActive) return;
    const timer = setInterval(() => {
      const next = cycleVoiceState();
      if (next === 'speaking') {
        advanceConversationTurn();
      }
    }, 2400);
    return () => clearInterval(timer);
  }, [
    isDemoAutoPlaying,
    isVoiceActive,
    cycleVoiceState,
    advanceConversationTurn,
  ]);

  const handlePinNote = useCallback(
    (text: string, isAiQuote: boolean, sourceTurnId?: string) => {
      pinNoteToJournal(text, {
        type: isAiQuote ? 'quote' : 'text',
        tint: isAiQuote ? 'teal' : 'porcelain',
        sourceTurnId: isAiQuote
          ? (sourceTurnId ?? latestAssistantTurn?.id)
          : undefined,
      });
    },
    [pinNoteToJournal, latestAssistantTurn]
  );

  const handleStageLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.height;
    if (measured > 200) {
      setStageHeight(measured);
    }
  };

  const isCompactViewport = stageHeight < 610;
  const orbSize = isCompactViewport ? 164 : 200;

  const badgeAnimatedStyle = useAnimatedStyle(() => {
    const progress = drawerProgress.value;
    return {
      transform: [{ translateY: -Math.min(progress, 1) * 28 }],
      opacity: Math.max(0.25, 1 - Math.max(0, progress - 1) * 0.75),
    };
  });

  const controlsAnimatedStyle = useAnimatedStyle(() => {
    const progress = drawerProgress.value;
    const fade = Math.max(0, Math.min(1, 1 - progress * 1.8));
    return {
      opacity: fade,
      transform: [{ translateY: progress * 16 }],
    };
  });

  return (
    <View
      testID="voice-screen-shell"
      onLayout={handleStageLayout}
      style={styles.stage}
    >
      <View
        style={[
          styles.mainContent,
          isCompactViewport && styles.mainContentCompact,
        ]}
      >
        <View style={styles.orbRegion}>
          <GlobularOrb
            voiceState={voiceState}
            isActive={isVoiceActive}
            drawerProgress={drawerProgress}
            onPress={handleCycleState}
            size={orbSize}
            testID="living-orb-button"
          />

          <Animated.View style={[styles.metaStack, badgeAnimatedStyle]}>
            <View testID="voice-state-badge" style={styles.stateBadge}>
              <View
                style={[
                  styles.stateDot,
                  voiceState === 'speaking' && styles.stateDotActive,
                ]}
              />
              <Text style={[typography.label, styles.stateLabel]}>
                {voiceState}
              </Text>
            </View>
            <Text
              key={`state-title-${voiceState}`}
              style={[
                typography.editorialTitle,
                styles.stateTitle,
                isCompactViewport && styles.stateTitleCompact,
              ]}
            >
              {VOICE_STATE_COPY[voiceState].title}
            </Text>
            <Text style={[typography.caption, styles.stateSubtitle]}>
              {VOICE_STATE_COPY[voiceState].subtitle}
            </Text>
          </Animated.View>
        </View>

        <View style={styles.lowerStack}>
          <TranscriptPill
            text={latestAssistantTurn?.text ?? ''}
            voiceState={voiceState}
            drawerProgress={drawerProgress}
          />

          <Animated.View style={controlsAnimatedStyle}>
            <VoiceControlsBar
              voiceState={voiceState}
              isDemoAutoPlaying={isDemoAutoPlaying}
              onSelectState={handleSelectState}
              onCycleState={handleCycleState}
              onToggleDemoAutoPlay={() => setIsDemoAutoPlaying((v) => !v)}
            />
          </Animated.View>
        </View>
      </View>

      <CaptureDrawer
        stageHeight={stageHeight}
        bottomInset={insets.bottom}
        drawerProgress={drawerProgress}
        latestAiText={latestAssistantTurn?.text ?? ''}
        latestAiTurnId={latestAssistantTurn?.id}
        scratchNotes={scratchNotes}
        onPinNote={handlePinNote}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  mainContent: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 106,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mainContentCompact: {
    paddingTop: 0,
    paddingBottom: 100,
  },
  orbRegion: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  metaStack: {
    width: '100%',
    alignItems: 'center',
    gap: 2,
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
  stateDotActive: {
    backgroundColor: colors.tealGlow,
  },
  stateLabel: {
    color: colors.navyPrimary,
  },
  stateTitle: {
    width: '100%',
    color: colors.navyPrimary,
    textAlign: 'center',
    paddingHorizontal: spacing.sm,
  },
  stateTitleCompact: {
    fontSize: 25,
    lineHeight: 30,
  },
  stateSubtitle: {
    width: '100%',
    color: colors.navyMuted,
    textAlign: 'center',
    maxWidth: 320,
    paddingHorizontal: spacing.sm,
  },
  lowerStack: {
    width: '100%',
    gap: spacing.sm + 2,
  },
});
