import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  computeDrawerMetrics,
  OrbDrawerLayout,
} from '../components/voice/drawerGeometry';
import { GlassSurface } from '../components/ui/GlassSurface';
import { triggerLightHaptic } from '../utils/haptics';

/** Fraction of the orb canvas covered by the visible sphere (shader base radius ≈ 0.292). */
const ORB_SPHERE_FRACTION = 0.6;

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
  const showDevTools = useAppStore((s) => s.showDevTools);
  const setShowDevTools = useAppStore((s) => s.setShowDevTools);

  const isVoiceActive = activeTab === 'voice' && !showDesignKitPreview;

  const [stageHeight, setStageHeight] = useState(
    Math.max(480, windowDims.height - 110)
  );
  const [isDemoAutoPlaying, setIsDemoAutoPlaying] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [orbRegionY, setOrbRegionY] = useState(0);
  const [orbOffsetY, setOrbOffsetY] = useState(0);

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
        sourceTurnId: isAiQuote ? sourceTurnId : undefined,
      });
    },
    [pinNoteToJournal]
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
  // The orb is the hero: size it from the space left after the caption,
  // controls and collapsed drawer peek, not from a fixed constant.
  const orbSize = Math.round(
    Math.max(220, Math.min(windowDims.width - spacing.md, stageHeight - 300, 430))
  );

  // Where the orb should land at each drawer detent: centred in the free band
  // above the sheet, scaled so the sphere never collides with sheet or switcher.
  const orbDrawerLayout = useMemo<OrbDrawerLayout>(() => {
    const metrics = computeDrawerMetrics(stageHeight, insets.bottom);
    const restCenterY = orbRegionY + orbOffsetY + orbSize / 2;
    const sphere = orbSize * ORB_SPHERE_FRACTION;

    const halfBand = stageHeight - (metrics.drawerHeight - metrics.halfY);
    const expandedBand = stageHeight - metrics.drawerHeight;

    const halfScale = Math.min(0.72, (halfBand * 0.74) / sphere);
    const expandedScale = Math.min(halfScale, (expandedBand * 0.8) / sphere);

    return {
      halfLift: Math.max(0, restCenterY - halfBand / 2),
      expandedLift: Math.max(0, restCenterY - expandedBand / 2),
      halfScale,
      expandedScale,
      expandedOpacity: 1,
    };
  }, [stageHeight, insets.bottom, orbRegionY, orbOffsetY, orbSize]);

  const handleOrbLongPress = useCallback(() => {
    setShowDevTools(!showDevTools);
  }, [setShowDevTools, showDevTools]);

  const badgeAnimatedStyle = useAnimatedStyle(() => {
    const progress = drawerProgress.value;
    return {
      opacity: Math.max(0, 1 - progress * 2.2),
      transform: [{ translateY: -Math.min(progress, 1) * 20 }],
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
        <View
          style={styles.orbRegion}
          onLayout={(e) => setOrbRegionY(e.nativeEvent.layout.y)}
        >
          <View onLayout={(e) => setOrbOffsetY(e.nativeEvent.layout.y)}>
            <GlobularOrb
              voiceState={voiceState}
              isActive={isVoiceActive}
              drawerProgress={drawerProgress}
              drawerLayout={orbDrawerLayout}
              onPress={handleCycleState}
              onLongPress={handleOrbLongPress}
              size={orbSize}
              testID="living-orb-button"
            />
          </View>

          <Animated.View
            style={[
              styles.metaStack,
              { marginTop: -orbSize * 0.16 },
              badgeAnimatedStyle,
            ]}
            pointerEvents="none"
          >
            <View testID="voice-state-badge" style={styles.stateBadge}>
              <View
                style={[
                  styles.stateDot,
                  voiceState !== 'idle' && styles.stateDotActive,
                ]}
              />
              <Text style={[typography.label, styles.stateLabel]}>
                {voiceState}
              </Text>
            </View>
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
              showDevControls={showDevTools}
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
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 4,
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
    color: colors.navySecondary,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  lowerStack: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.md,
  },
  controlsWrap: {
    width: '100%',
    maxWidth: 340,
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
