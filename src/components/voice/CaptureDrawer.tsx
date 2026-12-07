import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { ScratchNote } from '../../types/app';
import { colors, radii, shadows, spacing, springs } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { GlassSurface } from '../ui/GlassSurface';
import { TactileButton } from '../ui/TactileButton';
import { triggerLightHaptic } from '../../utils/haptics';
import {
  computeDrawerMetrics,
  DrawerDetent,
  getTranslateYForDetent,
  resolveNearestDetent,
  translateYToProgress,
} from './drawerGeometry';

const TACTILE_SPRING = {
  damping: springs.tactile.damping,
  stiffness: springs.tactile.stiffness,
  mass: springs.tactile.mass,
};

export interface CaptureDrawerProps {
  stageHeight: number;
  bottomInset?: number;
  drawerProgress: SharedValue<number>;
  latestAiText: string;
  latestAiTurnId?: string;
  scratchNotes: ScratchNote[];
  onPinNote: (text: string, isAiQuote: boolean, sourceTurnId?: string) => void;
  onDetentChange?: (detent: DrawerDetent) => void;
}

export const CaptureDrawer: React.FC<CaptureDrawerProps> = ({
  stageHeight,
  bottomInset = 0,
  drawerProgress,
  latestAiText,
  latestAiTurnId,
  scratchNotes,
  onPinNote,
  onDetentChange,
}) => {
  const [detent, setDetent] = useState<DrawerDetent>('collapsed');
  const [draftText, setDraftText] = useState('');
  const [capturedAiMeta, setCapturedAiMeta] = useState<{
    text: string;
    turnId?: string;
  } | null>(null);

  const metrics = useMemo(
    () => computeDrawerMetrics(stageHeight, bottomInset),
    [stageHeight, bottomInset]
  );

  const metricsSV = useSharedValue(metrics);
  const currentDetentSV = useSharedValue<DrawerDetent>('collapsed');
  const translateY = useSharedValue(getTranslateYForDetent('collapsed', metrics));
  const panStartY = useSharedValue(0);
  const startDetentSV = useSharedValue<DrawerDetent>('collapsed');
  const chipPopScale = useSharedValue(1);

  const commitDetent = useCallback(
    (next: DrawerDetent, withHaptic = true) => {
      if (withHaptic) {
        void triggerLightHaptic();
      }
      currentDetentSV.value = next;
      setDetent(next);
      onDetentChange?.(next);
    },
    [onDetentChange, currentDetentSV]
  );

  const snapToDetent = useCallback(
    (next: DrawerDetent, withHaptic = true) => {
      const targetY = getTranslateYForDetent(next, metrics);
      translateY.value = withSpring(targetY, TACTILE_SPRING);
      commitDetent(next, withHaptic);
    },
    [metrics, translateY, commitDetent]
  );

  // Keep metricsSV & translateY aligned synchronously when stageHeight changes
  useEffect(() => {
    metricsSV.value = metrics;
    translateY.value = getTranslateYForDetent(detent, metrics);
  }, [metrics, metricsSV, detent, translateY]);

  useAnimatedReaction(
    () => translateYToProgress(translateY.value, metricsSV.value),
    (nextProgress) => {
      drawerProgress.value = nextProgress;
    }
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-6, 6])
        .onStart(() => {
          'worklet';
          panStartY.value = translateY.value;
          startDetentSV.value = currentDetentSV.value;
        })
        .onUpdate((event) => {
          'worklet';
          const activeMetrics = metricsSV.value;
          const nextY = panStartY.value + event.translationY;
          const clamped = Math.max(
            activeMetrics.expandedY,
            Math.min(activeMetrics.collapsedY, nextY)
          );
          translateY.value = clamped;
        })
        .onEnd((event) => {
          'worklet';
          const activeMetrics = metricsSV.value;
          const nextDetent = resolveNearestDetent(
            translateY.value,
            event.velocityY,
            activeMetrics,
            startDetentSV.value
          );
          const targetY = getTranslateYForDetent(nextDetent, activeMetrics);
          currentDetentSV.value = nextDetent;
          translateY.value = withSpring(targetY, TACTILE_SPRING);
          runOnJS(commitDetent)(nextDetent, true);
        }),
    [panStartY, startDetentSV, currentDetentSV, metricsSV, translateY, commitDetent]
  );

  const drawerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const chipAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: chipPopScale.value }],
  }));

  const handleCaptureAiThought = () => {
    const capturedText = latestAiText.trim();
    if (!capturedText) return;
    void triggerLightHaptic();
    chipPopScale.value = withSequence(
      withSpring(0.94, TACTILE_SPRING),
      withSpring(1.03, TACTILE_SPRING),
      withSpring(1, springs.gentle)
    );
    const cleanPrev = draftText.trim();
    if (!cleanPrev) {
      setDraftText(capturedText);
      setCapturedAiMeta({ text: capturedText, turnId: latestAiTurnId });
    } else if (!cleanPrev.includes(capturedText)) {
      const combined = `${cleanPrev}\n\n“${capturedText}”`;
      setDraftText(combined);
      setCapturedAiMeta({ text: combined, turnId: latestAiTurnId });
    }
    if (detent === 'collapsed') {
      snapToDetent('half', false);
    }
  };

  const handlePinThought = () => {
    const trimmedDraft = draftText.trim();
    const trimmedAi = latestAiText.trim();
    const textToPin = trimmedDraft || trimmedAi;
    if (!textToPin) return;
    const isUsingFallback = !trimmedDraft;
    const matchesCapturedAi =
      capturedAiMeta !== null && trimmedDraft === capturedAiMeta.text;
    const isAiQuote = isUsingFallback || matchesCapturedAi;
    const sourceTurnId = isUsingFallback
      ? latestAiTurnId
      : matchesCapturedAi
        ? capturedAiMeta.turnId
        : undefined;
    onPinNote(textToPin, isAiQuote, sourceTurnId);
    setDraftText('');
    setCapturedAiMeta(null);
  };

  const handleHandlePress = () => {
    if (detent === 'collapsed') {
      snapToDetent('half');
    } else if (detent === 'half') {
      snapToDetent('expanded');
    } else {
      snapToDetent('collapsed');
    }
  };

  return (
    <Animated.View
      testID="capture-drawer"
      accessibilityLabel="Voice capture drawer"
      accessibilityValue={{ text: detent }}
      style={[
        styles.container,
        { height: metrics.drawerHeight },
        drawerAnimatedStyle,
      ]}
    >
      <GlassSurface
        variant="elevated"
        intensity={68}
        borderRadius={radii.sheet}
        style={styles.sheetSurface}
        contentStyle={styles.sheetInner}
      >
        <GestureDetector gesture={panGesture}>
          <View style={styles.dragZone}>
            <Pressable
              testID="capture-drawer-handle"
              accessibilityRole="button"
              accessibilityLabel={`Capture drawer handle, currently ${detent}`}
              onPress={handleHandlePress}
              style={styles.handleHitArea}
            >
              <View style={styles.handleBar} />
            </Pressable>

            {detent === 'collapsed' ? (
              <View style={styles.collapsedRow}>
                <Pressable
                  testID="capture-drawer-collapsed-trigger"
                  accessibilityRole="button"
                  accessibilityLabel="Open capture drawer to jot a thought"
                  onPress={() => snapToDetent('half')}
                  style={styles.collapsedPrompt}
                >
                  <Text style={[typography.body, styles.collapsedPromptText]}>
                    Jot a thought…
                  </Text>
                </Pressable>
                <Pressable
                  testID="quick-capture-ai-chip"
                  accessibilityRole="button"
                  accessibilityLabel="Capture last AI thought"
                  onPress={handleCaptureAiThought}
                  style={styles.quickCaptureChip}
                >
                  <Text style={[typography.button, styles.quickCaptureText]}>
                    Capture AI
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.expandedHeader}>
                <View>
                  <Text style={[typography.label, styles.headerKicker]}>
                    {detent === 'half' ? 'Co-Pilot Capture' : 'Voice Notebook'}
                  </Text>
                  <Text style={[typography.heading, styles.headerTitle]}>
                    Capture & Pin
                  </Text>
                </View>
                <View style={styles.headerActions}>
                  {detent === 'half' ? (
                    <Pressable
                      testID="capture-drawer-expand-button"
                      accessibilityRole="button"
                      onPress={() => snapToDetent('expanded')}
                      style={styles.headerPillBtn}
                    >
                      <Text style={[typography.caption, styles.headerPillText]}>
                        Expand
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      testID="capture-drawer-half-button"
                      accessibilityRole="button"
                      onPress={() => snapToDetent('half')}
                      style={styles.headerPillBtn}
                    >
                      <Text style={[typography.caption, styles.headerPillText]}>
                        Co-Pilot
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    testID="capture-drawer-collapse-button"
                    accessibilityRole="button"
                    onPress={() => snapToDetent('collapsed')}
                    style={styles.headerPillBtn}
                  >
                    <Text style={[typography.caption, styles.headerPillText]}>
                      Hide
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </GestureDetector>

        {detent !== 'collapsed' ? (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.bodyWrap}
          >
            <ScrollView
              contentContainerStyle={[
                styles.bodyScroll,
                { paddingBottom: Math.max(spacing.xl, bottomInset + spacing.md) },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Animated.View style={chipAnimatedStyle}>
                <Pressable
                  testID="capture-ai-thought-chip"
                  accessibilityRole="button"
                  onPress={handleCaptureAiThought}
                  style={styles.captureChip}
                >
                  <View style={styles.captureChipDot} />
                  <Text style={[typography.button, styles.captureChipText]}>
                    Capture last AI thought
                  </Text>
                </Pressable>
              </Animated.View>

              <TextInput
                testID="voice-draft-input"
                value={draftText}
                onChangeText={(val) => {
                  setDraftText(val);
                  if (!val.trim()) setCapturedAiMeta(null);
                }}
                placeholder="Jot a thought during voice mode…"
                placeholderTextColor={colors.navyMuted}
                multiline
                style={[typography.body, styles.input]}
              />

              <TactileButton
                testID="pin-to-journal-button"
                label="Pin to Journal"
                variant="navy"
                onPress={handlePinThought}
              />

              <View style={styles.notesSection}>
                <Text style={[typography.label, styles.notesKicker]}>
                  Session Notes ({scratchNotes.length})
                </Text>
                <View testID="scratch-notes-list" style={styles.notesList}>
                  {scratchNotes.length === 0 ? (
                    <Text style={[typography.caption, styles.emptyNotes]}>
                      Notes pinned from this conversation appear here and on your
                      Journal board.
                    </Text>
                  ) : (
                    scratchNotes.map((note) => (
                      <View
                        key={note.id}
                        testID={`scratch-note-item-${note.id}`}
                        style={styles.noteRow}
                      >
                        <Text style={[typography.body, styles.noteText]}>
                          {note.text}
                        </Text>
                        {note.pinnedItemId ? (
                          <View style={styles.pinnedBadge}>
                            <Text style={[typography.label, styles.pinnedBadgeText]}>
                              Pinned
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ))
                  )}
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        ) : null}
      </GlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: 0,
    zIndex: 30,
  },
  sheetSurface: {
    flex: 1,
    ...shadows.floating,
  },
  sheetInner: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
  dragZone: {
    paddingBottom: spacing.sm,
  },
  handleHitArea: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  handleBar: {
    width: 42,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(12, 31, 63, 0.22)',
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  collapsedPrompt: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
  },
  collapsedPromptText: {
    color: colors.navyMuted,
  },
  quickCaptureChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.tealWash,
    borderWidth: 1,
    borderColor: 'rgba(43, 184, 196, 0.45)',
  },
  quickCaptureText: {
    color: colors.navyPrimary,
    fontSize: 13,
  },
  expandedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerKicker: {
    color: colors.tealDeep,
    fontSize: 10,
  },
  headerTitle: {
    color: colors.navyPrimary,
    fontSize: 18,
    lineHeight: 22,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  headerPillBtn: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
  },
  headerPillText: {
    color: colors.navyPrimary,
    fontSize: 12,
  },
  bodyWrap: {
    flex: 1,
  },
  bodyScroll: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  captureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.tealWash,
    borderWidth: 1,
    borderColor: 'rgba(43, 184, 196, 0.4)',
  },
  captureChipDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.tealDeep,
  },
  captureChipText: {
    color: colors.navyPrimary,
    fontSize: 13,
  },
  input: {
    minHeight: 86,
    padding: spacing.md,
    borderRadius: radii.chip,
    backgroundColor: 'rgba(255, 255, 255, 0.80)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    color: colors.navyPrimary,
    textAlignVertical: 'top',
  },
  notesSection: {
    gap: spacing.xs + 2,
    paddingTop: spacing.xs,
  },
  notesKicker: {
    color: colors.navyMuted,
    fontSize: 11,
  },
  notesList: {
    gap: spacing.sm,
  },
  emptyNotes: {
    color: colors.navyMuted,
  },
  noteRow: {
    padding: spacing.md,
    borderRadius: radii.chip,
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    gap: spacing.xs,
  },
  noteText: {
    color: colors.navyPrimary,
  },
  pinnedBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.tealWash,
  },
  pinnedBadgeText: {
    color: colors.tealDeep,
    fontSize: 10,
  },
});
