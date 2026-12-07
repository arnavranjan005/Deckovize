import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ModeSwitcher } from '../../src/components/navigation/ModeSwitcher';

describe('ModeSwitcher integration', () => {
  it('displays unread badge when unreadJournalCount > 0 and calls onSelectTab', async () => {
    const onSelectTab = jest.fn();
    const { getByTestId, queryByTestId, rerender } = await render(
      <ModeSwitcher
        activeTab="voice"
        unreadJournalCount={2}
        onSelectTab={onSelectTab}
      />
    );

    expect(getByTestId('journal-unread-badge')).toBeTruthy();

    await fireEvent.press(getByTestId('mode-tab-journal'));
    expect(onSelectTab).toHaveBeenCalledWith('journal');

    await rerender(
      <ModeSwitcher
        activeTab="journal"
        unreadJournalCount={0}
        onSelectTab={onSelectTab}
      />
    );
    expect(queryByTestId('journal-unread-badge')).toBeNull();
  });
});
