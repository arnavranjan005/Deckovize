import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { AmbientBackdrop } from '../../src/components/ui/AmbientBackdrop';

describe('AmbientBackdrop integration', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it('renders soft CSS radial-gradient auras on web without hard-edged flat circles', async () => {
    Platform.OS = 'web';
    const { getByTestId, getByText } = await render(
      <AmbientBackdrop>
        <Text>Deckoviz Stage</Text>
      </AmbientBackdrop>
    );

    expect(getByText('Deckoviz Stage')).toBeTruthy();

    for (const id of ['ambient-aura-teal', 'ambient-aura-mist', 'ambient-aura-navy']) {
      const aura = getByTestId(id);
      const flatStyle = StyleSheet.flatten(aura.props.style) as Record<string, unknown>;
      expect(typeof flatStyle.backgroundImage).toBe('string');
      expect(flatStyle.backgroundImage as string).toContain('radial-gradient');
      expect(flatStyle.borderRadius).toBeUndefined();
    }
  });

  it('renders Skia radial gradient layers on native iOS/Android', async () => {
    Platform.OS = 'ios';
    const { getByTestId, getByText } = await render(
      <AmbientBackdrop>
        <Text>Native Stage</Text>
      </AmbientBackdrop>
    );

    expect(getByText('Native Stage')).toBeTruthy();
    expect(getByTestId('ambient-aura-teal')).toBeTruthy();
    expect(getByTestId('ambient-aura-mist')).toBeTruthy();
    expect(getByTestId('ambient-aura-navy')).toBeTruthy();
  });
});
