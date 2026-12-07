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

  it('captures earlier conversation turns, saves local scratch notes, and supports edit/pin/remove', async () => {
    const progress = makeMutable(0);
    const onPinNote = jest.fn();
    const onSaveScratchNote = jest.fn();
    const onUpdateScratchNote = jest.fn();
    const onRemoveScratchNote = jest.fn();
    const onPromoteScratchNote = jest.fn();

    const turns = [
      {
        id: 'turn-1',
        role: 'assistant' as const,
        text: 'Earlier atmospheric suggestion',
        createdAt: '2026-12-07T09:00:00Z',
      },
      {
        id: 'turn-2',
        role: 'user' as const,
        text: 'Keep it calm and porcelain',
        createdAt: '2026-12-07T09:01:00Z',
      },
      {
        id: 'turn-3',
        role: 'assistant' as const,
        text: 'Latest reflection line',
        createdAt: '2026-12-07T09:02:00Z',
      },
    ];

    const notes: ScratchNote[] = [
      {
        id: 'note-local-1',
        text: 'Local unpinned scratch note',
        createdAt: '2026-12-07T09:03:00Z',
      },
    ];

    const { getByTestId } = await render(
      <GestureHandlerRootView style={{ flex: 1 }}>
        <CaptureDrawer
          stageHeight={720}
          bottomInset={20}
          drawerProgress={progress}
          latestAiText="Latest reflection line"
          latestAiTurnId="turn-3"
          conversationTurns={turns}
          scratchNotes={notes}
          onPinNote={onPinNote}
          onSaveScratchNote={onSaveScratchNote}
          onUpdateScratchNote={onUpdateScratchNote}
          onRemoveScratchNote={onRemoveScratchNote}
          onPromoteScratchNote={onPromoteScratchNote}
        />
      </GestureHandlerRootView>
    );

    await fireEvent.press(getByTestId('capture-drawer-collapsed-trigger'));
    expect(getByTestId('capture-conversation-strip')).toBeTruthy();

    // Capture an earlier turn from the conversation strip
    await fireEvent.press(getByTestId('capture-turn-chip-turn-1'));
    expect(getByTestId('voice-draft-input').props.value).toBe(
      'Earlier atmospheric suggestion'
    );

    // Save locally without pinning to Journal
    await fireEvent.press(getByTestId('save-scratch-note-button'));
    expect(onSaveScratchNote).toHaveBeenCalledWith('Earlier atmospheric suggestion');
    expect(onPinNote).not.toHaveBeenCalled();

    // Edit, promote, and remove an existing local scratch note
    await fireEvent.press(getByTestId('scratch-note-edit-note-local-1'));
    await fireEvent.changeText(
      getByTestId('scratch-note-input-note-local-1'),
      'Edited local scratch note'
    );
    await fireEvent.press(getByTestId('scratch-note-save-note-local-1'));
    expect(onUpdateScratchNote).toHaveBeenCalledWith(
      'note-local-1',
      'Edited local scratch note'
    );

    await fireEvent.press(getByTestId('scratch-note-pin-note-local-1'));
    expect(onPromoteScratchNote).toHaveBeenCalledWith('note-local-1');

    await fireEvent.press(getByTestId('scratch-note-delete-note-local-1'));
    expect(onRemoveScratchNote).toHaveBeenCalledWith('note-local-1');

    // Capturing a user turn preserves role (isAiQuote = false), while assistant turns set isAiQuote = true
    await fireEvent.press(getByTestId('capture-turn-chip-turn-2'));
    await fireEvent.press(getByTestId('pin-to-journal-button'));
    expect(onPinNote).toHaveBeenLastCalledWith(
      'Keep it calm and porcelain',
      false,
      'turn-2'
    );

    await fireEvent.press(getByTestId('capture-turn-chip-turn-1'));
    await fireEvent.press(getByTestId('pin-to-journal-button'));
    expect(onPinNote).toHaveBeenLastCalledWith(
      'Earlier atmospheric suggestion',
      true,
      'turn-1'
    );

    // Combining mixed-role turns (user + assistant) classifies as a standard note without single-turn attribution
    await fireEvent.press(getByTestId('capture-turn-chip-turn-2'));
    await fireEvent.press(getByTestId('capture-turn-chip-turn-1'));
    await fireEvent.press(getByTestId('pin-to-journal-button'));
    expect(onPinNote).toHaveBeenLastCalledWith(
      'Keep it calm and porcelain\n\n“Earlier atmospheric suggestion”',
      false,
      undefined
    );
    // Combining two distinct assistant turns also classifies as an unlinked synthesis note
    await fireEvent.press(getByTestId('capture-turn-chip-turn-1'));
    await fireEvent.press(getByTestId('capture-turn-chip-turn-3'));
    await fireEvent.press(getByTestId('pin-to-journal-button'));
    expect(onPinNote).toHaveBeenLastCalledWith(
      'Earlier atmospheric suggestion\n\n“Latest reflection line”',
      false,
      undefined
    );
  });
});
