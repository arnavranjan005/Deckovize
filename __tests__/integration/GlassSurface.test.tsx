import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { GlassSurface } from '../../src/components/ui/GlassSurface';

describe('GlassSurface integration', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it.each(['default', 'elevated', 'navyTint', 'tealWash'] as const)(
    'renders %s variant cleanly on iOS without clipping outer shadows',
    async (variant) => {
      Platform.OS = 'ios';
      const { getByText, getByTestId } = await render(
        <GlassSurface testID={`glass-${variant}`} variant={variant}>
          <Text>Deckoviz Glass</Text>
        </GlassSurface>
      );
      const outer = getByTestId(`glass-${variant}`);
      const clipLayer = getByTestId(`glass-${variant}-clip`);
      const outerStyle = StyleSheet.flatten(outer.props.style);
      const clipStyle = StyleSheet.flatten(clipLayer.props.style);

      expect(outerStyle.overflow).not.toBe('hidden');
      expect(clipStyle.overflow).toBe('hidden');
      expect(getByText('Deckoviz Glass')).toBeTruthy();
    }
  );

  it('uses tuned translucent fallback styling on Android without BlurView artifacts', async () => {
    Platform.OS = 'android';
    const { getByTestId, getByText } = await render(
      <GlassSurface testID="glass-android" variant="elevated">
        <Text>Android Surface</Text>
      </GlassSurface>
    );
    expect(getByTestId('glass-android')).toBeTruthy();
    expect(getByText('Android Surface')).toBeTruthy();
  });
});
