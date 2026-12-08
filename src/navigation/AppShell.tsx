import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { AmbientBackdrop } from '../components/ui/AmbientBackdrop';
import { GlassSurface } from '../components/ui/GlassSurface';
import { ModeSwitcher } from '../components/navigation/ModeSwitcher';
import { VoiceScreenShell } from '../screens/VoiceScreenShell';
import { JournalScreen } from '../screens/JournalScreen';
import { DesignSystemPreviewScreen } from '../screens/DesignSystemPreviewScreen';
import { useAppStore } from '../store/appStore';
import { colors, radii, shadows, spacing, springs } from '../theme/tokens';
import { fontFamilies, typography } from '../theme/typography';
import { triggerLightHaptic } from '../utils/haptics';

export const AppShell: React.FC = () => {
  const insets = useSafeAreaInsets();
  const activeTab = useAppStore((s) => s.activeTab);
  const unreadJournalCount = useAppStore((s) => s.unreadJournalCount);
  const lastSavedToast = useAppStore((s) => s.lastSavedToast);
  const showDesignKitPreview = useAppStore((s) => s.showDesignKitPreview);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const setShowDesignKitPreview = useAppStore((s) => s.setShowDesignKitPreview);
  const showDevTools = useAppStore((s) => s.showDevTools);

  const voiceProgress = useSharedValue(activeTab === 'voice' ? 1 : 0);

  useEffect(() => {
    voiceProgress.value = withSpring(
      activeTab === 'voice' ? 1 : 0,
      springs.switcher
    );
  }, [activeTab, voiceProgress]);

  useEffect(() => {
    if (!lastSavedToast) return;
    const timer = setTimeout(() => {
      dismissToast();
    }, 3200);
    return () => clearTimeout(timer);
  }, [lastSavedToast, dismissToast]);

  const voicePaneStyle = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, voiceProgress.value));
    return {
      opacity: progress,
      transform: [{ scale: 0.98 + progress * 0.02 }],
    };
  });

  const journalPaneStyle = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, 1 - voiceProgress.value));
    return {
      opacity: progress,
      transform: [{ scale: 0.98 + progress * 0.02 }],
    };
  });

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
              {showDevTools ? (
                <Pressable
                  testID="open-ui-kit-button"
                  accessibilityRole="button"
                  accessibilityLabel="Open UI Kit preview"
                  onPress={() => {
                    void triggerLightHaptic();
                    setShowDesignKitPreview(true);
                  }}
                  style={styles.kitPill}
                >
                  <Text style={[typography.caption, styles.kitPillText]}>UI Kit</Text>
                </Pressable>
              ) : (
                <View style={styles.topBarSpacer} />
              )}
            </View>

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
                <JournalScreen />
              </Animated.View>

              {lastSavedToast ? (
                <View pointerEvents="box-none" style={styles.toastOverlay}>
                  <GlassSurface
                    testID="saved-toast-banner"
                    variant="tealWash"
                    borderRadius={radii.pill}
                    style={[styles.toast, shadows.floating]}
                    contentStyle={styles.toastInner}
                  >
                    <Text style={[typography.caption, styles.toastText]}>
                      {lastSavedToast.message}
                    </Text>
                    <Pressable
                      testID="toast-view-journal-button"
                      accessibilityRole="button"
                      onPress={() => {
                        void triggerLightHaptic();
                        dismissToast();
                        setActiveTab('journal');
                      }}
                    >
                      <Text style={[typography.button, styles.toastLink]}>View</Text>
                    </Pressable>
                  </GlassSurface>
                </View>
              ) : null}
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
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.glassSurface,
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    opacity: 0.82,
  },
  kitPillText: {
    color: colors.navyMuted,
    fontFamily: fontFamilies.sansMedium,
    fontSize: 12,
  },
  toastOverlay: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.md,
    right: spacing.md,
    alignItems: 'center',
    zIndex: 45,
  },
  toast: {
    alignSelf: 'center',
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
