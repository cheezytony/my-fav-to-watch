import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { TitleRow } from '../browse-rows';
import type { MediaItem } from '@/types';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const album: MediaItem = {
  id: 'mba_1',
  kind: 'album',
  title: 'Made in Lagos',
  creator: 'Wizkid',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
};

describe('TitleRow', () => {
  beforeEach(() => jest.mocked(router.push).mockClear());

  it('opens the title when the page is not picking', async () => {
    await render(<TitleRow item={album} />);

    await fireEvent.press(screen.getByRole('button', { name: /Made in Lagos/ }));
    expect(router.push).toHaveBeenCalled();
  });

  it('picks the title instead of opening it while the page is picking', async () => {
    const onToggle = jest.fn();

    await render(<TitleRow item={album} pick={{ picked: true, onToggle }} />);

    const row = screen.getByRole('checkbox', { name: /Made in Lagos/ });

    expect(row.props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    await fireEvent.press(row);
    expect(onToggle).toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('can’t be picked once the most are picked', async () => {
    const onToggle = jest.fn();

    await render(<TitleRow item={album} pick={{ picked: false, onToggle, blocked: true }} />);

    const row = screen.getByRole('checkbox', { name: /Made in Lagos/ });

    expect(row.props.accessibilityState).toEqual(expect.objectContaining({ checked: false, disabled: true }));
    await fireEvent.press(row);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
