import React, { useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CanvasCardTint } from '../../types/app';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { fontFamilies, typography } from '../../theme/typography';
import { triggerLightHaptic } from '../../utils/haptics';
import { pickMoodboardImage } from '../../utils/mediaPicker';
import { GlassSurface } from '../ui/GlassSurface';
import { TactileButton } from '../ui/TactileButton';
import { MOODBOARD_PRESETS, MoodboardPreset } from './moodboardPresets';

export interface ImagePickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectPreset: (preset: MoodboardPreset, caption?: string) => void;
  onSelectCustomUri: (uri: string, caption: string, tint: CanvasCardTint) => void;
}

export const ImagePickerSheet: React.FC<ImagePickerSheetProps> = ({
  visible,
  onClose,
  onSelectPreset,
  onSelectCustomUri,
}) => {
  const [caption, setCaption] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!visible) {
    return null;
  }

  const handlePickFromDevice = async () => {
    void triggerLightHaptic();
    setStatusMessage(null);
    const result = await pickMoodboardImage();
    if (result.status === 'picked') {
      const nextCaption = caption.trim() || 'Captured inspiration';
      setCaption('');
      onSelectCustomUri(result.uri, nextCaption, 'porcelain');
      onClose();
      return;
    }
    if (result.status === 'denied') {
      setStatusMessage(
        'Photo library permission is off — choose a curated moodboard card below.'
      );
      return;
    }
    setStatusMessage('No photo selected. You can pick a curated preset below.');
  };

  const handlePickPreset = (preset: MoodboardPreset) => {
    void triggerLightHaptic();
    const customCaption = caption.trim() || preset.defaultCaption;
    setCaption('');
    setStatusMessage(null);
    onSelectPreset(preset, customCaption);
    onClose();
  };

  return (
    <KeyboardAvoidingView
      testID="image-picker-sheet"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
      style={styles.backdrop}
    >
      <Pressable
        accessibilityLabel="Dismiss image picker"
        style={StyleSheet.absoluteFill}
        onPress={() => {
          Keyboard.dismiss();
          onClose();
        }}
      />
      <GlassSurface
        variant="elevated"
        borderRadius={radii.sheet}
        style={[styles.sheet, shadows.floating]}
        contentStyle={styles.sheetInner}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.sheetScrollContent}
        >
          <View style={styles.header}>
            <View>
              <Text style={[typography.label, styles.eyebrow]}>
                Moodboard Media
              </Text>
              <Text style={[typography.heading, styles.title]}>
                Add an Image Card
              </Text>
            </View>
            <Pressable
              testID="image-picker-close-button"
              accessibilityRole="button"
              onPress={() => {
                Keyboard.dismiss();
                onClose();
              }}
              style={styles.closePill}
            >
              <Text style={[typography.caption, styles.closeText]}>Close</Text>
            </Pressable>
          </View>

          <TextInput
            testID="image-caption-input"
            value={caption}
            onChangeText={setCaption}
            placeholder="Optional moodboard caption..."
            placeholderTextColor={colors.navyMuted}
            style={[typography.body, styles.captionInput]}
          />

          <TactileButton
            testID="image-picker-library-button"
            label="Choose from Photo Library"
            variant="navy"
            onPress={() => {
              Keyboard.dismiss();
              void handlePickFromDevice();
            }}
          />

          {statusMessage ? (
            <Text testID="image-picker-status" style={[typography.caption, styles.statusText]}>
              {statusMessage}
            </Text>
          ) : null}

          <Text style={[typography.label, styles.sectionLabel]}>
            Curated Deckoviz Moodboards
          </Text>

          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetRow}
          >
            {MOODBOARD_PRESETS.map((preset) => (
              <Pressable
                key={preset.id}
                testID={`moodboard-preset-${preset.id}`}
                accessibilityRole="button"
                onPress={() => {
                  Keyboard.dismiss();
                  handlePickPreset(preset);
                }}
                style={styles.presetCard}
              >
                <Image
                  source={preset.source}
                  style={styles.presetThumb}
                  resizeMode="cover"
                />
                <Text style={[typography.caption, styles.presetTitle]} numberOfLines={1}>
                  {preset.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </ScrollView>
      </GlassSurface>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  backdrop: {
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
  sheet: {
    width: '100%',
    maxHeight: '88%',
  },
  sheetInner: {
    padding: spacing.lg,
  },
  sheetScrollContent: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  eyebrow: {
    color: colors.tealDeep,
    fontSize: 11,
  },
  title: {
    color: colors.navyPrimary,
  },
  closePill: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.navySubtle,
  },
  closeText: {
    color: colors.navyPrimary,
    fontFamily: fontFamilies.sansSemiBold,
  },
  captionInput: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.chip,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    color: colors.navyPrimary,
  },
  statusText: {
    color: colors.navySecondary,
  },
  sectionLabel: {
    color: colors.navyMuted,
    fontSize: 11,
  },
  presetRow: {
    gap: spacing.sm,
  },
  presetCard: {
    width: 138,
    borderRadius: radii.chip + 2,
    padding: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    gap: 6,
  },
  presetThumb: {
    width: '100%',
    height: 82,
    borderRadius: radii.chip - 2,
  },
  presetTitle: {
    color: colors.navyPrimary,
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 12,
  },
});
