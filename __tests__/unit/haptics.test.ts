import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { triggerLightHaptic, triggerSelectionHaptic } from '../../src/utils/haptics';

describe('haptics utility', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOS;
    jest.clearAllMocks();
  });

  it('triggers light impact haptic on native platforms', async () => {
    Platform.OS = 'ios';
    await triggerLightHaptic();
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('no-ops gracefully on web without calling expo-haptics', async () => {
    Platform.OS = 'web';
    await triggerLightHaptic();
    await triggerSelectionHaptic();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it('swallows native errors from devices without haptic engines', async () => {
    Platform.OS = 'android';
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error('No vibrator'));
    await expect(triggerLightHaptic()).resolves.toBeUndefined();
  });
});
