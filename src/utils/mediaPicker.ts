import * as ImagePicker from 'expo-image-picker';

export type MediaPickResult =
  | { status: 'picked'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' };

/**
 * Requests media library permission (when needed) and launches the system
 * image picker without throwing in headless/unsupported environments.
 */
export async function pickMoodboardImage(): Promise<MediaPickResult> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { status: 'denied' };
    }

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
  } catch {
    return { status: 'cancelled' };
  }
}
