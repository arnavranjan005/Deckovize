import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AppTab } from '../../types/app';
import { colors, radii, spacing, springs } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { GlassSurface } from '../ui/GlassSurface';

export interface ModeSwitcherProps {
  activeTab: AppTab;
  unreadJournalCount: number;
  onSelectTab: (tab: AppTab) => void;
  testID?: string;
}

const TABS: { key: AppTab; label: string }[] = [
  { key: 'voice', label: 'Voice' },
  { key: 'journal', label: 'Journal' },
];

export const ModeSwitcher: React.FC<ModeSwitcherProps> = ({
  activeTab,
  unreadJournalCount,
  onSelectTab,
  testID = 'mode-switcher',
}) => {
  const [trackWidth, setTrackWidth] = useState(196);
  const indicatorX = useSharedValue(activeTab === 'voice' ? 0 : 1);
  const badgePulse = useSharedValue(1);

  useEffect(() => {
    indicatorX.value = withSpring(activeTab === 'voice' ? 0 : 1, springs.switcher);
  }, [activeTab, indicatorX]);

  useEffect(() => {
    if (unreadJournalCount > 0) {
      badgePulse.value = withRepeat(withTiming(1.18, { duration: 750 }), -1, true);
    } else {
      badgePulse.value = withTiming(1, { duration: 200 });
    }
  }, [unreadJournalCount, badgePulse]);

  // trackWidth is measured inside the glass padding, so each segment is exactly
  // half of it; subtracting the padding again left a gap beside the Journal pill.
  const segmentWidth = Math.max(trackWidth / 2, 76);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    width: segmentWidth,
    transform: [{ translateX: indicatorX.value * segmentWidth }],
  }));

  const badgeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgePulse.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 0) {
      setTrackWidth(measured);
    }
  };

  const handlePress = (tab: AppTab) => {
    if (tab !== activeTab) {
      void triggerSelectionHaptic();
    }
    onSelectTab(tab);
  };

  return (
    <GlassSurface
      testID={testID}
      variant="elevated"
      borderRadius={radii.pill}
      style={styles.wrapper}
      contentStyle={styles.glassContent}
    >
      <View onLayout={handleLayout} style={styles.track}>
        <Animated.View
          pointerEvents="none"
          style={[styles.activePill, pillAnimatedStyle]}
        />
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              testID={`mode-tab-${tab.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${tab.label} mode`}
              onPress={() => handlePress(tab.key)}
              style={styles.segment}
            >
              <Text
                style={[
                  typography.button,
                  isActive ? styles.activeLabel : styles.inactiveLabel,
                ]}
              >
                {tab.label}
              </Text>
              {tab.key === 'journal' && unreadJournalCount > 0 ? (
                <Animated.View
                  testID="journal-unread-badge"
                  style={[styles.badge, badgeAnimatedStyle]}
                >
                  <Text style={styles.badgeText}>
                    {unreadJournalCount > 9 ? '9+' : unreadJournalCount}
                  </Text>
                </Animated.View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'center',
    flexShrink: 1,
    minWidth: 168,
    maxWidth: 232,
  },
  glassContent: {
    padding: 4,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radii.pill,
    backgroundColor: colors.navyPrimary,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    zIndex: 1,
  },
  activeLabel: {
    color: colors.white,
  },
  inactiveLabel: {
    color: colors.navyMuted,
  },
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.tealGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: colors.navyPrimary,
    fontFamily: typography.button.fontFamily,
    fontSize: 11,
  },
});
