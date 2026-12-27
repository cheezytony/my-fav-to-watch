import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';
import { offerUndo, reportFailed, resetUndoNotes } from '@/features/undo/undo-notes';
import { MAX_SHOWN_NOTES, UndoToasts } from '../undo-toasts';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));

const label = (body: string) => ({ done: 'Removed from your library', failed: 'Couldn’t remove that', body });

describe('UndoToasts', () => {
  beforeEach(() => {
    resetUndoNotes();
  });

  it('shows nothing when nothing waits', async () => {
    await render(<View><UndoToasts /></View>);

    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('shows what changed, the seconds left and Undo, and Undo runs the opposite change', async () => {
    await render(<View><UndoToasts /></View>);

    const undo = jest.fn().mockResolvedValue(undefined);

    await act(async () => {
      offerUndo(label('Arrival'), undo);
    });

    expect(screen.getByText('Removed from your library')).toBeTruthy();
    expect(screen.getByText('Arrival')).toBeTruthy();
    // The digit is drawn for the eye; screen readers hear the seconds in the card's label.
    expect(screen.getByText('5', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByLabelText('Removed from your library: Arrival. 5 seconds to undo.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Undo: Removed from your library: Arrival' }));

    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Arrival')).toBeNull();
  });

  it('shows the newest few when many changes are on offer at once', async () => {
    await render(<View><UndoToasts /></View>);

    await act(async () => {
      ['A', 'B', 'C', 'D'].forEach((body) => offerUndo(label(body), jest.fn()));
    });

    expect(screen.getAllByText('Undo')).toHaveLength(MAX_SHOWN_NOTES);
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.getByText('D')).toBeTruthy();
  });

  it('says when the server refused a change, and can be dismissed', async () => {
    await render(<View><UndoToasts /></View>);

    await act(async () => {
      reportFailed(label('Arrival'), { code: 'FORBIDDEN', message: 'You can’t edit this one.' });
    });

    expect(screen.getByText('Couldn’t remove that: Arrival')).toBeTruthy();
    expect(screen.getByText('You can’t edit this one. It’s back as it was.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByText('Couldn’t remove that: Arrival')).toBeNull();
  });
});
