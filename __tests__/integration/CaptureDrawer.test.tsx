import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { makeMutable } from 'react-native-reanimated';
import { CaptureDrawer } from '../../src/components/voice/CaptureDrawer';
import { ScratchNote } from '../../src/types/app';

describe('CaptureDrawer (Phase 4 Integration)', () => {
  it('transitions across collapsed -> half -> expanded detents, captures AI thought, and pins notes', async () => {
    const progress = makeMutable(0);
    const onPinNote = jest.fn();
    const onDetentChange = jest.fn();
    const notes: ScratchNote[] = [
      {
        id: 'note-1',
        text: 'Existing room mood note',
        createdAt: '2026-12-06T09:00:00.000Z',
        pinnedItemId: 'card-1',
      },
    ];

    const { getByTestId, queryByTestId, getByText, rerender } = await render(
      <GestureHandlerRootView style={{ flex: 1 }}>
        <CaptureDrawer
          stageHeight={720}
          bottomInset={20}
          drawerProgress={progress}
          latestAiText="Sea-glass teal reflections over porcelain plaster."
          latestAiTurnId="turn-captured-1"
          scratchNotes={notes}
          onPinNote={onPinNote}
          onDetentChange={onDetentChange}
        />
      </GestureHandlerRootView>
    );

    // Starts collapsed
    expect(getByTestId('capture-drawer').props.accessibilityValue).toEqual({
      text: 'collapsed',
    });
    expect(queryByTestId('voice-draft-input')).toBeNull();

    // Open to half (Co-Pilot) mode
    await fireEvent.press(getByTestId('capture-drawer-collapsed-trigger'));
    expect(onDetentChange).toHaveBeenCalledWith('half');
    expect(getByTestId('capture-drawer').props.accessibilityValue).toEqual({
      text: 'half',
    });
    expect(getByTestId('voice-draft-input')).toBeTruthy();

    // Capture last AI thought into input, then advance latestAiText before pinning
    await fireEvent.press(getByTestId('capture-ai-thought-chip'));
    expect(getByTestId('voice-draft-input').props.value).toBe(
      'Sea-glass teal reflections over porcelain plaster.'
    );

    await rerender(
      <GestureHandlerRootView style={{ flex: 1 }}>
        <CaptureDrawer
          stageHeight={720}
          bottomInset={20}
          drawerProgress={progress}
          latestAiText="A newer assistant reflection arrived."
          latestAiTurnId="turn-newer-2"
          scratchNotes={notes}
          onPinNote={onPinNote}
          onDetentChange={onDetentChange}
        />
      </GestureHandlerRootView>
    );

    // Pin to journal preserves captured AI turn metadata despite newer turn arriving
    await fireEvent.press(getByTestId('pin-to-journal-button'));
    expect(onPinNote).toHaveBeenCalledWith(
      'Sea-glass teal reflections over porcelain plaster.',
      true,
      'turn-captured-1'
    );

    // Empty-draft fallback preserves the current AI turn metadata
    await fireEvent.press(getByTestId('pin-to-journal-button'));
    expect(onPinNote).toHaveBeenLastCalledWith(
      'A newer assistant reflection arrived.',
      true,
      'turn-newer-2'
    );

    // Expand to full notebook view and verify session notes list
    await fireEvent.press(getByTestId('capture-drawer-expand-button'));
    expect(onDetentChange).toHaveBeenCalledWith('expanded');
    expect(getByTestId('scratch-notes-list')).toBeTruthy();
    expect(getByText('Existing room mood note')).toBeTruthy();
    expect(getByText('Pinned')).toBeTruthy();

    // Collapse back down
    await fireEvent.press(getByTestId('capture-drawer-collapse-button'));
    expect(onDetentChange).toHaveBeenCalledWith('collapsed');
    expect(queryByTestId('voice-draft-input')).toBeNull();
  });
});
