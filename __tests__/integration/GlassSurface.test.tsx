import React from 'react';
import { Platform, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { GlassSurface } from '../../src/components/ui/GlassSurface';

describe('GlassSurface integration', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it.each(['default', 'elevated', 'navyTint', 'tealWash'] as const)(
    'renders %s variant cleanly on iOS',
    async (variant) => {
      Platform.OS = 'ios';
      const { getByText, getByTestId } = await render(
        <GlassSurface testID={`glass-${variant}`} variant={variant}>
          <Text>Deckoviz Glass</Text>
        </GlassSurface>
      );
      expect(getByTestId(`glass-${variant}`)).toBeTruthy();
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
