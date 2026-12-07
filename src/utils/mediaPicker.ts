import * as ImagePicker from 'expo-image-picker';

export type MediaPickResult =
  | { status: 'picked'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' };

/**
 * Launches the system image picker directly (no upfront media-library
 * permission gate required on modern iOS/Android) and handles permission or
 * dismissal errors gracefully.
 */
export async function pickMoodboardImage(): Promise<MediaPickResult> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { status: 'cancelled' };
    }

    const uri = result.assets[0]?.uri;
    if (!uri) {
      return { status: 'cancelled' };
    }

    return { status: 'picked', uri };
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (message.includes('permission') || message.includes('denied')) {
      return { status: 'denied' };
    }
    return { status: 'cancelled' };
  }
}
