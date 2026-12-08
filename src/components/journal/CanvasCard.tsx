import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CanvasCardTint, CanvasItem } from '../../types/app';
import { colors, radii, shadows, spacing, springs } from '../../theme/tokens';
import { fontFamilies, typography } from '../../theme/typography';
import { triggerLightHaptic } from '../../utils/haptics';
import { GlassSurface, GlassVariant } from '../ui/GlassSurface';
import {
  CANVAS_BOARD_HEIGHT,
  CardRect,
  CardTransitionDelta,
  clampCardPosition,
  cycleCardTint,
  cycleCardWidth,
  getCardSizeLabel,
  getCardSizeLayout,
} from './canvasGeometry';
import { resolveCardImageSource } from './moodboardPresets';

const TINT_TO_GLASS: Record<CanvasCardTint, GlassVariant> = {
  porcelain: 'elevated',
  navy: 'navyTint',
  teal: 'tealWash',
};

const TINT_LABELS: Record<CanvasCardTint, string> = {
  porcelain: 'Porcelain',
  navy: 'Navy',
  teal: 'Icy Teal',
};

const TYPE_LABELS: Record<CanvasItem['type'], string> = {
  quote: 'Voice Insight',
  image: 'Moodboard',
  text: 'Journal Note',
};

export interface CanvasCardProps {
  item: CanvasItem;
  isExpanded: boolean;
  compactMaxWidth?: number;
  boardZoom: SharedValue<number>;
  /** The board's pinch: a card drag runs alongside it and yields while it's active. */
  boardPinchGesture?: ReturnType<typeof Gesture.Pinch>;
  boardPinchActive?: SharedValue<boolean>;
  boardHeight?: number;
  isSelected: boolean;
  transitionDelta?: CardTransitionDelta;
  /** Epoch ms at which this card should play its first-seen entrance. */
  entranceAt?: number;
  onCardLayout?: (id: string, rect: CardRect) => void;
  onSelect: (id: string | null) => void;
  onBringToFront: (id: string) => void;
  onStartEditing?: (item: CanvasItem) => void;
  onUpdateItem: (id: string, patch: Partial<CanvasItem>) => void;
  onRemoveItem: (id: string) => void;
}

export const CanvasCard: React.FC<CanvasCardProps> = React.memo(({
  item,
  isExpanded,
  compactMaxWidth = 340,
  boardZoom,
  boardPinchGesture,
  boardPinchActive,
  boardHeight = CANVAS_BOARD_HEIGHT,
  isSelected,
  transitionDelta,
  entranceAt,
  onCardLayout,
  onSelect,
  onBringToFront,
  onStartEditing,
  onUpdateItem,
  onRemoveItem,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(
    item.type === 'image' ? (item.caption ?? item.content) : item.content
  );

  const sizeLabel = getCardSizeLabel(item.width);
  const sizeLayout = getCardSizeLayout(item.width);
  const targetWidth = isExpanded
    ? item.width
    : Math.round(compactMaxWidth * sizeLayout.compactWidthRatio);
  const targetPadding = isExpanded ? spacing.md + 2 : sizeLayout.compactPadding;
  const targetMinHeight = isExpanded ? 0 : (sizeLayout.compactMinHeight ?? 0);
  const targetImageHeight = sizeLayout.imageHeight;

  // First-seen entrance: a soft spring "settle" onto the page.
  const entranceWindowOpen =
    entranceAt !== undefined && Date.now() < entranceAt + 1200;
  const entrance = useSharedValue(entranceWindowOpen ? 0 : 1);

  useEffect(() => {
    if (entranceAt === undefined || Date.now() >= entranceAt + 1200) return;
    const delay = Math.max(0, entranceAt - Date.now()) + 160;
    entrance.value = 0;
    entrance.value = withDelay(delay, withSpring(1, springs.gentle));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entranceAt]);

  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const liftScale = useSharedValue(1);
  const isDragging = useSharedValue(false);

  const morphX = useSharedValue(transitionDelta ? transitionDelta.dx : 0);
  const morphY = useSharedValue(transitionDelta ? transitionDelta.dy : 0);
  const morphRotate = useSharedValue(
    transitionDelta
      ? transitionDelta.fromRotation
      : isExpanded
        ? item.rotation
        : 0
  );

  const animWidth = useSharedValue(
    transitionDelta ? transitionDelta.fromWidth : targetWidth
  );
  const animPadding = useSharedValue(targetPadding);
  const animMinHeight = useSharedValue(targetMinHeight);
  const animImageHeight = useSharedValue(targetImageHeight);
  const prevIsExpandedRef = useRef(isExpanded);
  const appliedTransitionKeyRef = useRef<number>(
    transitionDelta?.transitionKey ?? 0
  );

  const originX = useSharedValue(item.x);
  const originY = useSharedValue(item.y);
  const cardWidthSV = useSharedValue(item.width);
  const boardHeightSV = useSharedValue(boardHeight);

  useEffect(() => {
    if (
      transitionDelta &&
      transitionDelta.transitionKey > 0 &&
      appliedTransitionKeyRef.current !== transitionDelta.transitionKey
    ) {
      appliedTransitionKeyRef.current = transitionDelta.transitionKey;
      morphX.value = transitionDelta.dx;
      morphY.value = transitionDelta.dy;
      morphRotate.value = transitionDelta.fromRotation;
      animWidth.value = transitionDelta.fromWidth;
    }

    if (transitionDelta && transitionDelta.transitionKey > 0) {
      morphX.value = withSpring(0, springs.switcher);
      morphY.value = withSpring(0, springs.switcher);
      morphRotate.value = withSpring(
        isExpanded ? item.rotation : 0,
        springs.switcher
      );
    } else {
      morphRotate.value = withSpring(
        isExpanded ? item.rotation : 0,
        springs.switcher
      );
    }
  }, [
    transitionDelta,
    isExpanded,
    item.rotation,
    morphX,
    morphY,
    morphRotate,
    animWidth,
  ]);

  useEffect(() => {
    const modeChanged = prevIsExpandedRef.current !== isExpanded;
    prevIsExpandedRef.current = isExpanded;
    if (modeChanged && !transitionDelta) {
      animWidth.value = targetWidth;
      animPadding.value = targetPadding;
      animMinHeight.value = targetMinHeight;
      animImageHeight.value = targetImageHeight;
    } else {
      animWidth.value = withSpring(targetWidth, springs.switcher);
      animPadding.value = withSpring(targetPadding, springs.switcher);
      animMinHeight.value = withSpring(targetMinHeight, springs.switcher);
      animImageHeight.value = withSpring(targetImageHeight, springs.switcher);
    }
  }, [
    isExpanded,
    transitionDelta,
    targetWidth,
    targetPadding,
    targetMinHeight,
    targetImageHeight,
    animWidth,
    animPadding,
    animMinHeight,
    animImageHeight,
  ]);

  useEffect(() => {
    cardWidthSV.value = item.width;
    boardHeightSV.value = boardHeight;
    // Don't yank a card that is mid-drag (e.g. the board grows while dragging).
    if (isDragging.value) return;
    // After a drag the origin already matches (no-op); for external moves such
    // as Tidy, glide the card to its new spot instead of jumping.
    originX.value = withSpring(item.x, springs.switcher);
    originY.value = withSpring(item.y, springs.switcher);
    dragX.value = 0;
    dragY.value = 0;
  }, [item.x, item.y, item.width, boardHeight, originX, originY, cardWidthSV, boardHeightSV, dragX, dragY, isDragging]);

  useEffect(() => {
    if (!isEditing) {
      setDraftText(
        item.type === 'image' ? (item.caption ?? item.content) : item.content
      );
    }
  }, [item.content, item.caption, item.type, isEditing]);

  // Set once a press turns into a drag, so the body Pressable doesn't also
  // treat it as a tap or (on web, where its timer keeps running) a long-press edit.
  const draggedSincePressRef = useRef(false);

  const handleDragStart = useCallback(() => {
    draggedSincePressRef.current = true;
    void triggerLightHaptic();
    onSelect(item.id);
    onBringToFront(item.id);
  }, [item.id, onSelect, onBringToFront]);

  const handleDragEnd = useCallback(
    (nextX: number, nextY: number) => {
      void triggerLightHaptic();
      onUpdateItem(item.id, { x: nextX, y: nextY });
    },
    [item.id, onUpdateItem]
  );

  const dragCancelled = useSharedValue(false);

  const panGesture = useMemo(() => {
    const pan = Gesture.Pan()
        .enabled(isExpanded && !isEditing)
        .minDistance(4)
        // One finger drags a card; two fingers fall through to the board pinch.
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          dragCancelled.value = false;
          isDragging.value = true;
          liftScale.value = withSpring(1.04, springs.tactile);
          runOnJS(handleDragStart)();
        })
        .onUpdate((event) => {
          'worklet';
          // Fingers on two different cards only show this card one finger, so
          // it can start a drag; once the board pinch takes over, let go.
          if (boardPinchActive?.value || dragCancelled.value) {
            dragCancelled.value = true;
            dragX.value = withSpring(0, springs.tactile);
            dragY.value = withSpring(0, springs.tactile);
            return;
          }
          const zoom = Math.max(0.5, boardZoom.value);
          dragX.value = event.translationX / zoom;
          dragY.value = event.translationY / zoom;
        })
        .onEnd(() => {
          'worklet';
          if (dragCancelled.value) {
            dragCancelled.value = false;
            isDragging.value = false;
            liftScale.value = withSpring(1, springs.tactile);
            return;
          }
          const clamped = clampCardPosition(
            originX.value + dragX.value,
            originY.value + dragY.value,
            cardWidthSV.value,
            boardHeightSV.value
          );
          dragX.value = 0;
          dragY.value = 0;
          originX.value = clamped.x;
          originY.value = clamped.y;
          isDragging.value = false;
          liftScale.value = withSpring(1, springs.tactile);
          runOnJS(handleDragEnd)(clamped.x, clamped.y);
        })
        .onFinalize(() => {
          'worklet';
          if (isDragging.value) {
            isDragging.value = false;
            dragX.value = withSpring(0, springs.tactile);
            dragY.value = withSpring(0, springs.tactile);
            liftScale.value = withSpring(1, springs.tactile);
          }
        });
    return boardPinchGesture ? pan.simultaneousWithExternalGesture(boardPinchGesture) : pan;
  }, [
      isExpanded,
      isEditing,
      isDragging,
      liftScale,
      boardZoom,
      dragX,
      dragY,
      originX,
      originY,
      cardWidthSV,
      boardHeightSV,
      handleDragStart,
      handleDragEnd,
      boardPinchGesture,
      boardPinchActive,
      dragCancelled,
    ]);

  const animatedContainerStyle = useAnimatedStyle(() => {
    const e = entrance.value;
    const enterOpacity = Math.max(0, Math.min(1, e * 1.4));
    const enterScale = 0.9 + 0.1 * e;
    const enterRise = (1 - e) * 16;
    if (!isExpanded) {
      return {
        width: animWidth.value,
        opacity: enterOpacity,
        transform: [
          { translateX: morphX.value },
          { translateY: morphY.value + enterRise },
          { rotate: `${morphRotate.value + (1 - e) * -2.5}deg` },
          { scale: enterScale },
        ],
      };
    }

    // Position comes from the same shared values the drag writes, so dropping a
    // card commits origin + reset drag in one UI-thread frame. Using the React
    // item.x/y props here made the card flash back to its old spot until the
    // store update re-rendered.
    return {
      left: originX.value,
      top: originY.value,
      width: animWidth.value,
      opacity: enterOpacity,
      transform: [
        { translateX: dragX.value + morphX.value },
        { translateY: dragY.value + morphY.value + enterRise },
        { rotate: `${morphRotate.value + (1 - e) * -2.5}deg` },
        { scale: liftScale.value * enterScale },
      ],
    };
  });

  const animatedInnerStyle = useAnimatedStyle(() => ({
    padding: animPadding.value,
    minHeight: animMinHeight.value,
  }));

  const animatedImageFrameStyle = useAnimatedStyle(() => ({
    height: animImageHeight.value,
  }));

  const handlePressCard = () => {
    void triggerLightHaptic();
    onSelect(isSelected && !isExpanded ? null : item.id);
    if (isExpanded) {
      onBringToFront(item.id);
    }
  };

  const handleOpenEdit = () => {
    void triggerLightHaptic();
    onSelect(item.id);
    if (isExpanded) {
      onBringToFront(item.id);
      onStartEditing?.(item);
    }
    setDraftText(
      item.type === 'image' ? (item.caption ?? item.content) : item.content
    );
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    Keyboard.dismiss();
    const trimmed = draftText.trim();
    if (trimmed) {
      if (item.type === 'image') {
        onUpdateItem(item.id, { caption: trimmed, content: trimmed });
      } else {
        onUpdateItem(item.id, { content: trimmed });
      }
      void triggerLightHaptic();
    }
    setIsEditing(false);
  };

  const handleCycleTint = () => {
    void triggerLightHaptic();
    onUpdateItem(item.id, { tint: cycleCardTint(item.tint) });
  };

  const handleCycleSize = () => {
    void triggerLightHaptic();
    const nextWidth = cycleCardWidth(item.width);
    const clamped = clampCardPosition(item.x, item.y, nextWidth, boardHeight);
    onUpdateItem(item.id, {
      width: nextWidth,
      x: clamped.x,
      ...(isExpanded ? { y: clamped.y } : {}),
    });
  };

  // Shrink and fade the card out (reusing the entrance curve in reverse), then
  // remove it, instead of blinking it out of the board.
  const handleRemove = () => {
    void triggerLightHaptic();
    const id = item.id;
    entrance.value = withTiming(0, { duration: 220 }, (finished) => {
      if (finished) runOnJS(onRemoveItem)(id);
    });
  };

  const imageSource = item.type === 'image' ? resolveCardImageSource(item) : null;

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        onLayout={(event) => {
          onCardLayout?.(item.id, event.nativeEvent.layout);
        }}
        style={[
          isExpanded
            ? [
                styles.expandedWrapper,
                {
                  zIndex: item.zIndex + (isSelected ? 500 : 0),
                },
              ]
            : styles.compactWrapper,
          animatedContainerStyle,
        ]}
      >
        <GlassSurface
          testID={`journal-card-${item.id}`}
          variant={TINT_TO_GLASS[item.tint]}
          style={[
            styles.card,
            isSelected && styles.cardSelected,
            isExpanded && shadows.floating,
          ]}
        >
          <Animated.View style={[styles.cardInner, animatedInnerStyle]}>
          <View style={styles.cardHeader}>
            <View
              style={[
                styles.typeChip,
                item.type === 'quote' && styles.quoteChip,
                item.type === 'image' && styles.imageChip,
              ]}
            >
              <Text style={[typography.label, styles.chipText]}>
                {TYPE_LABELS[item.type]}
              </Text>
            </View>

            <View style={styles.headerMeta}>
              <Pressable
                testID={`journal-card-edit-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel="Edit card"
                onPress={handleOpenEdit}
                style={styles.miniPill}
              >
                <Text style={[typography.caption, styles.miniPillText]}>
                  Edit
                </Text>
              </Pressable>
            </View>
          </View>

          {imageSource ? (
            <Animated.View
              testID={`journal-card-image-frame-${item.id}`}
              style={[styles.imageFrame, animatedImageFrameStyle]}
            >
              <Image
                testID={`journal-card-image-${item.id}`}
                source={imageSource}
                style={styles.cardImage}
                resizeMode="cover"
              />
            </Animated.View>
          ) : null}

          {isEditing ? (
            <View style={styles.editContainer}>
              <View style={styles.editActions}>
                <Pressable
                  testID={`journal-card-done-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss keyboard"
                  onPress={() => Keyboard.dismiss()}
                  style={styles.miniPill}
                >
                  <Text style={[typography.caption, styles.miniPillText]}>
                    Done
                  </Text>
                </Pressable>
                <Pressable
                  testID={`journal-card-cancel-${item.id}`}
                  accessibilityRole="button"
                  onPress={() => {
                    Keyboard.dismiss();
                    setIsEditing(false);
                  }}
                  style={styles.miniPill}
                >
                  <Text style={[typography.caption, styles.miniPillText]}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  testID={`journal-card-save-${item.id}`}
                  accessibilityRole="button"
                  onPress={handleSaveEdit}
                  style={[styles.miniPill, styles.savePill]}
                >
                  <Text style={[typography.caption, styles.savePillText]}>
                    Save
                  </Text>
                </Pressable>
              </View>
              <TextInput
                testID={`journal-card-input-${item.id}`}
                value={draftText}
                onChangeText={setDraftText}
                multiline
                autoFocus
                placeholder={
                  item.type === 'image'
                    ? 'Add a moodboard caption...'
                    : 'Write your reflection...'
                }
                placeholderTextColor={colors.navyMuted}
                style={[typography.body, styles.editInput]}
              />
            </View>
          ) : (
            <Pressable
              testID={`journal-card-body-${item.id}`}
              onPressIn={() => {
                draggedSincePressRef.current = false;
              }}
              onPress={() => {
                if (!draggedSincePressRef.current) handlePressCard();
              }}
              onLongPress={() => {
                if (!draggedSincePressRef.current) handleOpenEdit();
              }}
            >
              <Text
                style={[
                  item.type === 'quote'
                    ? typography.editorialQuote
                    : item.type === 'image'
                      ? typography.caption
                      : typography.body,
                  styles.cardBody,
                  item.type === 'image' && styles.imageCaption,
                ]}
              >
                {item.type === 'image' ? (item.caption ?? item.content) : item.content}
              </Text>
            </Pressable>
          )}

          {isSelected && !isEditing ? (
            <View
              testID={`journal-card-controls-${item.id}`}
              style={styles.controlsRow}
            >
              <Pressable
                testID={`journal-card-tint-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel="Cycle card tint"
                onPress={handleCycleTint}
                style={styles.controlChip}
              >
                <Text style={[typography.caption, styles.controlChipText]}>
                  {TINT_LABELS[item.tint]}
                </Text>
              </Pressable>

              <Pressable
                testID={`journal-card-size-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel="Cycle card size"
                onPress={handleCycleSize}
                style={styles.controlChip}
              >
                <Text style={[typography.caption, styles.controlChipText]}>
                  Size {sizeLabel}
                </Text>
              </Pressable>

              <Pressable
                testID={`journal-card-delete-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel="Delete card"
                onPress={handleRemove}
                style={[styles.controlChip, styles.deleteChip]}
              >
                <Text style={[typography.caption, styles.deleteChipText]}>
                  Remove
                </Text>
              </Pressable>
            </View>
          ) : null}
          </Animated.View>
        </GlassSurface>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  compactWrapper: {
    alignSelf: 'center',
  },
  expandedWrapper: {
    position: 'absolute',
  },
  card: {
    width: '100%',
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: colors.tealDeep,
  },
  cardInner: {
    padding: spacing.md + 2,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  headerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  typeChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
  },
  quoteChip: {
    backgroundColor: colors.tealWash,
    borderWidth: 1,
    borderColor: 'rgba(43, 184, 196, 0.35)',
  },
  imageChip: {
    backgroundColor: 'rgba(19, 43, 82, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(19, 43, 82, 0.14)',
  },
  chipText: {
    color: colors.navyPrimary,
    fontSize: 10,
  },
  miniPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
  },
  miniPillText: {
    color: colors.navySecondary,
    fontSize: 11,
    fontFamily: fontFamilies.sansSemiBold,
  },
  savePill: {
    backgroundColor: colors.navyPrimary,
    borderColor: colors.navyPrimary,
  },
  savePillText: {
    color: colors.white,
    fontSize: 11,
    fontFamily: fontFamilies.sansSemiBold,
  },
  imageFrame: {
    borderRadius: radii.chip + 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.canvasElevated,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardBody: {
    color: colors.navyPrimary,
  },
  imageCaption: {
    color: colors.navySecondary,
    fontFamily: fontFamilies.sansMedium,
  },
  editContainer: {
    gap: spacing.sm,
  },
  editInput: {
    minHeight: 72,
    padding: spacing.sm + 2,
    borderRadius: radii.chip,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: colors.tealDeep,
    color: colors.navyPrimary,
    textAlignVertical: 'top',
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.glassSubtleBorder,
  },
  controlChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
  },
  controlChipText: {
    color: colors.navyPrimary,
    fontSize: 11,
    fontFamily: fontFamilies.sansMedium,
  },
  deleteChip: {
    backgroundColor: 'rgba(19, 43, 82, 0.08)',
  },
  deleteChipText: {
    color: colors.navySecondary,
    fontSize: 11,
    fontFamily: fontFamilies.sansMedium,
  },
});
