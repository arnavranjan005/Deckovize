import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AmbientBackdrop } from '../components/ui/AmbientBackdrop';
import { GlassSurface } from '../components/ui/GlassSurface';
import { ModeSwitcher } from '../components/navigation/ModeSwitcher';
import { VoiceScreenShell } from '../screens/VoiceScreenShell';
import { JournalScreenShell } from '../screens/JournalScreenShell';
import { DesignSystemPreviewScreen } from '../screens/DesignSystemPreviewScreen';
import { useAppStore } from '../store/appStore';
import { colors, radii, spacing, springs } from '../theme/tokens';
import { fontFamilies, typography } from '../theme/typography';

export const AppShell: React.FC = () => {
  const insets = useSafeAreaInsets();
  const activeTab = useAppStore((s) => s.activeTab);
  const unreadJournalCount = useAppStore((s) => s.unreadJournalCount);
  const lastSavedToast = useAppStore((s) => s.lastSavedToast);
  const showDesignKitPreview = useAppStore((s) => s.showDesignKitPreview);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const setShowDesignKitPreview = useAppStore((s) => s.setShowDesignKitPreview);

  const voiceProgress = useSharedValue(activeTab === 'voice' ? 1 : 0);

  useEffect(() => {
    voiceProgress.value = withTiming(activeTab === 'voice' ? 1 : 0, {
      duration: 240,
    });
  }, [activeTab, voiceProgress]);

  useEffect(() => {
    if (!lastSavedToast) return;
    const timer = setTimeout(() => {
      dismissToast();
    }, 3200);
    return () => clearTimeout(timer);
  }, [lastSavedToast, dismissToast]);

  const voicePaneStyle = useAnimatedStyle(() => ({
    opacity: voiceProgress.value,
    transform: [
      { scale: withSpring(0.98 + voiceProgress.value * 0.02, springs.gentle) },
    ],
  }));

  const journalPaneStyle = useAnimatedStyle(() => ({
    opacity: 1 - voiceProgress.value,
    transform: [
      {
        scale: withSpring(
          0.98 + (1 - voiceProgress.value) * 0.02,
          springs.gentle
        ),
      },
    ],
  }));

  return (
    <AmbientBackdrop>
      <View
        testID="app-shell-root"
        style={[
          styles.root,
          {
            paddingTop: Math.max(insets.top, spacing.md),
            paddingBottom: Math.max(insets.bottom, spacing.sm),
          },
        ]}
      >
        {showDesignKitPreview ? (
          <DesignSystemPreviewScreen />
        ) : (
          <>
            <View style={styles.topBar}>
              <View style={styles.topBarSpacer} />
              <ModeSwitcher
                activeTab={activeTab}
                unreadJournalCount={unreadJournalCount}
                onSelectTab={setActiveTab}
              />
              <Pressable
                testID="open-ui-kit-button"
                accessibilityRole="button"
                accessibilityLabel="Open UI Kit preview"
                onPress={() => setShowDesignKitPreview(true)}
                style={styles.kitPill}
              >
                <Text style={[typography.caption, styles.kitPillText]}>UI Kit</Text>
              </Pressable>
            </View>

            {lastSavedToast ? (
              <GlassSurface
                testID="saved-toast-banner"
                variant="tealWash"
                borderRadius={radii.pill}
                style={styles.toast}
                contentStyle={styles.toastInner}
              >
                <Text style={[typography.caption, styles.toastText]}>
                  {lastSavedToast.message}
                </Text>
                <Pressable
                  testID="toast-view-journal-button"
                  accessibilityRole="button"
                  onPress={() => {
                    dismissToast();
                    setActiveTab('journal');
                  }}
                >
                  <Text style={[typography.button, styles.toastLink]}>View</Text>
                </Pressable>
              </GlassSurface>
            ) : null}

            <View style={styles.stage}>
              <Animated.View
                pointerEvents={activeTab === 'voice' ? 'auto' : 'none'}
                style={[
                  StyleSheet.absoluteFill,
                  voicePaneStyle,
                  activeTab !== 'voice' && styles.hiddenPane,
                ]}
              >
                <VoiceScreenShell />
              </Animated.View>
              <Animated.View
                pointerEvents={activeTab === 'journal' ? 'auto' : 'none'}
                style={[
                  StyleSheet.absoluteFill,
                  journalPaneStyle,
                  activeTab !== 'journal' && styles.hiddenPane,
                ]}
              >
                <JournalScreenShell />
              </Animated.View>
            </View>
          </>
        )}
      </View>
    </AmbientBackdrop>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    zIndex: 20,
  },
  topBarSpacer: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 48,
    minWidth: 0,
  },
  kitPill: {
    flexShrink: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  kitPillText: {
    color: colors.navyPrimary,
    fontFamily: fontFamilies.sansSemiBold,
  },
  toast: {
    alignSelf: 'center',
    marginBottom: spacing.xs,
    zIndex: 25,
  },
  toastInner: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  toastText: {
    color: colors.navyPrimary,
    fontFamily: fontFamilies.sansSemiBold,
  },
  toastLink: {
    color: colors.tealDeep,
    fontSize: 13,
  },
  stage: {
    flex: 1,
    position: 'relative',
  },
  hiddenPane: {
    zIndex: -1,
  },
});
