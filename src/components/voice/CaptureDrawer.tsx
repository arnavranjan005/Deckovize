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
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedKeyboard,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ConversationTurn, ScratchNote } from '../../types/app';
import { colors, radii, shadows, spacing, springs } from '../../theme/tokens';
import { fontFamilies, typography } from '../../theme/typography';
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
  conversationTurns?: readonly ConversationTurn[];
  scratchNotes: ScratchNote[];
  onPinNote: (text: string, isAiQuote: boolean, sourceTurnId?: string) => void;
  onSaveScratchNote?: (text: string) => void;
  onUpdateScratchNote?: (id: string, text: string) => void;
  onRemoveScratchNote?: (id: string) => void;
  onPromoteScratchNote?: (id: string) => void;
  onDetentChange?: (detent: DrawerDetent) => void;
}

export const CaptureDrawer: React.FC<CaptureDrawerProps> = ({
  stageHeight,
  bottomInset = 0,
  drawerProgress,
  latestAiText,
  latestAiTurnId,
  conversationTurns = [],
  scratchNotes,
  onPinNote,
  onSaveScratchNote,
  onUpdateScratchNote,
  onRemoveScratchNote,
  onPromoteScratchNote,
  onDetentChange,
}) => {
  const [detent, setDetent] = useState<DrawerDetent>('collapsed');
  const [draftText, setDraftText] = useState('');
  const [capturedTurnMeta, setCapturedTurnMeta] = useState<{
    text: string;
    turnId?: string;
    isAi: boolean;
  } | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [headerHeight, setHeaderHeight] = useState(72);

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

  // On Android (edge-to-edge) the window doesn't resize for the keyboard, so the
  // KeyboardAvoidingView below can't help a translated sheet. Lift the whole
  // drawer by the keyboard height instead so the draft input stays visible.
  // The translucent flags stop Reanimated from re-applying system-bar insets,
  // which would otherwise push the whole edge-to-edge layout down on Android.
  const keyboard = useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });

  const drawerAnimatedStyle = useAnimatedStyle(() => {
    const kbHeight = (keyboard.height as SharedValue<number> | undefined)?.value ?? 0;
    return {
      transform: [{ translateY: translateY.value - kbHeight }],
    };
  });

  const chipAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: chipPopScale.value }],
  }));

  const handleCaptureTurnText = (
    turnText: string,
    turnId?: string,
    role: 'user' | 'assistant' = 'assistant'
  ) => {
    const capturedText = turnText.trim();
    if (!capturedText) return;
    void triggerLightHaptic();
    chipPopScale.value = withSequence(
      withTiming(0.94, { duration: 70 }),
      withSpring(1, TACTILE_SPRING)
    );
    const isAiTurn = role === 'assistant';
    const cleanPrev = draftText.trim();
    if (!cleanPrev) {
      setDraftText(capturedText);
      setCapturedTurnMeta({ text: capturedText, turnId, isAi: isAiTurn });
    } else if (!cleanPrev.includes(capturedText)) {
      const combined = `${cleanPrev}\n\n“${capturedText}”`;
      setDraftText(combined);
      // Multi-turn combined drafts become unlinked synthesis notes to avoid misattributing provenance
      setCapturedTurnMeta({
        text: combined,
        turnId: undefined,
        isAi: false,
      });
    }
    if (detent === 'collapsed') {
      snapToDetent('half', false);
    }
  };

  const handleCaptureAiThought = () => {
    handleCaptureTurnText(latestAiText, latestAiTurnId, 'assistant');
  };

  const handleSaveScratchOnly = () => {
    const trimmed = draftText.trim();
    if (!trimmed || !onSaveScratchNote) return;
    void triggerLightHaptic();
    onSaveScratchNote(trimmed);
    setDraftText('');
    setCapturedTurnMeta(null);
  };

  const handlePinThought = () => {
    const trimmedDraft = draftText.trim();
    const trimmedAi = latestAiText.trim();
    const textToPin = trimmedDraft || trimmedAi;
    if (!textToPin) return;
    const isUsingFallback = !trimmedDraft;
    const matchesCapturedTurn =
      capturedTurnMeta !== null && trimmedDraft === capturedTurnMeta.text;
    const isAiQuote =
      isUsingFallback || (matchesCapturedTurn && capturedTurnMeta.isAi);
    const sourceTurnId = isUsingFallback
      ? latestAiTurnId
      : matchesCapturedTurn
        ? capturedTurnMeta.turnId
        : undefined;
    onPinNote(textToPin, isAiQuote, sourceTurnId);
    setDraftText('');
    setCapturedTurnMeta(null);
  };

  const recentTurns = useMemo(
    () => [...conversationTurns].reverse().slice(0, 6),
    [conversationTurns]
  );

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
        fill
        style={styles.sheetSurface}
        contentStyle={styles.sheetInner}
      >
        <GestureDetector gesture={panGesture}>
          <View
            style={styles.dragZone}
            onLayout={(e) => {
              const h = Math.round(e.nativeEvent.layout.height);
              if (h > 0 && Math.abs(h - headerHeight) > 1) setHeaderHeight(h);
            }}
          >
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
                  {detent === 'expanded' ? (
                    <Text style={[typography.label, styles.headerKicker]}>
                      Voice Notebook
                    </Text>
                  ) : null}
                  <Text style={[typography.heading, styles.headerTitle]}>
                    {detent === 'half' ? 'Capture' : 'Capture & Pin'}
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
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[
              styles.bodyWrap,
              detent === 'half' && {
                // Visible sheet height at the half detent minus the measured header,
                // so the CTA row always lands fully on screen.
                maxHeight: Math.max(
                  160,
                  metrics.drawerHeight - metrics.halfY - headerHeight - spacing.xs
                ),
              },
            ]}
          >
            <ScrollView
              contentContainerStyle={[
                styles.bodyScroll,
                detent === 'half' && styles.bodyScrollHalf,
                {
                  paddingBottom:
                    detent === 'half'
                      ? spacing.md
                      : Math.max(spacing.xl, bottomInset + spacing.md),
                },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >

              {(
                <View style={styles.turnPickerSection}>
                  <View style={styles.turnPickerHeader}>
                    <Text style={[typography.label, styles.notesKicker]}>
                      From conversation
                    </Text>
                    <Animated.View style={chipAnimatedStyle}>
                      <Pressable
                        testID="capture-ai-thought-chip"
                        accessibilityRole="button"
                        accessibilityLabel="Capture last AI thought"
                        onPress={handleCaptureAiThought}
                        style={styles.captureChip}
                      >
                        <View style={styles.captureChipDot} />
                        <Text style={[typography.button, styles.captureChipText]}>
                          Capture latest
                        </Text>
                      </Pressable>
                    </Animated.View>
                  </View>
                  {recentTurns.length > 0 ? (
                  <View style={styles.stripWrap}>
                  <ScrollView
                    horizontal
                    testID="capture-conversation-strip"
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.turnChipRow}
                  >
                    {recentTurns.map((turn) => (
                      <Pressable
                        key={turn.id}
                        testID={`capture-turn-chip-${turn.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Capture ${turn.role} message`}
                        onPress={() => handleCaptureTurnText(turn.text, turn.id, turn.role)}
                        style={[
                          styles.turnChip,
                          turn.role === 'assistant'
                            ? styles.turnChipAi
                            : styles.turnChipUser,
                        ]}
                      >
                        <Text style={[typography.label, styles.turnChipRole]}>
                          {turn.role === 'assistant' ? 'Vizzy' : 'You'}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[typography.caption, styles.turnChipText]}
                        >
                          {turn.text}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <LinearGradient
                    pointerEvents="none"
                    colors={['rgba(248, 251, 253, 0)', 'rgba(248, 251, 253, 0.96)']}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.stripFade}
                  />
                  </View>
                  ) : null}
                </View>
              )}

              <TextInput
                testID="voice-draft-input"
                value={draftText}
                onChangeText={(val) => {
                  setDraftText(val);
                  if (!val.trim()) setCapturedTurnMeta(null);
                }}
                placeholder="Jot a thought during voice mode…"
                placeholderTextColor={colors.navyMuted}
                multiline
                style={[
                  typography.body,
                  styles.input,
                  detent === 'half' && styles.inputHalf,
                ]}
              />

              <View style={styles.ctaRow}>
                {onSaveScratchNote ? (
                  <TactileButton
                    testID="save-scratch-note-button"
                    label="Save Note"
                    variant="glass"
                    disabled={!draftText.trim()}
                    onPress={handleSaveScratchOnly}
                    style={styles.ctaButton}
                  />
                ) : null}
                <TactileButton
                  testID="pin-to-journal-button"
                  label="Pin to Journal"
                  variant="navy"
                  onPress={handlePinThought}
                  style={styles.ctaButton}
                />
              </View>

              <View style={styles.notesSection}>
                <Text style={[typography.label, styles.notesKicker]}>
                  Session Notes ({scratchNotes.length})
                </Text>
                <View testID="scratch-notes-list" style={styles.notesList}>
                  {scratchNotes.length === 0 ? (
                    <Text style={[typography.caption, styles.emptyNotes]}>
                      Notes saved or pinned from this conversation appear here.
                    </Text>
                  ) : (
                    scratchNotes.map((note) => {
                      const isEditingThis = editingNoteId === note.id;
                      return (
                        <View
                          key={note.id}
                          testID={`scratch-note-item-${note.id}`}
                          style={styles.noteRow}
                        >
                          {isEditingThis ? (
                            <View style={styles.noteEditWrap}>
                              <TextInput
                                testID={`scratch-note-input-${note.id}`}
                                value={editingNoteText}
                                onChangeText={setEditingNoteText}
                                multiline
                                autoFocus
                                style={[typography.body, styles.noteEditInput]}
                              />
                              <View style={styles.noteActionsRow}>
                                <Pressable
                                  testID={`scratch-note-cancel-${note.id}`}
                                  accessibilityRole="button"
                                  onPress={() => {
                                    setEditingNoteId(null);
                                    setEditingNoteText('');
                                  }}
                                  style={styles.noteActionPill}
                                >
                                  <Text style={[typography.caption, styles.noteActionText]}>
                                    Cancel
                                  </Text>
                                </Pressable>
                                <Pressable
                                  testID={`scratch-note-save-${note.id}`}
                                  accessibilityRole="button"
                                  onPress={() => {
                                    const next = editingNoteText.trim();
                                    if (next && onUpdateScratchNote) {
                                      void triggerLightHaptic();
                                      onUpdateScratchNote(note.id, next);
                                    }
                                    setEditingNoteId(null);
                                    setEditingNoteText('');
                                  }}
                                  style={[styles.noteActionPill, styles.noteSavePill]}
                                >
                                  <Text style={[typography.caption, styles.noteSaveText]}>
                                    Save
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          ) : (
                            <>
                              <Text style={[typography.body, styles.noteText]}>
                                {note.text}
                              </Text>
                              <View style={styles.noteFooterRow}>
                                {note.pinnedItemId ? (
                                  <View style={styles.pinnedBadge}>
                                    <Text style={[typography.label, styles.pinnedBadgeText]}>
                                      Pinned
                                    </Text>
                                  </View>
                                ) : onPromoteScratchNote ? (
                                  <Pressable
                                    testID={`scratch-note-pin-${note.id}`}
                                    accessibilityRole="button"
                                    onPress={() => {
                                      void triggerLightHaptic();
                                      onPromoteScratchNote(note.id);
                                    }}
                                    style={[styles.noteActionPill, styles.notePinPill]}
                                  >
                                    <Text style={[typography.caption, styles.notePinText]}>
                                      Pin to Journal
                                    </Text>
                                  </Pressable>
                                ) : null}

                                <View style={styles.noteActionsRow}>
                                  {onUpdateScratchNote ? (
                                    <Pressable
                                      testID={`scratch-note-edit-${note.id}`}
                                      accessibilityRole="button"
                                      onPress={() => {
                                        void triggerLightHaptic();
                                        setEditingNoteId(note.id);
                                        setEditingNoteText(note.text);
                                      }}
                                      style={styles.noteActionPill}
                                    >
                                      <Text style={[typography.caption, styles.noteActionText]}>
                                        Edit
                                      </Text>
                                    </Pressable>
                                  ) : null}
                                  {onRemoveScratchNote ? (
                                    <Pressable
                                      testID={`scratch-note-delete-${note.id}`}
                                      accessibilityRole="button"
                                      onPress={() => {
                                        void triggerLightHaptic();
                                        onRemoveScratchNote(note.id);
                                      }}
                                      style={styles.noteActionPill}
                                    >
                                      <Text style={[typography.caption, styles.noteActionText]}>
                                        Remove
                                      </Text>
                                    </Pressable>
                                  ) : null}
                                </View>
                              </View>
                            </>
                          )}
                        </View>
                      );
                    })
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
  bodyScrollHalf: {
    gap: spacing.sm,
  },
  captureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.tealWash,
    borderWidth: 1,
    borderColor: 'rgba(43, 184, 196, 0.4)',
  },
  turnPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  stripWrap: {
    position: 'relative',
  },
  stripFade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 36,
  },
  captureChipDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.tealDeep,
  },
  captureChipText: {
    color: colors.navyPrimary,
    fontSize: 12,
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
  inputHalf: {
    minHeight: 60,
    paddingVertical: spacing.sm,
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
  turnPickerSection: {
    gap: spacing.xs,
  },
  turnChipRow: {
    gap: spacing.xs + 2,
    paddingRight: spacing.xl,
  },
  turnChip: {
    maxWidth: 200,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.chip,
    borderWidth: 1,
    gap: 1,
  },
  turnChipAi: {
    backgroundColor: colors.tealWash,
    borderColor: 'rgba(43, 184, 196, 0.35)',
  },
  turnChipUser: {
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderColor: colors.glassSubtleBorder,
  },
  turnChipRole: {
    color: colors.tealDeep,
    fontSize: 9,
  },
  turnChipText: {
    color: colors.navyPrimary,
    fontSize: 12,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  ctaButton: {
    flex: 1,
  },
  noteFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  noteActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  noteActionPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
  },
  noteActionText: {
    color: colors.navySecondary,
    fontSize: 11,
    fontFamily: fontFamilies.sansMedium,
  },
  notePinPill: {
    backgroundColor: colors.tealWash,
    borderWidth: 1,
    borderColor: 'rgba(43, 184, 196, 0.35)',
  },
  notePinText: {
    color: colors.navyPrimary,
    fontSize: 11,
    fontFamily: fontFamilies.sansSemiBold,
  },
  noteEditWrap: {
    gap: spacing.xs + 2,
  },
  noteEditInput: {
    minHeight: 58,
    padding: spacing.sm,
    borderRadius: radii.chip - 2,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: colors.tealDeep,
    color: colors.navyPrimary,
    textAlignVertical: 'top',
  },
  noteSavePill: {
    backgroundColor: colors.navyPrimary,
  },
  noteSaveText: {
    color: colors.white,
    fontSize: 11,
    fontFamily: fontFamilies.sansSemiBold,
  },
});
