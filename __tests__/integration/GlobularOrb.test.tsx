import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { GlobularOrb } from '../../src/components/voice/GlobularOrb';
import { VoiceState } from '../../src/types/app';

describe('GlobularOrb (Phase 3 Integration)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each<VoiceState>(['idle', 'listening', 'thinking', 'speaking'])(
    'renders Skia orb cleanly in %s state and triggers haptic + onPress',
    async (state) => {
      const onPress = jest.fn();
      const { getByTestId } = await render(
        <GlobularOrb voiceState={state} onPress={onPress} />
      );

      const orbButton = getByTestId('living-orb-button');
      expect(orbButton.props.accessibilityValue).toEqual({ text: state });
      expect(getByTestId('globular-orb-skia-canvas')).toBeTruthy();

      await fireEvent.press(orbButton);
      expect(onPress).toHaveBeenCalledTimes(1);
      expect(Haptics.impactAsync).toHaveBeenCalled();
    }
  );
});
