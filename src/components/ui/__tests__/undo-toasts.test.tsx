import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';
import { holdWrite, isUndone, reportWriteFailed, resetHeldWrites } from '@/features/undo/held-writes';
import { MAX_SHOWN_NOTES, UndoToasts } from '../undo-toasts';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));

const label = (body: string) => ({ done: 'Removed from your library', failed: 'Couldn’t remove that', body });

describe('UndoToasts', () => {
  beforeEach(() => {
    resetHeldWrites();
  });

  it('shows nothing when nothing waits', async () => {
    await render(<View><UndoToasts /></View>);

    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('shows what changed, the seconds left and Undo, and Undo cancels the change', async () => {
    await render(<View><UndoToasts /></View>);

    let held: Promise<void> = Promise.resolve();

    await act(async () => {
      held = holdWrite(label('Arrival'));
      held.catch(() => undefined);
    });

    expect(screen.getByText('Removed from your library')).toBeTruthy();
    expect(screen.getByText('Arrival')).toBeTruthy();
    // The digit is drawn for the eye; screen readers hear the seconds in the card's label.
    expect(screen.getByText('5', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByLabelText('Removed from your library: Arrival. 5 seconds to undo.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Undo: Removed from your library: Arrival' }));

    expect(isUndone(await held.catch((error: unknown) => error))).toBe(true);
    expect(screen.queryByText('Arrival')).toBeNull();
  });

  it('shows the newest few when many wait at once', async () => {
    await render(<View><UndoToasts /></View>);

    await act(async () => {
      ['A', 'B', 'C', 'D'].forEach((body) => holdWrite(label(body)).catch(() => undefined));
    });

    expect(screen.getAllByText('Undo')).toHaveLength(MAX_SHOWN_NOTES);
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.getByText('D')).toBeTruthy();
  });

  it('says when the server refused a change, and can be dismissed', async () => {
    await render(<View><UndoToasts /></View>);

    await act(async () => {
      reportWriteFailed(label('Arrival'), { code: 'FORBIDDEN', message: 'You can’t edit this one.' });
    });

    expect(screen.getByText('Couldn’t remove that: Arrival')).toBeTruthy();
    expect(screen.getByText('You can’t edit this one. It’s back as it was.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByText('Couldn’t remove that: Arrival')).toBeNull();
  });
});
