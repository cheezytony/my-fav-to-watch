import { fireEvent, render, screen } from '@testing-library/react-native';
import { PosterPickerInput } from '..';
import type { MediaItem } from '@/types';

const item = (id: string, title: string): MediaItem => ({
  id,
  kind: 'movie',
  title,
  creator: 'Someone',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
});

const items = [item('a', 'Arrival'), item('b', 'Blade Runner'), item('c', 'Contact')];

describe('PosterPickerInput', () => {
  it('picks several titles and leaves locked ones alone', async () => {
    const onChange = jest.fn();

    await render(<PosterPickerInput value={['a']} onChange={onChange} items={items} width={360} lockedIds={new Set(['c'])} lockedLabel="In library" />);

    await fireEvent.press(screen.getByLabelText(/^Blade Runner/));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b']);

    const contact = screen.getByLabelText(/^Contact.*In library$/);

    expect(contact.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('In library')).toBeTruthy();
  });

  it('lets a picked title go even when it is locked', async () => {
    const onChange = jest.fn();

    await render(<PosterPickerInput value={['a']} onChange={onChange} items={items} width={360} lockedIds={new Set(['a'])} />);

    await fireEvent.press(screen.getByLabelText(/^Arrival/));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('stops new picks at the limit but still lets a picked title go', async () => {
    const onChange = jest.fn();

    await render(<PosterPickerInput value={['a', 'b']} onChange={onChange} items={items} width={360} max={2} />);

    expect(screen.getByLabelText(/^Contact/).props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.press(screen.getByLabelText(/^Contact/));
    expect(onChange).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText(/^Arrival/));
    expect(onChange).toHaveBeenLastCalledWith(['b']);
  });
});
