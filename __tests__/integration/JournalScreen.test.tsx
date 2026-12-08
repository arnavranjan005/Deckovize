import React from 'react';
import { Keyboard } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { JournalScreen } from '../../src/screens/JournalScreen';
import { appStore } from '../../src/store/appStore';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const renderJournal = () =>
  render(
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <JournalScreen />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );

describe('JournalScreen (Phase 5 Expandable Multimodal Canvas)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    appStore.getState().resetStore();
  });

  it('renders Compact Daily Pad mode with 5 seeded cards including 2 moodboard images and dynamic date label', async () => {
    const { getByTestId, getByText } = await renderJournal();

    expect(getByTestId('journal-screen-shell')).toBeTruthy();
    expect(getByTestId('journal-compact-view')).toBeTruthy();
    expect(getByTestId('journal-date-label').props.children).toMatch(
      /Reflection · Living Board$/
    );
    expect(getByText('Multimodal Journal')).toBeTruthy();
    expect(getByTestId('journal-card-card-seed-quote')).toBeTruthy();
    expect(getByTestId('journal-card-card-seed-moodboard')).toBeTruthy();
    expect(getByTestId('journal-card-image-card-seed-moodboard')).toBeTruthy();
    expect(getByTestId('journal-card-card-seed-moodboard-horizon')).toBeTruthy();
    expect(getByTestId('journal-card-image-card-seed-moodboard-horizon')).toBeTruthy();
    expect(within(getByTestId('journal-card-card-seed-quote')).getByText('Voice Insight')).toBeTruthy();
  });

  it('toggles between Compact Pad and Expanded Spatial Canvas with zoom HUD and Tidy layout', async () => {
    const { getByTestId, queryByTestId } = await renderJournal();

    await fireEvent.press(getByTestId('journal-toggle-mode-button'));
    expect(getByTestId('journal-expanded-view')).toBeTruthy();
    expect(getByTestId('spatial-canvas-hud')).toBeTruthy();
    expect(getByTestId('spatial-canvas-grid')).toBeTruthy();
    expect(queryByTestId('journal-compact-view')).toBeNull();

    // Expanding frames the whole board (fit-to-view), which is ≤ 100%
    const readZoom = () =>
      Number(getByTestId('canvas-zoom-label').props.children.join('').replace('%', ''));
    const fittedZoom = readZoom();
    expect(fittedZoom).toBeGreaterThan(0);
    expect(fittedZoom).toBeLessThanOrEqual(100);
    await fireEvent.press(getByTestId('canvas-zoom-in-button'));
    // (Reanimated's jest mock does not persist shared values across renders,
    // so only assert the direction here; exact steps are covered in e2e.)
    expect(readZoom()).toBeGreaterThan(fittedZoom);
    await fireEvent.press(getByTestId('canvas-reset-view-button'));
    expect(readZoom()).toBe(fittedZoom);

    // Scatter a card then run Tidy
    await act(async () => {
      appStore.getState().updateCanvasItem('card-seed-note', { x: 640, y: 720 });
    });
    await fireEvent.press(getByTestId('journal-tidy-button'));
    const tidied = appStore.getState().canvasItems.find((i) => i.id === 'card-seed-note');
    expect(tidied?.x).toBeLessThan(350);

    // Contract back to Compact Pad
    await fireEvent.press(getByTestId('journal-toggle-mode-button'));
    expect(getByTestId('journal-compact-view')).toBeTruthy();
  });

  it('tracks transition busy state during Expand and settles cleanly', async () => {
    jest.useFakeTimers();
    try {
      const { getByTestId } = await renderJournal();
      expect(getByTestId('journal-screen-shell').props.accessibilityState).toEqual({
        busy: false,
      });

      await fireEvent.press(getByTestId('journal-toggle-mode-button'));
      expect(getByTestId('journal-expanded-view')).toBeTruthy();
      expect(getByTestId('journal-screen-shell').props.accessibilityState).toEqual({
        busy: true,
      });

      await act(async () => {
        jest.advanceTimersByTime(450);
      });

      expect(getByTestId('journal-screen-shell').props.accessibilityState).toEqual({
        busy: false,
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('supports creating, inline editing, styling (tint/size), and removing a note card', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderJournal();

    await fireEvent.press(getByTestId('journal-add-note-button'));
    expect(getByTestId('journal-note-composer')).toBeTruthy();

    await fireEvent.changeText(
      getByTestId('journal-note-composer-input'),
      'Frosted linen sconce by window'
    );
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss');
    await fireEvent.press(getByTestId('journal-note-composer-done'));
    expect(dismissSpy).toHaveBeenCalled();
    dismissSpy.mockRestore();

    await fireEvent.press(getByTestId('composer-tint-teal'));
    await fireEvent.press(getByTestId('journal-note-composer-submit'));

    const created = appStore
      .getState()
      .canvasItems.find((i) => i.content === 'Frosted linen sconce by window');
    expect(created).toBeTruthy();
    expect(created?.tint).toBe('teal');
    expect(getByText('Frosted linen sconce by window')).toBeTruthy();

    // Edit inline (Done dismisses keyboard cleanly, Save commits text)
    await fireEvent.press(getByTestId(`journal-card-edit-${created!.id}`));
    const cardDismissSpy = jest.spyOn(Keyboard, 'dismiss');
    await fireEvent.press(getByTestId(`journal-card-done-${created!.id}`));
    expect(cardDismissSpy).toHaveBeenCalled();
    cardDismissSpy.mockRestore();

    await fireEvent.changeText(
      getByTestId(`journal-card-input-${created!.id}`),
      'Frosted linen sconce with icy rim'
    );
    await fireEvent.press(getByTestId(`journal-card-save-${created!.id}`));
    expect(getByText('Frosted linen sconce with icy rim')).toBeTruthy();

    // Controls visible when selected: cycle tint & size, then remove
    await fireEvent.press(getByTestId(`journal-card-tint-${created!.id}`));
    await fireEvent.press(getByTestId(`journal-card-size-${created!.id}`));

    const updated = appStore.getState().canvasItems.find((i) => i.id === created!.id);
    expect(updated?.tint).toBe('porcelain');
    expect(updated?.width).toBe(300);

    await fireEvent.press(getByTestId(`journal-card-delete-${created!.id}`));
    expect(queryByTestId(`journal-card-${created!.id}`)).toBeNull();
  });

  it('preserves extended-board y positions when resizing cards in compact mode', async () => {
    let deepId = '';
    await act(async () => {
      for (let i = 0; i < 14; i++) {
        const card = appStore.getState().addCanvasCard({
          type: 'text',
          content: `Deep board note ${i}`,
        });
        if (i === 13 && card) {
          deepId = card.id;
        }
      }
    });

    const deepBefore = appStore.getState().canvasItems.find((i) => i.id === deepId)!;
    expect(deepBefore.y).toBeGreaterThan(1400);

    const { getByTestId } = await renderJournal();
    await fireEvent.press(getByTestId(`journal-card-body-${deepId}`));
    await fireEvent.press(getByTestId(`journal-card-size-${deepId}`));

    const deepAfter = appStore.getState().canvasItems.find((i) => i.id === deepId)!;
    expect(deepAfter.width).toBe(300);
    expect(deepAfter.y).toBe(deepBefore.y);
  });

  it('adds curated moodboard image presets and handles device photo library + denied fallback', async () => {
    const { getByTestId, getByText } = await renderJournal();

    // 1. Curated preset with custom caption
    await fireEvent.press(getByTestId('journal-add-image-button'));
    expect(getByTestId('image-picker-sheet')).toBeTruthy();
    await fireEvent.changeText(getByTestId('image-caption-input'), 'Evening coastal light');
    await fireEvent.press(getByTestId('moodboard-preset-seaglass-horizon'));

    const presetCard = appStore
      .getState()
      .canvasItems.find((i) => i.caption === 'Evening coastal light');
    expect(presetCard).toBeTruthy();
    expect(presetCard?.type).toBe('image');
    expect(getByTestId(`journal-card-image-${presetCard!.id}`)).toBeTruthy();

    // 2. Permission error from picker shows graceful message without crashing
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockRejectedValueOnce(
      new Error('Media library permission denied')
    );
    await fireEvent.press(getByTestId('journal-add-image-button'));
    await fireEvent.press(getByTestId('image-picker-library-button'));
    await waitFor(() => {
      expect(getByTestId('image-picker-status')).toBeTruthy();
    });

    // 3. Picked photo URI creates an image card directly
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///tmp/custom-room.jpg' }],
    });

    await fireEvent.changeText(getByTestId('image-caption-input'), 'Studio plaster sample');
    await fireEvent.press(getByTestId('image-picker-library-button'));

    await waitFor(() => {
      expect(getByText('Studio plaster sample')).toBeTruthy();
    });
  });

  it('triggers exactly one light haptic tick per JournalActionBar button press (no double haptics)', async () => {
    const { getByTestId } = await renderJournal();
    (Haptics.impactAsync as jest.Mock).mockClear();

    await fireEvent.press(getByTestId('journal-toggle-mode-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('journal-tidy-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);

    await fireEvent.press(getByTestId('journal-add-note-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(3);

    await fireEvent.press(getByTestId('journal-note-composer-cancel'));
    await fireEvent.press(getByTestId('journal-add-image-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(4);
  });

  it('refreshes journal-date-label automatically when crossing local midnight', async () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date(2026, 11, 7, 23, 59, 58, 0));
      const { getByTestId } = await renderJournal();
      expect(getByTestId('journal-date-label').props.children).toBe(
        'Monday Reflection · Living Board'
      );

      await act(async () => {
        jest.advanceTimersByTime(3000);
      });

      expect(getByTestId('journal-date-label').props.children).toBe(
        'Tuesday Reflection · Living Board'
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it('visibly resizes card width and image height in Compact mode when cycling S / M / L', async () => {
    const { StyleSheet } = require('react-native');
    const { getByTestId } = await renderJournal();

    await fireEvent.press(getByTestId('journal-card-body-card-seed-moodboard'));
    const frameM = StyleSheet.flatten(
      getByTestId('journal-card-image-frame-card-seed-moodboard').props.style
    );
    const wrapM = StyleSheet.flatten(
      getByTestId('journal-card-card-seed-moodboard').parent?.props.style
    );
    expect(frameM.height).toBe(132);

    // M -> L
    await fireEvent.press(getByTestId('journal-card-size-card-seed-moodboard'));
    const frameL = StyleSheet.flatten(
      getByTestId('journal-card-image-frame-card-seed-moodboard').props.style
    );
    const wrapL = StyleSheet.flatten(
      getByTestId('journal-card-card-seed-moodboard').parent?.props.style
    );
    expect(frameL.height).toBe(172);
    expect(wrapL.width).toBeGreaterThan(wrapM.width);
    expect(
      appStore.getState().canvasItems.find((i) => i.id === 'card-seed-moodboard')?.width
    ).toBe(300);

    // L -> S (stays horizontally centered in Compact mode)
    await fireEvent.press(getByTestId('journal-card-size-card-seed-moodboard'));
    const frameS = StyleSheet.flatten(
      getByTestId('journal-card-image-frame-card-seed-moodboard').props.style
    );
    const wrapS = StyleSheet.flatten(
      getByTestId('journal-card-card-seed-moodboard').parent?.props.style
    );
    expect(frameS.height).toBe(96);
    expect(wrapS.width).toBeLessThan(wrapM.width);
    expect(wrapS.alignSelf).toBe('center');
    expect(
      appStore.getState().canvasItems.find((i) => i.id === 'card-seed-moodboard')?.width
    ).toBe(200);
  });
});
