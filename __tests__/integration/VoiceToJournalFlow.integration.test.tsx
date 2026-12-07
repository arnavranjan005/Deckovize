import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppShell } from '../../src/navigation/AppShell';
import { appStore } from '../../src/store/appStore';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe('Voice-to-Journal cross-experience integration', () => {
  beforeEach(() => {
    appStore.getState().resetStore();
  });

  it('cycles orb state, pins a note from Voice mode, updates badge, and renders it in Journal', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <AppShell />
      </SafeAreaProvider>
    );

    // US-01 / US-03: Boots in Voice mode (idle), tapping orb and cycle button advance states
    expect(getByTestId('voice-screen-shell')).toBeTruthy();
    expect(getByText('idle')).toBeTruthy();

    await fireEvent.press(getByTestId('living-orb-button'));
    expect(getByText('listening')).toBeTruthy();

    await fireEvent.press(getByTestId('cycle-voice-state-button'));
    expect(getByText('thinking')).toBeTruthy();

    // US-04: Enter a draft thought and pin to Journal
    await fireEvent.changeText(
      getByTestId('voice-draft-input'),
      'Twilight porcelain glow with calm sea-glass reflections'
    );
    await fireEvent.press(getByTestId('pin-to-journal-button'));

    expect(getByTestId('saved-toast-banner')).toBeTruthy();
    expect(getByTestId('journal-unread-badge')).toBeTruthy();

    // US-05: Switch to Journal, verify card is rendered & unread badge clears
    await fireEvent.press(getByTestId('mode-tab-journal'));
    expect(getByTestId('journal-screen-shell')).toBeTruthy();
    expect(
      getByText('Twilight porcelain glow with calm sea-glass reflections')
    ).toBeTruthy();
    expect(queryByTestId('journal-unread-badge')).toBeNull();

    // State preservation check: return to Voice and confirm 'thinking' persisted
    await fireEvent.press(getByTestId('mode-tab-voice'));
    expect(getByText('thinking')).toBeTruthy();
  });

  it('opens and closes the Phase 1 UI Kit preview screen', async () => {
    const { getByTestId, queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <AppShell />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('open-ui-kit-button'));
    expect(getByTestId('design-system-preview')).toBeTruthy();

    await fireEvent.press(getByTestId('close-ui-kit-button'));
    expect(queryByTestId('design-system-preview')).toBeNull();
    expect(getByTestId('voice-screen-shell')).toBeTruthy();
  });

  it('renders ModeSwitcher and UI Kit button cleanly on 320px narrow viewports', async () => {
    const narrowMetrics = {
      frame: { x: 0, y: 0, width: 320, height: 568 },
      insets: { top: 20, left: 0, right: 0, bottom: 0 },
    };

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={narrowMetrics}>
        <AppShell />
      </SafeAreaProvider>
    );

    expect(getByTestId('mode-switcher')).toBeTruthy();
    expect(getByTestId('open-ui-kit-button')).toBeTruthy();
  });
});
