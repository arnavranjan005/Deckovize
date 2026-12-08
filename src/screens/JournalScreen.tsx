import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  withTiming,
} from 'react-native-reanimated';
import { CanvasCardTint, CanvasItem } from '../types/app';
import { colors, radii, shadows, spacing, springs } from '../theme/tokens';
import { fontFamilies, typography } from '../theme/typography';
import { appStore, useAppStore } from '../store/appStore';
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
  CANVAS_MIN_ZOOM,
  CARD_TINT_ORDER,
  CardRect,
  CardTransitionDelta,
  clampBoardPan,
  clampZoom,
  computeBoardFitTransform,
  computeBoardHeight,
  computeCardTransitionDelta,
  estimateCompactCardRects,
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
  const [transitionDeltas, setTransitionDeltas] = useState<
    Record<string, CardTransitionDelta>
  >({});
  const [isTransitioning, setIsTransitioning] = useState(false);

  const compactScrollYRef = useRef(0);
  const compactStackTopRef = useRef(112);
  const compactCardRectsRef = useRef<Record<string, CardRect>>({});
  const expandedViewportOffsetRef = useRef<{ x: number; y: number }>({
    x: spacing.sm,
    y: 52,
  });
  const canvasViewportSizeRef = useRef<{ width: number; height: number } | null>(null);
  // Size used by the last automatic fit, so a late real layout can correct it.
  const lastAutoFitRef = useRef<{ width: number; height: number; at: number } | null>(null);
  const transitionCounterRef = useRef(0);
  // Cards present at launch are "seen"; anything added later (e.g. pinned from
  // Voice) plays a staggered entrance the next time the journal is on screen.
  const seenCardIdsRef = useRef<Set<string>>(new Set(canvasItems.map((i) => i.id)));
  const [entranceTimes, setEntranceTimes] = useState<Record<string, number>>({});

  useEffect(() => {
    if (activeTab !== 'journal') return;
    const fresh = canvasItems.filter((i) => !seenCardIdsRef.current.has(i.id));
    if (fresh.length === 0) return;
    const now = Date.now();
    const next: Record<string, number> = {};
    fresh.forEach((item, idx) => {
      seenCardIdsRef.current.add(item.id);
      next[item.id] = now + idx * 90;
    });
    setEntranceTimes((prev) => ({ ...prev, ...next }));
  }, [activeTab, canvasItems]);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const boardHeight = useMemo(() => computeBoardHeight(canvasItems), [canvasItems]);

  const boardTranslateX = useSharedValue(0);
  const boardTranslateY = useSharedValue(0);
  const boardScale = useSharedValue(CANVAS_DEFAULT_ZOOM);
  const hudFade = useSharedValue(1);
  const gridFade = useSharedValue(1);
  const panStartX = useSharedValue(0);
  const panStartY = useSharedValue(0);
  const pinchStartScale = useSharedValue(CANVAS_DEFAULT_ZOOM);
  const pinchStart = useSharedValue({ tx: 0, ty: 0, fx: 0, fy: 0 });
  const pinchLastSpread = useSharedValue(1);
  const pinchPrevScale = useSharedValue(1);
  const boardPinchActive = useSharedValue(false);
  const viewportSV = useSharedValue({ width: 390, height: 640 });
  const boardHeightSV = useSharedValue(boardHeight);

  useEffect(() => {
    boardHeightSV.value = boardHeight;
  }, [boardHeight, boardHeightSV]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const syncZoomPercent = useCallback((scale: number) => {
    setZoomPercent(Math.round(scale * 100));
  }, []);

  const getCanvasViewportSize = useCallback(() => {
    return (
      canvasViewportSizeRef.current ?? {
        width: viewport.width - spacing.sm * 2,
        height: viewport.height - expandedViewportOffsetRef.current.y - 96,
      }
    );
  }, [viewport.width, viewport.height]);

  /** Frames every card in the canvas viewport (overview), never above 100%. */
  const fitBoardToView = useCallback(
    (animate = true, items = canvasItems) => {
      const size = getCanvasViewportSize();
      const fit = computeBoardFitTransform(items, size.width, size.height);
      lastAutoFitRef.current = { ...size, at: Date.now() };
      if (animate) {
        boardScale.value = withSpring(fit.zoom, springs.gentle);
        boardTranslateX.value = withSpring(fit.x, springs.gentle);
        boardTranslateY.value = withSpring(fit.y, springs.gentle);
      } else {
        boardScale.value = fit.zoom;
        boardTranslateX.value = fit.x;
        boardTranslateY.value = fit.y;
      }
      syncZoomPercent(fit.zoom);
      return fit;
    },
    [canvasItems, getCanvasViewportSize, boardScale, boardTranslateX, boardTranslateY, syncZoomPercent]
  );

  const prepareModeTransition = useCallback(
    (nextMode: 'compact' | 'expanded') => {
      transitionCounterRef.current += 1;
      const transitionKey = transitionCounterRef.current;
      const fallbackCompact = estimateCompactCardRects(
        canvasItems,
        viewport.width,
        spacing.lg
      );
      const compactMax = Math.max(240, viewport.width - spacing.lg * 2);
      const deltas: Record<string, CardTransitionDelta> = {};
      const expOrigin = expandedViewportOffsetRef.current;

      if (nextMode === 'expanded') {
        const fit = fitBoardToView(false);
        hudFade.value = 0;
        hudFade.value = withTiming(1, { duration: 280 });
        gridFade.value = 0.2;
        gridFade.value = withTiming(1, { duration: 320 });

        for (const item of canvasItems) {
          const measured = compactCardRectsRef.current[item.id];
          const fromRect: CardRect = measured
            ? {
                x: measured.x + spacing.lg,
                y:
                  compactStackTopRef.current +
                  measured.y -
                  compactScrollYRef.current,
                width: measured.width,
                height: measured.height,
              }
            : (fallbackCompact[item.id] ?? {
                x: spacing.lg,
                y: 120,
                width: compactMax,
                height: 180,
              });
          const toRect: CardRect = {
            x: expOrigin.x + fit.x + item.x * fit.zoom,
            y: expOrigin.y + fit.y + item.y * fit.zoom,
            width: item.width * fit.zoom,
            height: fromRect.height,
          };
          const screenDelta = computeCardTransitionDelta({
            item,
            toExpanded: true,
            fromRect,
            toRect,
            transitionKey,
          });
          // Cards live inside the scaled board, so convert the screen-space
          // morph offsets into board-local units.
          deltas[item.id] = {
            ...screenDelta,
            dx: screenDelta.dx / fit.zoom,
            dy: screenDelta.dy / fit.zoom,
            fromWidth: Math.max(140, Math.round(fromRect.width / fit.zoom)),
          };
        }
      } else {
        const scale = boardScale.value;
        const tx = boardTranslateX.value;
        const ty = boardTranslateY.value;

        for (const item of canvasItems) {
          const measured = compactCardRectsRef.current[item.id];
          const fromRect: CardRect = {
            x: expOrigin.x + tx + item.x * scale,
            y: expOrigin.y + ty + item.y * scale,
            width: item.width * scale,
            height: measured?.height ?? 180,
          };
          const toRect: CardRect = measured
            ? {
                x: measured.x + spacing.lg,
                y: compactStackTopRef.current + measured.y,
                width: measured.width,
                height: measured.height,
              }
            : (fallbackCompact[item.id] ?? {
                x: spacing.lg,
                y: 120,
                width: compactMax,
                height: 180,
              });
          deltas[item.id] = computeCardTransitionDelta({
            item,
            toExpanded: false,
            fromRect,
            toRect,
            transitionKey,
          });
        }
      }

      setTransitionDeltas(deltas);
      setIsTransitioning(true);
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      transitionTimerRef.current = setTimeout(() => {
        setIsTransitioning(false);
      }, 420);
    },
    [
      canvasItems,
      viewport.width,
      fitBoardToView,
      hudFade,
      gridFade,
      boardScale,
      boardTranslateX,
      boardTranslateY,
    ]
  );

  const handleCompactCardLayout = useCallback((id: string, rect: CardRect) => {
    compactCardRectsRef.current[id] = rect;
  }, []);

  const handleToggleMode = useCallback(() => {
    const nextMode = journalMode === 'compact' ? 'expanded' : 'compact';
    prepareModeTransition(nextMode);
    toggleJournalMode();
  }, [journalMode, prepareModeTransition, toggleJournalMode]);

  const handleExpandFromPinch = useCallback(() => {
    if (journalMode !== 'expanded') {
      void triggerLightHaptic();
      prepareModeTransition('expanded');
      setJournalMode('expanded');
    }
  }, [journalMode, prepareModeTransition, setJournalMode]);

  const handleContractFromPinch = useCallback(() => {
    if (journalMode !== 'compact') {
      void triggerLightHaptic();
      prepareModeTransition('compact');
      setJournalMode('compact');
    }
  }, [journalMode, prepareModeTransition, setJournalMode]);

  const handleViewportLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setViewport({ width, height });
      viewportSV.value = { width, height };
    }
  };

  const compactPinchFired = useSharedValue(false);  const compactPinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .enabled(journalMode === 'compact')
        .onStart(() => {
          'worklet';
          compactPinchFired.value = false;
        })
        // Expand as soon as the spread passes the threshold, while the fingers
        // are still moving — feels immediate, and doesn't rely on the end event.
        .onUpdate((event) => {
          'worklet';
          if (!compactPinchFired.value && shouldExpandFromPinch(event.scale)) {
            compactPinchFired.value = true;
            runOnJS(handleExpandFromPinch)();
          }
        }),
    [journalMode, handleExpandFromPinch, compactPinchFired]
  );

  // The pad's ScrollView is driven through Gesture.Native() and composed with
  // the pinch, so the gesture system runs both together. Left to itself, the
  // native ScrollView on Android claims any vertically-drifting two-finger touch
  // and the pinch-to-expand never fires.
  const compactGesture = useMemo(
    () => Gesture.Simultaneous(Gesture.Native(), compactPinchGesture),
    [compactPinchGesture]
  );

  const boardPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(journalMode === 'expanded')
        .minDistance(6)
        .maxPointers(1)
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
        .onStart((event) => {
          'worklet';
          pinchStartScale.value = boardScale.value;
          pinchStart.value = { tx: 0, ty: 0, fx: event.focalX, fy: event.focalY };
          pinchPrevScale.value = event.scale;
          boardPinchActive.value = true;
        })
        .onFinalize(() => {
          'worklet';
          boardPinchActive.value = false;
        })
        .onUpdate((event) => {
          'worklet';
          // Incremental: apply only the change since the last frame, keeping the
          // board point under the fingers fixed (the board scales from its
          // top-left) and letting a two-finger drift pan it. Android reports
          // `scale` from first touch, not from activation, so absolute math drifts.
          // When one finger lifts, a last update arrives with the focal point
          // jumped to the remaining finger; following it would shove the board.
          if (event.numberOfPointers < 2) return;
          const prevZoom = boardScale.value;
          const step = event.scale / Math.max(0.0001, pinchPrevScale.value);
          pinchPrevScale.value = event.scale;
          const next = clampZoom(prevZoom * step);
          const ratio = next / prevZoom;
          const prev = pinchStart.value;
          pinchStart.value = { tx: 0, ty: 0, fx: event.focalX, fy: event.focalY };
          const clamped = clampBoardPan(
            event.focalX - (prev.fx - boardTranslateX.value) * ratio,
            event.focalY - (prev.fy - boardTranslateY.value) * ratio,
            next,
            viewportSV.value.width,
            viewportSV.value.height,
            boardHeightSV.value
          );
          boardScale.value = next;
          boardTranslateX.value = clamped.x;
          boardTranslateY.value = clamped.y;
          pinchLastSpread.value = event.scale;
          runOnJS(syncZoomPercent)(next);
        })
        .onEnd(() => {
          'worklet';
          // Fold back to the pad only when the fingers actually pinched together
          // and the board bottomed out at its smallest zoom. The end event's own
          // scale isn't reliable on Android, and the fitted board can already sit
          // below the contract threshold, so any pinch used to fold it away.
          const pinchedIn = shouldContractFromPinch(pinchLastSpread.value);
          const atMinZoom = boardScale.value <= CANVAS_MIN_ZOOM * 1.12;
          pinchLastSpread.value = 1;
          if (pinchedIn && atMinZoom) {
            runOnJS(handleContractFromPinch)();
          }
        }),
    [journalMode, pinchStartScale, pinchStart, pinchLastSpread, pinchPrevScale, boardPinchActive, boardScale, boardTranslateX, boardTranslateY, viewportSV, boardHeightSV, syncZoomPercent, handleContractFromPinch]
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

  // A new card can land outside the framed part of the board; re-frame so it's
  // visible as soon as it's added on the expanded canvas.
  const revealNewCard = () => {
    if (journalMode !== 'expanded') return;
    requestAnimationFrame(() => fitBoardToView(true, appStore.getState().canvasItems));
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
      revealNewCard();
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
      revealNewCard();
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
      revealNewCard();
    }
  };

  const handleTidyLayout = useCallback(() => {
    tidyCanvasItems(24);
    fitBoardToView(true, appStore.getState().canvasItems);
  }, [tidyCanvasItems, fitBoardToView]);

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

  const hudAnimatedStyle = useAnimatedStyle(() => ({
    opacity: hudFade.value,
    transform: [{ translateY: (1 - hudFade.value) * -8 }],
  }));

  const gridAnimatedStyle = useAnimatedStyle(() => ({
    opacity: gridFade.value,
  }));

  const isExpanded = journalMode === 'expanded';
  const compactMaxWidth = Math.max(240, viewport.width - spacing.lg * 2);

  return (
    <View
      testID="journal-screen-shell"
      accessibilityState={{ busy: isTransitioning }}
      onLayout={handleViewportLayout}
      style={styles.root}
    >
      {!isExpanded ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
          style={styles.root}
        >
          <GestureDetector gesture={compactGesture}>
            <ScrollView
              testID="journal-compact-view"
              contentContainerStyle={styles.compactContainer}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={(event) => {
                compactScrollYRef.current = event.nativeEvent.contentOffset.y;
              }}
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

            <View
              style={styles.cardsStack}
              onLayout={(event) => {
                compactStackTopRef.current = event.nativeEvent.layout.y;
              }}
            >
              {canvasItems.map((item) => (
                <CanvasCard
                  key={item.id}
                  item={item}
                  entranceAt={entranceTimes[item.id]}
                  isExpanded={false}
                  compactMaxWidth={compactMaxWidth}
                  boardZoom={boardScale}
                  boardHeight={boardHeight}
                  isSelected={selectedCardId === item.id}
                  transitionDelta={transitionDeltas[item.id]}
                  onCardLayout={handleCompactCardLayout}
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
          <Animated.View style={hudAnimatedStyle}>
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
                  accessibilityLabel="Fit whole board in view"
                  onPress={() => {
                    void triggerLightHaptic();
                    fitBoardToView();
                  }}
                  style={styles.hudChip}
                >
                  <Text style={[typography.caption, styles.hudChipText]}>Fit</Text>
                </Pressable>
              </View>
            </GlassSurface>
          </Animated.View>

          <GestureDetector gesture={spatialBoardGesture}>
            <View
              testID="spatial-canvas-viewport"
              style={styles.canvasViewport}
              onLayout={(event) => {
                expandedViewportOffsetRef.current = {
                  x: spacing.sm + event.nativeEvent.layout.x,
                  y: event.nativeEvent.layout.y,
                };
                const measured = {
                  width: event.nativeEvent.layout.width,
                  height: event.nativeEvent.layout.height,
                };
                canvasViewportSizeRef.current = measured;
                // The expand fit runs before the canvas has laid out (it uses an
                // estimate). If the real size differs, quietly re-frame — but only
                // right after expanding, never after the user has moved the view.
                const last = lastAutoFitRef.current;
                if (
                  last &&
                  Date.now() - last.at < 1200 &&
                  (Math.abs(last.width - measured.width) > 2 ||
                    Math.abs(last.height - measured.height) > 2)
                ) {
                  fitBoardToView(true);
                }
              }}
            >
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
                <Animated.View style={[StyleSheet.absoluteFill, gridAnimatedStyle]} pointerEvents="none">
                  <DottedCanvasGrid
                    width={CANVAS_BOARD_WIDTH}
                    height={boardHeight}
                  />
                </Animated.View>

                <Pressable
                  accessibilityLabel="Clear card selection"
                  style={StyleSheet.absoluteFill}
                  onPress={() => setSelectedCardId(null)}
                />

                {canvasItems.map((item) => (
                  <CanvasCard
                    key={item.id}
                    item={item}
                    entranceAt={entranceTimes[item.id]}
                    isExpanded
                    boardZoom={boardScale}
                    boardPinchGesture={boardPinchGesture}
                    boardPinchActive={boardPinchActive}
                    boardHeight={boardHeight}
                    isSelected={selectedCardId === item.id}
                    transitionDelta={transitionDeltas[item.id]}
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
