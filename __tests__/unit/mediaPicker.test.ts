import * as ImagePicker from 'expo-image-picker';
import { pickMoodboardImage } from '../../src/utils/mediaPicker';

describe('mediaPicker (Phase 5 expo-image-picker wrapper)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('launches picker directly without gating on media-library permission and returns denied on permission error', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockRejectedValueOnce(
      new Error('Missing media library permission')
    );

    const result = await pickMoodboardImage();
    expect(result).toEqual({ status: 'denied' });
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
  });

  it('returns cancelled when picker is dismissed', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: true,
      assets: null,
    });

    const result = await pickMoodboardImage();
    expect(result).toEqual({ status: 'cancelled' });
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  });

  it('returns picked URI when an image asset is chosen', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///tmp/deckovize-sample.jpg' }],
    });

    const result = await pickMoodboardImage();
    expect(result).toEqual({
      status: 'picked',
      uri: 'file:///tmp/deckovize-sample.jpg',
    });
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  });
});
