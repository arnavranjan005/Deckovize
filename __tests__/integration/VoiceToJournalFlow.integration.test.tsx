import React from 'react';
import * as Haptics from 'expo-haptics';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppShell } from '../../src/navigation/AppShell';
import { appStore } from '../../src/store/appStore';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const renderApp = () =>
  render(
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <AppShell />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );

describe('Voice-to-Journal cross-experience integration (Phases 2–4)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    appStore.getState().resetStore();
    // Demo/dev affordances (UI Kit, manual orb states) are hidden by default;
    // these flows exercise them, so switch them on explicitly.
    appStore.getState().setShowDevTools(true);
  });

  it('hides dev affordances by default and reveals them on a long-press of the orb', async () => {
    appStore.getState().setShowDevTools(false);
    const { getByTestId, queryByTestId } = await renderApp();

    expect(queryByTestId('open-ui-kit-button')).toBeNull();
    expect(queryByTestId('voice-states-toggle')).toBeNull();

    await fireEvent(getByTestId('living-orb-button'), 'longPress');
    expect(appStore.getState().showDevTools).toBe(true);
    expect(getByTestId('open-ui-kit-button')).toBeTruthy();
    expect(getByTestId('voice-states-toggle')).toBeTruthy();
  });

  it('cycles orb state, opens CaptureDrawer in Co-Pilot mode, captures AI & custom notes, and renders them in Journal', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderApp();

    // Boots in Voice mode (idle), Skia orb + state badge visible
    expect(getByTestId('voice-screen-shell')).toBeTruthy();
    expect(getByTestId('globular-orb-skia-canvas')).toBeTruthy();
    expect(getByText('idle')).toBeTruthy();

    // Manual state tray is hidden behind States toggle by default
    expect(queryByTestId('voice-manual-states-tray')).toBeNull();
    expect(getByTestId('voice-talk-button')).toBeTruthy();

    // Tapping orb and manual state controls advance states
    await fireEvent.press(getByTestId('living-orb-button'));
    expect(getByText('listening')).toBeTruthy();

    await fireEvent.press(getByTestId('voice-states-toggle'));
    expect(getByTestId('voice-manual-states-tray')).toBeTruthy();

    await fireEvent.press(getByTestId('cycle-voice-state-button'));
    expect(getByText('thinking')).toBeTruthy();

    // Direct state chip selects speaking & advances dialogue once; tapping again is idempotent
    await fireEvent.press(getByTestId('voice-state-chip-speaking'));
    expect(getByText('speaking')).toBeTruthy();
    const turnsAfterSpeak = appStore.getState().conversationTurns.length;
    await fireEvent.press(getByTestId('voice-state-chip-speaking'));
    expect(appStore.getState().conversationTurns.length).toBe(turnsAfterSpeak);

    // Open CaptureDrawer to Half-Open Co-Pilot mode and capture AI thought + custom note
    await fireEvent.press(getByTestId('capture-drawer-collapsed-trigger'));
    expect(getByTestId('voice-draft-input')).toBeTruthy();

    await fireEvent.changeText(
      getByTestId('voice-draft-input'),
      'Twilight porcelain glow with calm sea-glass reflections'
    );
    await fireEvent.press(getByTestId('pin-to-journal-button'));

    expect(getByTestId('saved-toast-banner')).toBeTruthy();
    expect(getByTestId('journal-unread-badge')).toBeTruthy();

    // Expand drawer and verify session scratch note is persisted with Pinned badge
    await fireEvent.press(getByTestId('capture-drawer-expand-button'));
    expect(
      within(getByTestId('scratch-notes-list')).getByText(
        'Twilight porcelain glow with calm sea-glass reflections'
      )
    ).toBeTruthy();

    // Switch to Journal, verify card is rendered & unread badge clears
    await fireEvent.press(getByTestId('mode-tab-journal'));
    expect(getByTestId('journal-screen-shell')).toBeTruthy();
    expect(
      within(getByTestId('journal-screen-shell')).getByText(
        'Twilight porcelain glow with calm sea-glass reflections'
      )
    ).toBeTruthy();
    expect(queryByTestId('journal-unread-badge')).toBeNull();

    // State preservation check: return to Voice and confirm 'speaking' persisted
    await fireEvent.press(getByTestId('mode-tab-voice'));
    expect(getByText('speaking')).toBeTruthy();
  });

  it('pauses Demo Cadence interval while on Journal tab', async () => {
    jest.useFakeTimers();
    try {
      const { getByTestId } = await renderApp();
      await fireEvent.press(getByTestId('voice-states-toggle'));
      await fireEvent.press(getByTestId('voice-demo-toggle'));
      await fireEvent.press(getByTestId('mode-tab-journal'));
      const stateWhenHidden = appStore.getState().voiceState;
      const turnsWhenHidden = appStore.getState().conversationTurns.length;

      jest.advanceTimersByTime(6000);
      expect(appStore.getState().voiceState).toBe(stateWhenHidden);
      expect(appStore.getState().conversationTurns.length).toBe(turnsWhenHidden);
    } finally {
      jest.useRealTimers();
    }
  });

  it('opens and closes the Phase 1 UI Kit preview screen', async () => {
    const { getByTestId, queryByTestId } = await renderApp();

    await fireEvent.press(getByTestId('open-ui-kit-button'));
    expect(getByTestId('design-system-preview')).toBeTruthy();

    await fireEvent.press(getByTestId('close-ui-kit-button'));
    expect(queryByTestId('design-system-preview')).toBeNull();
    expect(getByTestId('voice-screen-shell')).toBeTruthy();
  });

  it('renders ModeSwitcher, GlobularOrb, and CaptureDrawer cleanly on 320px narrow viewports', async () => {
    const narrowMetrics = {
      frame: { x: 0, y: 0, width: 320, height: 568 },
      insets: { top: 20, left: 0, right: 0, bottom: 0 },
    };

    const { getByTestId } = await render(
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider initialMetrics={narrowMetrics}>
          <AppShell />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );

    expect(getByTestId('mode-switcher')).toBeTruthy();
    expect(getByTestId('open-ui-kit-button')).toBeTruthy();
    expect(getByTestId('capture-drawer')).toBeTruthy();
  });

  it('jumps directly to Journal via toast View action and fires single crisp haptics', async () => {
    const { getByTestId, queryByTestId } = await renderApp();

    await fireEvent.press(getByTestId('capture-drawer-collapsed-trigger'));
    await fireEvent.changeText(
      getByTestId('voice-draft-input'),
      'Warm ambient light over still alabaster'
    );

    (Haptics.impactAsync as jest.Mock).mockClear();
    await fireEvent.press(getByTestId('pin-to-journal-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(getByTestId('saved-toast-banner')).toBeTruthy();

    await fireEvent.press(getByTestId('toast-view-journal-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    expect(queryByTestId('saved-toast-banner')).toBeNull();
    expect(appStore.getState().activeTab).toBe('journal');
    expect(appStore.getState().unreadJournalCount).toBe(0);
    expect(
      within(getByTestId('journal-screen-shell')).getByText(
        'Warm ambient light over still alabaster'
      )
    ).toBeTruthy();
  });

  it('runs simulated Tap-to-Talk flow through listening -> thinking -> speaking -> idle and supports transcript history pinning', async () => {
    jest.useFakeTimers();
    try {
      const { getByTestId, getByText, queryByTestId } = await renderApp();
      const initialTurns = appStore.getState().conversationTurns.length;

      await fireEvent.press(getByTestId('voice-talk-button'));
      expect(getByText('listening')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(1550);
      });
      expect(getByText('thinking')).toBeTruthy();
      expect(appStore.getState().conversationTurns).toHaveLength(initialTurns + 1);
      expect(getByTestId('latest-user-utterance')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(1150);
      });
      expect(getByText('speaking')).toBeTruthy();
      expect(appStore.getState().conversationTurns).toHaveLength(initialTurns + 2);

      await act(async () => {
        jest.advanceTimersByTime(3250);
      });
      expect(getByText('idle')).toBeTruthy();

      // Open Conversation History sheet and pin a turn directly to Journal
      await fireEvent.press(getByTestId('transcript-history-toggle'));
      expect(getByTestId('transcript-history-sheet')).toBeTruthy();

      const firstSeedTurnId = appStore.getState().conversationTurns[0].id;
      await fireEvent.press(getByTestId(`history-pin-turn-${firstSeedTurnId}`));
      expect(appStore.getState().unreadJournalCount).toBe(1);

      await fireEvent.press(getByTestId('transcript-history-close'));
      expect(queryByTestId('transcript-history-sheet')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('saves a local scratch note first, edits it, and promotes it to Journal', async () => {
    const { getByTestId } = await renderApp();
    const initialCards = appStore.getState().canvasItems.length;

    await fireEvent.press(getByTestId('capture-drawer-collapsed-trigger'));
    await fireEvent.changeText(
      getByTestId('voice-draft-input'),
      'Sea-glass ceramic vase draft'
    );
    await fireEvent.press(getByTestId('save-scratch-note-button'));

    expect(appStore.getState().scratchNotes).toHaveLength(1);
    expect(appStore.getState().canvasItems).toHaveLength(initialCards);

    const noteId = appStore.getState().scratchNotes[0].id;
    await fireEvent.press(getByTestId(`scratch-note-edit-${noteId}`));
    await fireEvent.changeText(
      getByTestId(`scratch-note-input-${noteId}`),
      'Sea-glass ceramic vase by sunlit arch'
    );
    await fireEvent.press(getByTestId(`scratch-note-save-${noteId}`));

    await fireEvent.press(getByTestId(`scratch-note-pin-${noteId}`));
    expect(appStore.getState().canvasItems).toHaveLength(initialCards + 1);
    expect(appStore.getState().unreadJournalCount).toBe(1);

    await fireEvent.press(getByTestId('mode-tab-journal'));
    expect(
      within(getByTestId('journal-screen-shell')).getByText(
        'Sea-glass ceramic vase by sunlit arch'
      )
    ).toBeTruthy();
  });

  it('resets voiceState to idle when switching away during an active Tap-to-Talk flow', async () => {
    jest.useFakeTimers();
    try {
      const { getByTestId, getByText } = await renderApp();

      await fireEvent.press(getByTestId('voice-talk-button'));
      expect(getByText('listening')).toBeTruthy();

      await fireEvent.press(getByTestId('mode-tab-journal'));
      expect(appStore.getState().voiceState).toBe('idle');

      await fireEvent.press(getByTestId('mode-tab-voice'));
      expect(getByText('idle')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});
