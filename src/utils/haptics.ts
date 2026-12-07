import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Triggers a light tactile haptic tick on native platforms.
 * Gracefully no-ops on Web or unsupported simulators without throwing.
 */
export async function triggerLightHaptic(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Simulator or device without haptic engine — silently ignore
  }
}

export async function triggerSelectionHaptic(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    await Haptics.selectionAsync();
  } catch {
    // Ignore unsupported haptic environments
  }
}
