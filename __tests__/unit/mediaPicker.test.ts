import * as ImagePicker from 'expo-image-picker';
import { pickMoodboardImage } from '../../src/utils/mediaPicker';

describe('mediaPicker (Phase 5 expo-image-picker wrapper)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns denied when media library permission is rejected', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      granted: false,
      status: 'denied',
    });

    const result = await pickMoodboardImage();
    expect(result).toEqual({ status: 'denied' });
    expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
  });

  it('returns cancelled when picker is dismissed', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      granted: true,
      status: 'granted',
    });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: true,
      assets: null,
    });

    const result = await pickMoodboardImage();
    expect(result).toEqual({ status: 'cancelled' });
  });

  it('returns picked URI when an image asset is chosen', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      granted: true,
      status: 'granted',
    });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///tmp/deckovize-sample.jpg' }],
    });

    const result = await pickMoodboardImage();
    expect(result).toEqual({
      status: 'picked',
      uri: 'file:///tmp/deckovize-sample.jpg',
    });
  });
});
