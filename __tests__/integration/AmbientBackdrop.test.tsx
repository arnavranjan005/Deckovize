import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { AmbientBackdrop } from '../../src/components/ui/AmbientBackdrop';
import { AtmosphericAura as WebAtmosphericAura } from '../../src/components/ui/AtmosphericAura.web';

describe('AmbientBackdrop integration', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it('renders soft CSS radial-gradient auras in Web AtmosphericAura without hard-edged flat circles', async () => {
    Platform.OS = 'web';
    const { getByTestId } = await render(
      <WebAtmosphericAura
        testID="ambient-aura-web-test"
        size={420}
        coreColor="rgba(92, 225, 230, 0.26)"
        midColor="rgba(140, 238, 242, 0.11)"
        edgeColor="rgba(92, 225, 230, 0)"
        style={{}}
      />
    );

    const aura = getByTestId('ambient-aura-web-test');
    const flatStyle = StyleSheet.flatten(aura.props.style) as Record<string, unknown>;
    expect(typeof flatStyle.backgroundImage).toBe('string');
    expect(flatStyle.backgroundImage as string).toContain('radial-gradient');
    expect(flatStyle.borderRadius).toBeUndefined();
  });

  it('renders all 3 atmospheric aura layers inside AmbientBackdrop on native platforms', async () => {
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
