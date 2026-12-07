import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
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
import { colors, radii, shadows, spacing } from '../theme/tokens';
import { fontFamilies, typography } from '../theme/typography';
import { useAppStore } from '../store/appStore';
import { ConversationExchange, VoiceState } from '../types/app';
import { GlobularOrb } from '../components/voice/GlobularOrb';
import { TranscriptPill } from '../components/voice/TranscriptPill';
import { VoiceControlsBar } from '../components/voice/VoiceControlsBar';
import { CaptureDrawer } from '../components/voice/CaptureDrawer';
import { GlassSurface } from '../components/ui/GlassSurface';
import { triggerLightHaptic } from '../utils/haptics';

const VOICE_STATE_COPY: Record<VoiceState, { title: string; subtitle: string }> = {
  idle: {
    title: 'Calm & Ready',
    subtitle: 'Tap to talk with Vizzy or pull up Capture to jot a thought.',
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
  const addConversationTurn = useAppStore((s) => s.addConversationTurn);
  const advanceConversationTurn = useAppStore((s) => s.advanceConversationTurn);
  const consumeNextExchange = useAppStore((s) => s.consumeNextExchange);
  const addScratchNote = useAppStore((s) => s.addScratchNote);
  const updateScratchNote = useAppStore((s) => s.updateScratchNote);
  const removeScratchNote = useAppStore((s) => s.removeScratchNote);
  const promoteScratchNoteToJournal = useAppStore((s) => s.promoteScratchNoteToJournal);
  const saveSnippetToJournal = useAppStore((s) => s.saveSnippetToJournal);
  const pinNoteToJournal = useAppStore((s) => s.pinNoteToJournal);

  const isVoiceActive = activeTab === 'voice' && !showDesignKitPreview;

  const [stageHeight, setStageHeight] = useState(
    Math.max(480, windowDims.height - 110)
  );
  const [isDemoAutoPlaying, setIsDemoAutoPlaying] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const drawerProgress = useSharedValue(0);
  const talkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingExchangeRef = useRef<ConversationExchange | null>(null);
  const isTalkFlowActiveRef = useRef(false);

  const clearTalkTimers = useCallback(() => {
    if (talkTimerRef.current) {
      clearTimeout(talkTimerRef.current);
      talkTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isVoiceActive) {
      clearTalkTimers();
      pendingExchangeRef.current = null;
      if (isTalkFlowActiveRef.current) {
        isTalkFlowActiveRef.current = false;
        setVoiceState('idle');
      }
      setShowHistory(false);
    }
  }, [isVoiceActive, clearTalkTimers, setVoiceState]);

  useEffect(() => {
    return () => {
      clearTalkTimers();
    };
  }, [clearTalkTimers]);

  const latestAssistantTurn =
    [...conversationTurns].reverse().find((t) => t.role === 'assistant') ??
    conversationTurns[0];

  const latestUserTurn = [...conversationTurns]
    .reverse()
    .find((t) => t.role === 'user');

  const triggerThinkingToSpeaking = useCallback(() => {
    const exchange = pendingExchangeRef.current ?? consumeNextExchange();
    pendingExchangeRef.current = null;
    isTalkFlowActiveRef.current = true;
    addConversationTurn('user', exchange.userText);
    setVoiceState('thinking');

    talkTimerRef.current = setTimeout(() => {
      addConversationTurn('assistant', exchange.assistantText);
      setVoiceState('speaking');
      talkTimerRef.current = setTimeout(() => {
        isTalkFlowActiveRef.current = false;
        setVoiceState('idle');
        talkTimerRef.current = null;
      }, 3200);
    }, 1100);
  }, [consumeNextExchange, addConversationTurn, setVoiceState]);

  const handleTalkPress = useCallback(() => {
    clearTalkTimers();
    setIsDemoAutoPlaying(false);

    if (voiceState === 'idle') {
      isTalkFlowActiveRef.current = true;
      pendingExchangeRef.current = consumeNextExchange();
      setVoiceState('listening');
      talkTimerRef.current = setTimeout(() => {
        triggerThinkingToSpeaking();
      }, 1500);
      return;
    }

    if (voiceState === 'listening') {
      triggerThinkingToSpeaking();
      return;
    }

    isTalkFlowActiveRef.current = false;
    pendingExchangeRef.current = null;
    setVoiceState('idle');
  }, [
    clearTalkTimers,
    voiceState,
    consumeNextExchange,
    setVoiceState,
    triggerThinkingToSpeaking,
  ]);

  const handleCycleState = useCallback(() => {
    clearTalkTimers();
    isTalkFlowActiveRef.current = false;
    pendingExchangeRef.current = null;
    const next = cycleVoiceState();
    if (next === 'speaking') {
      advanceConversationTurn();
    }
  }, [clearTalkTimers, cycleVoiceState, advanceConversationTurn]);

  const handleSelectState = useCallback(
    (next: VoiceState) => {
      clearTalkTimers();
      isTalkFlowActiveRef.current = false;
      pendingExchangeRef.current = null;
      const prevState = voiceState;
      setVoiceState(next);
      if (next === 'speaking' && prevState !== 'speaking') {
        advanceConversationTurn();
      }
    },
    [clearTalkTimers, voiceState, setVoiceState, advanceConversationTurn]
  );

  const handleToggleDemoAutoPlay = useCallback(() => {
    clearTalkTimers();
    isTalkFlowActiveRef.current = false;
    pendingExchangeRef.current = null;
    setIsDemoAutoPlaying((v) => !v);
  }, [clearTalkTimers]);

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

  const handleSaveScratchNote = useCallback(
    (text: string) => {
      addScratchNote(text);
    },
    [addScratchNote]
  );

  const handlePromoteScratchNote = useCallback(
    (id: string) => {
      promoteScratchNoteToJournal(id);
    },
    [promoteScratchNoteToJournal]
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
            userText={latestUserTurn?.text}
            turnCount={conversationTurns.length}
            voiceState={voiceState}
            drawerProgress={drawerProgress}
            onOpenHistory={() => setShowHistory(true)}
          />

          <Animated.View style={[styles.controlsWrap, controlsAnimatedStyle]}>
            <VoiceControlsBar
              voiceState={voiceState}
              isDemoAutoPlaying={isDemoAutoPlaying}
              onTalkPress={handleTalkPress}
              onSelectState={handleSelectState}
              onCycleState={handleCycleState}
              onToggleDemoAutoPlay={handleToggleDemoAutoPlay}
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
        conversationTurns={conversationTurns}
        scratchNotes={scratchNotes}
        onPinNote={handlePinNote}
        onSaveScratchNote={handleSaveScratchNote}
        onUpdateScratchNote={updateScratchNote}
        onRemoveScratchNote={removeScratchNote}
        onPromoteScratchNote={handlePromoteScratchNote}
      />

      {showHistory ? (
        <View testID="transcript-history-sheet" style={styles.historyBackdrop}>
          <Pressable
            accessibilityLabel="Close conversation history"
            style={StyleSheet.absoluteFill}
            onPress={() => setShowHistory(false)}
          />
          <GlassSurface
            variant="elevated"
            borderRadius={radii.sheet}
            style={[styles.historySheet, shadows.floating]}
            contentStyle={styles.historySheetInner}
          >
            <View style={styles.historyHeader}>
              <View>
                <Text style={[typography.label, styles.historyKicker]}>
                  Conversation Thread
                </Text>
                <Text style={[typography.heading, styles.historyTitle]}>
                  Voice History ({conversationTurns.length})
                </Text>
              </View>
              <Pressable
                testID="transcript-history-close"
                accessibilityRole="button"
                onPress={() => setShowHistory(false)}
                style={styles.historyCloseBtn}
              >
                <Text style={[typography.caption, styles.historyCloseText]}>
                  Close
                </Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.historyList}
            >
              {conversationTurns.map((turn) => (
                <View
                  key={turn.id}
                  testID={`history-turn-${turn.id}`}
                  style={[
                    styles.historyRow,
                    turn.role === 'assistant'
                      ? styles.historyRowAi
                      : styles.historyRowUser,
                  ]}
                >
                  <View style={styles.historyRowHeader}>
                    <Text style={[typography.label, styles.historyRole]}>
                      {turn.role === 'assistant' ? 'Vizzy' : 'You'}
                    </Text>
                    <Pressable
                      testID={`history-pin-turn-${turn.id}`}
                      accessibilityRole="button"
                      onPress={() => {
                        void triggerLightHaptic();
                        saveSnippetToJournal(turn.text, {
                          type: turn.role === 'assistant' ? 'quote' : 'text',
                          tint: turn.role === 'assistant' ? 'teal' : 'porcelain',
                          sourceTurnId: turn.id,
                        });
                      }}
                      style={styles.historyPinChip}
                    >
                      <Text style={[typography.caption, styles.historyPinText]}>
                        Pin
                      </Text>
                    </Pressable>
                  </View>
                  <Text
                    style={[
                      turn.role === 'assistant'
                        ? typography.editorialQuote
                        : typography.body,
                      styles.historyTurnText,
                    ]}
                  >
                    {turn.text}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </GlassSurface>
        </View>
      ) : null}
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
  controlsWrap: {
    width: '100%',
    position: 'relative',
    zIndex: 20,
  },
  historyBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(12, 31, 63, 0.22)',
    justifyContent: 'flex-end',
    padding: spacing.md,
    zIndex: 60,
  },
  historySheet: {
    width: '100%',
    maxHeight: '78%',
  },
  historySheetInner: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyKicker: {
    color: colors.tealDeep,
    fontSize: 10,
  },
  historyTitle: {
    color: colors.navyPrimary,
  },
  historyCloseBtn: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
  },
  historyCloseText: {
    color: colors.navyPrimary,
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 12,
  },
  historyList: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  historyRow: {
    padding: spacing.md,
    borderRadius: radii.chip,
    borderWidth: 1,
    gap: spacing.xs,
  },
  historyRowAi: {
    backgroundColor: colors.tealWash,
    borderColor: 'rgba(43, 184, 196, 0.35)',
  },
  historyRowUser: {
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderColor: colors.glassSubtleBorder,
  },
  historyRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyRole: {
    color: colors.tealDeep,
    fontSize: 10,
  },
  historyPinChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
  },
  historyPinText: {
    color: colors.navyPrimary,
    fontSize: 11,
    fontFamily: fontFamilies.sansSemiBold,
  },
  historyTurnText: {
    color: colors.navyPrimary,
    fontSize: 15,
    lineHeight: 21,
  },
});
