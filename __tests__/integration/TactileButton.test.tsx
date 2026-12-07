import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { TactileButton } from '../../src/components/ui/TactileButton';

describe('TactileButton integration', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    Platform.OS = 'ios';
    jest.clearAllMocks();
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('invokes onPress and triggers light haptic feedback', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await render(
      <TactileButton
        testID="tactile-btn"
        label="Pin to Journal"
        variant="navy"
        onPress={onPress}
      />
    );

    const btn = getByTestId('tactile-btn');
    await fireEvent(btn, 'pressIn');
    await fireEvent.press(btn);
    await fireEvent(btn, 'pressOut');

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('blocks interaction and haptics when disabled', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await render(
      <TactileButton
        testID="tactile-btn-disabled"
        label="Disabled"
        disabled
        onPress={onPress}
      />
    );

    await fireEvent.press(getByTestId('tactile-btn-disabled'));
    expect(onPress).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });
});
