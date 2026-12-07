import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  LayoutChangeEvent,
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
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { CanvasCardTint, CanvasItem } from '../types/app';
import { colors, radii, shadows, spacing, springs } from '../theme/tokens';
import { fontFamilies, typography } from '../theme/typography';
import { useAppStore } from '../store/appStore';
import { triggerLightHaptic } from '../utils/haptics';
import { GlassSurface } from '../components/ui/GlassSurface';
import { TactileButton } from '../components/ui/TactileButton';
import { CanvasCard } from '../components/journal/CanvasCard';
import { DottedCanvasGrid } from '../components/journal/DottedCanvasGrid';
import { JournalActionBar } from '../components/journal/JournalActionBar';
import { ImagePickerSheet } from '../components/journal/ImagePickerSheet';
import { MoodboardPreset } from '../components/journal/moodboardPresets';
import { formatJournalDateLabel } from '../data/seedContent';
import {
  CANVAS_BOARD_WIDTH,
  CANVAS_DEFAULT_ZOOM,
  CARD_TINT_ORDER,
  clampBoardPan,
  clampZoom,
  computeBoardHeight,
  shouldContractFromPinch,
  shouldExpandFromPinch,
} from '../components/journal/canvasGeometry';

export const JournalScreen: React.FC = () => {
  const activeTab = useAppStore((s) => s.activeTab);
  const canvasItems = useAppStore((s) => s.canvasItems);
  const journalMode = useAppStore((s) => s.journalMode);
  const setJournalMode = useAppStore((s) => s.setJournalMode);
  const toggleJournalMode = useAppStore((s) => s.toggleJournalMode);
  const addCanvasCard = useAppStore((s) => s.addCanvasCard);
  const updateCanvasItem = useAppStore((s) => s.updateCanvasItem);
  const removeCanvasItem = useAppStore((s) => s.removeCanvasItem);
  const bringCanvasItemToFront = useAppStore((s) => s.bringCanvasItemToFront);
  const tidyCanvasItems = useAppStore((s) => s.tidyCanvasItems);

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteTint, setNoteTint] = useState<CanvasCardTint>('porcelain');
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [viewport, setViewport] = useState({ width: 390, height: 640 });

  const boardHeight = useMemo(() => computeBoardHeight(canvasItems), [canvasItems]);

  const boardTranslateX = useSharedValue(0);
  const boardTranslateY = useSharedValue(0);
  const boardScale = useSharedValue(CANVAS_DEFAULT_ZOOM);
  const panStartX = useSharedValue(0);
  const panStartY = useSharedValue(0);
  const pinchStartScale = useSharedValue(CANVAS_DEFAULT_ZOOM);
  const viewportSV = useSharedValue({ width: 390, height: 640 });
  const boardHeightSV = useSharedValue(boardHeight);

  useEffect(() => {
    boardHeightSV.value = boardHeight;
  }, [boardHeight, boardHeightSV]);

  const syncZoomPercent = useCallback((scale: number) => {
    setZoomPercent(Math.round(scale * 100));
  }, []);

  const resetBoardTransform = useCallback(() => {
    boardScale.value = withSpring(CANVAS_DEFAULT_ZOOM, springs.gentle);
    boardTranslateX.value = withSpring(0, springs.gentle);
    boardTranslateY.value = withSpring(0, springs.gentle);
    syncZoomPercent(CANVAS_DEFAULT_ZOOM);
  }, [boardScale, boardTranslateX, boardTranslateY, syncZoomPercent]);

  const handleToggleMode = useCallback(() => {
    const next = toggleJournalMode();
    if (next === 'expanded') {
      resetBoardTransform();
    }
  }, [toggleJournalMode, resetBoardTransform]);

  const handleExpandFromPinch = useCallback(() => {
    if (journalMode !== 'expanded') {
      void triggerLightHaptic();
      setJournalMode('expanded');
      resetBoardTransform();
    }
  }, [journalMode, setJournalMode, resetBoardTransform]);

  const handleContractFromPinch = useCallback(() => {
    if (journalMode !== 'compact') {
      void triggerLightHaptic();
      setJournalMode('compact');
    }
  }, [journalMode, setJournalMode]);

  const handleViewportLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setViewport({ width, height });
      viewportSV.value = { width, height };
    }
  };

  const compactPinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .enabled(journalMode === 'compact')
        .onEnd((event) => {
          'worklet';
          if (shouldExpandFromPinch(event.scale)) {
            runOnJS(handleExpandFromPinch)();
          }
        }),
    [journalMode, handleExpandFromPinch]
  );

  const boardPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(journalMode === 'expanded')
        .minDistance(6)
        .onStart(() => {
          'worklet';
          panStartX.value = boardTranslateX.value;
          panStartY.value = boardTranslateY.value;
        })
        .onUpdate((event) => {
          'worklet';
          const clamped = clampBoardPan(
            panStartX.value + event.translationX,
            panStartY.value + event.translationY,
            boardScale.value,
            viewportSV.value.width,
            viewportSV.value.height,
            boardHeightSV.value
          );
          boardTranslateX.value = clamped.x;
          boardTranslateY.value = clamped.y;
        }),
    [journalMode, panStartX, panStartY, boardTranslateX, boardTranslateY, boardScale, viewportSV, boardHeightSV]
  );

  const boardPinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .enabled(journalMode === 'expanded')
        .onStart(() => {
          'worklet';
          pinchStartScale.value = boardScale.value;
        })
        .onUpdate((event) => {
          'worklet';
          const next = clampZoom(pinchStartScale.value * event.scale);
          boardScale.value = next;
          runOnJS(syncZoomPercent)(next);
        })
        .onEnd((event) => {
          'worklet';
          const combinedScale = clampZoom(pinchStartScale.value * event.scale);
          if (shouldContractFromPinch(combinedScale)) {
            runOnJS(handleContractFromPinch)();
          }
        }),
    [journalMode, pinchStartScale, boardScale, syncZoomPercent, handleContractFromPinch]
  );

  const spatialBoardGesture = useMemo(
    () => Gesture.Simultaneous(boardPanGesture, boardPinchGesture),
    [boardPanGesture, boardPinchGesture]
  );

  const boardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: boardTranslateX.value },
      { translateY: boardTranslateY.value },
      { scale: boardScale.value },
    ],
  }));

  const handleAdjustZoom = (delta: number) => {
    void triggerLightHaptic();
    const next = clampZoom(boardScale.value + delta);
    boardScale.value = withSpring(next, springs.tactile);
    const clampedPan = clampBoardPan(
      boardTranslateX.value,
      boardTranslateY.value,
      next,
      viewport.width,
      viewport.height,
      boardHeight
    );
    boardTranslateX.value = withSpring(clampedPan.x, springs.tactile);
    boardTranslateY.value = withSpring(clampedPan.y, springs.tactile);
    syncZoomPercent(next);
  };

  const handleSubmitNote = () => {
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    Keyboard.dismiss();
    const created = addCanvasCard({
      type: 'text',
      tint: noteTint,
      content: trimmed,
    });
    if (created) {
      setSelectedCardId(created.id);
    }
    setNoteDraft('');
    setShowNoteComposer(false);
  };

  const handleSelectPreset = (preset: MoodboardPreset, caption?: string) => {
    const created = addCanvasCard({
      type: 'image',
      tint: preset.recommendedTint,
      presetId: preset.id,
      content: caption || preset.defaultCaption,
      caption: caption || preset.defaultCaption,
    });
    if (created) {
      setSelectedCardId(created.id);
    }
  };

  const handleSelectCustomUri = (uri: string, caption: string, tint: CanvasCardTint) => {
    const created = addCanvasCard({
      type: 'image',
      tint,
      imageUri: uri,
      content: caption,
      caption,
    });
    if (created) {
      setSelectedCardId(created.id);
    }
  };

  const handleTidyLayout = useCallback(() => {
    tidyCanvasItems(24);
    resetBoardTransform();
  }, [tidyCanvasItems, resetBoardTransform]);

  const handleOpenNoteComposer = useCallback(() => {
    setShowNoteComposer(true);
  }, []);

  const handleOpenImagePicker = useCallback(() => {
    setShowImagePicker(true);
  }, []);

  const [journalDateLabel, setJournalDateLabel] = useState(() =>
    formatJournalDateLabel()
  );

  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout> | null = null;

    const syncDateLabel = () => {
      const next = formatJournalDateLabel();
      setJournalDateLabel((prev) => (prev === next ? prev : next));
    };

    const scheduleMidnightRefresh = () => {
      if (midnightTimer) {
        clearTimeout(midnightTimer);
      }
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        0,
        50
      );
      const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
      midnightTimer = setTimeout(() => {
        syncDateLabel();
        scheduleMidnightRefresh();
      }, delayMs);
    };

    syncDateLabel();
    scheduleMidnightRefresh();

    const appStateSub = AppState.addEventListener?.('change', (nextState) => {
      if (nextState === 'active') {
        syncDateLabel();
        scheduleMidnightRefresh();
      }
    });

    return () => {
      if (midnightTimer) {
        clearTimeout(midnightTimer);
      }
      appStateSub?.remove?.();
    };
  }, [activeTab]);

  const handleFocusEditedCard = useCallback(
    (item: CanvasItem) => {
      const scale = boardScale.value;
      const currentScreenY = boardTranslateY.value + item.y * scale;
      const estimatedBottomScreenY = currentScreenY + 210 * scale;
      const safeThreshold = Math.min(310, viewport.height * 0.46);
      if (estimatedBottomScreenY > safeThreshold || currentScreenY < 12) {
        const targetTranslateY = 20 - item.y * scale;
        const clamped = clampBoardPan(
          boardTranslateX.value,
          targetTranslateY,
          scale,
          viewport.width,
          viewport.height,
          boardHeight
        );
        boardTranslateX.value = withSpring(clamped.x, springs.tactile);
        boardTranslateY.value = withSpring(clamped.y, springs.tactile);
      }
    },
    [boardScale, boardTranslateX, boardTranslateY, viewport, boardHeight]
  );

  const isExpanded = journalMode === 'expanded';
  const compactMaxWidth = Math.max(240, viewport.width - spacing.lg * 2);

  return (
    <View
      testID="journal-screen-shell"
      onLayout={handleViewportLayout}
      style={styles.root}
    >
      {!isExpanded ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
          style={styles.root}
        >
          <GestureDetector gesture={compactPinchGesture}>
            <ScrollView
              testID="journal-compact-view"
              contentContainerStyle={styles.compactContainer}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
            <View style={styles.header}>
              <Text testID="journal-date-label" style={[typography.editorialDate, styles.dateLabel]}>
                {journalDateLabel}
              </Text>
              <Text style={[typography.editorialTitle, styles.title]}>
                Multimodal Journal
              </Text>
              <Text style={[typography.caption, styles.subtitle]}>
                {canvasItems.length} curated cards · tap a card to style or expand into spatial canvas
              </Text>
            </View>

            <View style={styles.cardsStack}>
              {canvasItems.map((item) => (
                <CanvasCard
                  key={item.id}
                  item={item}
                  isExpanded={false}
                  compactMaxWidth={compactMaxWidth}
                  boardZoom={boardScale}
                  boardHeight={boardHeight}
                  isSelected={selectedCardId === item.id}
                  onSelect={setSelectedCardId}
                  onBringToFront={bringCanvasItemToFront}
                  onUpdateItem={updateCanvasItem}
                  onRemoveItem={removeCanvasItem}
                />
              ))}
            </View>
            </ScrollView>
          </GestureDetector>
        </KeyboardAvoidingView>
      ) : (
        <KeyboardAvoidingView
          testID="journal-expanded-view"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
          style={styles.expandedStage}
        >
          <GlassSurface
            testID="spatial-canvas-hud"
            variant="elevated"
            borderRadius={radii.card}
            style={styles.hudPill}
            contentStyle={styles.hudInner}
          >
            <Text style={[typography.caption, styles.hudTitle]}>
              Spatial Canvas · {canvasItems.length} items
            </Text>
            <View style={styles.hudControls}>
              <Pressable
                testID="canvas-zoom-out-button"
                accessibilityRole="button"
                accessibilityLabel="Zoom out"
                onPress={() => handleAdjustZoom(-0.2)}
                style={styles.hudChip}
              >
                <Text style={[typography.button, styles.hudChipText]}>−</Text>
              </Pressable>
              <Text testID="canvas-zoom-label" style={[typography.caption, styles.zoomText]}>
                {zoomPercent}%
              </Text>
              <Pressable
                testID="canvas-zoom-in-button"
                accessibilityRole="button"
                accessibilityLabel="Zoom in"
                onPress={() => handleAdjustZoom(0.2)}
                style={styles.hudChip}
              >
                <Text style={[typography.button, styles.hudChipText]}>+</Text>
              </Pressable>
              <Pressable
                testID="canvas-reset-view-button"
                accessibilityRole="button"
                accessibilityLabel="Reset canvas view"
                onPress={() => {
                  void triggerLightHaptic();
                  resetBoardTransform();
                }}
                style={styles.hudChip}
              >
                <Text style={[typography.caption, styles.hudChipText]}>Reset</Text>
              </Pressable>
            </View>
          </GlassSurface>

          <GestureDetector gesture={spatialBoardGesture}>
            <View testID="spatial-canvas-viewport" style={styles.canvasViewport}>
              <Animated.View
                testID="spatial-canvas-board"
                style={[
                  styles.canvasBoard,
                  {
                    width: CANVAS_BOARD_WIDTH,
                    height: boardHeight,
                  },
                  boardAnimatedStyle,
                ]}
              >
                <DottedCanvasGrid
                  width={CANVAS_BOARD_WIDTH}
                  height={boardHeight}
                />

                <Pressable
                  accessibilityLabel="Clear card selection"
                  style={StyleSheet.absoluteFill}
                  onPress={() => setSelectedCardId(null)}
                />

                {canvasItems.map((item) => (
                  <CanvasCard
                    key={item.id}
                    item={item}
                    isExpanded
                    boardZoom={boardScale}
                    boardHeight={boardHeight}
                    isSelected={selectedCardId === item.id}
                    onSelect={setSelectedCardId}
                    onBringToFront={bringCanvasItemToFront}
                    onStartEditing={handleFocusEditedCard}
                    onUpdateItem={updateCanvasItem}
                    onRemoveItem={removeCanvasItem}
                  />
                ))}
              </Animated.View>
            </View>
          </GestureDetector>
        </KeyboardAvoidingView>
      )}

      {showNoteComposer ? (
        <KeyboardAvoidingView
          testID="journal-note-composer"
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
          style={styles.composerOverlay}
        >
          <Pressable
            accessibilityLabel="Dismiss note composer"
            style={StyleSheet.absoluteFill}
            onPress={() => {
              Keyboard.dismiss();
              setShowNoteComposer(false);
            }}
          />
          <GlassSurface
            variant="elevated"
            borderRadius={radii.sheet}
            style={[styles.composerSheet, shadows.floating]}
            contentStyle={styles.composerInner}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              bounces={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.composerScrollContent}
            >
              <View style={styles.composerHeader}>
                <Text style={[typography.heading, styles.composerTitle]}>
                  New Journal Card
                </Text>
                <View style={styles.composerHeaderActions}>
                  <Pressable
                    testID="journal-note-composer-done"
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss keyboard"
                    onPress={() => Keyboard.dismiss()}
                    style={styles.hudChip}
                  >
                    <Text style={[typography.caption, styles.hudChipText]}>Done</Text>
                  </Pressable>
                  <Pressable
                    testID="journal-note-composer-cancel"
                    accessibilityRole="button"
                    onPress={() => {
                      Keyboard.dismiss();
                      setShowNoteComposer(false);
                    }}
                    style={styles.hudChip}
                  >
                    <Text style={[typography.caption, styles.hudChipText]}>Cancel</Text>
                  </Pressable>
                </View>
              </View>

              <TextInput
                testID="journal-note-composer-input"
                value={noteDraft}
                onChangeText={setNoteDraft}
                multiline
                autoFocus
                placeholder="Capture a visual reflection, room note, or creative seed..."
                placeholderTextColor={colors.navyMuted}
                style={[typography.body, styles.composerInput]}
              />

              <View style={styles.tintSelectorRow}>
                {CARD_TINT_ORDER.map((tint) => (
                  <Pressable
                    key={tint}
                    testID={`composer-tint-${tint}`}
                    accessibilityRole="button"
                    onPress={() => {
                      void triggerLightHaptic();
                      setNoteTint(tint);
                    }}
                    style={[
                      styles.tintPill,
                      noteTint === tint && styles.tintPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        styles.tintPillText,
                        noteTint === tint && styles.tintPillTextActive,
                      ]}
                    >
                      {tint === 'teal'
                        ? 'Icy Teal'
                        : tint === 'navy'
                          ? 'Navy'
                          : 'Porcelain'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TactileButton
                testID="journal-note-composer-submit"
                label="Pin Card to Board"
                variant="navy"
                disabled={!noteDraft.trim()}
                onPress={handleSubmitNote}
              />
            </ScrollView>
          </GlassSurface>
        </KeyboardAvoidingView>
      ) : null}

      <ImagePickerSheet
        visible={showImagePicker}
        onClose={() => setShowImagePicker(false)}
        onSelectPreset={handleSelectPreset}
        onSelectCustomUri={handleSelectCustomUri}
      />

      <JournalActionBar
        journalMode={journalMode}
        onAddNote={handleOpenNoteComposer}
        onAddImage={handleOpenImagePicker}
        onToggleMode={handleToggleMode}
        onTidyLayout={handleTidyLayout}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  compactContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: 108,
    gap: spacing.md,
  },
  header: {
    gap: 4,
    paddingVertical: spacing.xs,
  },
  dateLabel: {
    color: colors.tealDeep,
  },
  title: {
    color: colors.navyPrimary,
  },
  subtitle: {
    color: colors.navyMuted,
  },
  cardsStack: {
    gap: spacing.md,
  },
  expandedStage: {
    flex: 1,
    paddingHorizontal: spacing.sm,
    paddingBottom: 88,
    gap: spacing.xs,
  },
  hudPill: {
    alignSelf: 'center',
    maxWidth: '100%',
    zIndex: 30,
  },
  hudInner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    gap: spacing.sm,
  },
  hudTitle: {
    color: colors.navyPrimary,
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 12,
  },
  hudControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  hudChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
  },
  hudChipText: {
    color: colors.navyPrimary,
    fontSize: 12,
    fontFamily: fontFamilies.sansSemiBold,
  },
  zoomText: {
    color: colors.navySecondary,
    fontFamily: fontFamilies.sansSemiBold,
    minWidth: 40,
    textAlign: 'center',
  },
  canvasViewport: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radii.sheet,
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    backgroundColor: 'rgba(246, 249, 252, 0.45)',
  },
  canvasBoard: {
    position: 'relative',
    transformOrigin: 'top left',
  },
  composerOverlay: {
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
  composerSheet: {
    width: '100%',
    maxHeight: '88%',
  },
  composerInner: {
    padding: spacing.lg,
  },
  composerScrollContent: {
    gap: spacing.md,
  },
  composerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  composerHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  composerTitle: {
    color: colors.navyPrimary,
  },
  composerInput: {
    minHeight: 88,
    padding: spacing.md,
    borderRadius: radii.chip,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    color: colors.navyPrimary,
    textAlignVertical: 'top',
  },
  tintSelectorRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  tintPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tintPillActive: {
    backgroundColor: colors.tealWash,
    borderColor: colors.tealDeep,
  },
  tintPillText: {
    color: colors.navySecondary,
    fontFamily: fontFamilies.sansMedium,
  },
  tintPillTextActive: {
    color: colors.navyPrimary,
    fontFamily: fontFamilies.sansSemiBold,
  },
});
