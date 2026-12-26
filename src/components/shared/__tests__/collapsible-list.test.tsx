import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { CollapsibleList } from '../collapsible-list';

const items = Array.from({ length: 8 }, (_, index) => `Track ${index + 1}`);

const renderList = async (initialView?: 'collapsed' | 'preview' | 'expanded'): Promise<void> => {
  await render(
    <CollapsibleList title="Tracklist" items={items} noun="tracks" initialView={initialView} renderRow={(item) => <Text key={item}>{item}</Text>} />,
  );
};

describe('CollapsibleList', () => {
  it('starts as a preview of the first five rows', async () => {
    await renderList();

    expect(screen.getByText('Track 5')).toBeTruthy();
    expect(screen.queryByText('Track 6')).toBeNull();
    expect(screen.getByRole('button', { name: 'Tracklist, 8 tracks' }).props.accessibilityState).toEqual(expect.objectContaining({ expanded: true }));
  });

  it('shows every row, then goes back to the preview', async () => {
    await renderList();

    await fireEvent.press(screen.getByRole('button', { name: 'Show all 8 tracks' }));
    expect(screen.getByText('Track 8')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Show only the first 5 tracks' }));
    expect(screen.queryByText('Track 6')).toBeNull();
  });

  it('folds away from the heading and opens back to the whole list', async () => {
    await renderList('expanded');

    const heading = screen.getByRole('button', { name: 'Tracklist, 8 tracks' });

    await fireEvent.press(heading);
    expect(screen.queryByText('Track 1')).toBeNull();
    expect(screen.queryByRole('button', { name: /Show/ })).toBeNull();
    expect(heading.props.accessibilityState).toEqual(expect.objectContaining({ expanded: false }));

    await fireEvent.press(heading);
    expect(screen.getByText('Track 8')).toBeTruthy();
  });

  it('draws nothing for an empty list', async () => {
    await render(<CollapsibleList title="Singles" items={[]} renderRow={() => <Text>never</Text>} />);

    expect(screen.queryByText('Singles')).toBeNull();
  });
});
