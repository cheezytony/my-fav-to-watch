import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactElement } from 'react';
import { defaultQuery, type ListQuery, PLAYLIST_SORTS } from '@/features/lists/list-query';
import { ListControls } from '../list-controls';

/** ListControls with real state, reporting every change. */
const Harness = ({ onChange }: { onChange: (query: ListQuery) => void }): ReactElement => {
  const [query, setQuery] = useState<ListQuery>(defaultQuery('rank'));

  return (
    <ListControls
      query={query}
      onQuery={(next) => {
        setQuery(next);
        onChange(next);
      }}
      sorts={PLAYLIST_SORTS}
      rows={['kind', 'rating', 'year', 'genre', 'country']}
      facets={{ genres: ['Crime', 'Drama'], countries: ['NG'] }}
      subject="playlist"
      ratingName="Your rating"
    />
  );
};

describe('ListControls', () => {
  it('sorts, flips the order and combines several filters', async () => {
    const onChange = jest.fn();

    await render(<Harness onChange={onChange} />);

    // Rank already orders a playlist, so it offers no rating sort.
    expect(screen.queryByText('Your rating')).toBeNull();

    await fireEvent.press(screen.getByText('Name'));
    expect(onChange).toHaveBeenLastCalledWith({ sort: 'title', order: 'asc', filters: {} });

    await fireEvent.press(screen.getByText('A to Z'));
    expect(onChange).toHaveBeenLastCalledWith({ sort: 'title', order: 'desc', filters: {} });

    await fireEvent.press(screen.getByText('Filters'));
    await fireEvent.press(screen.getByText('Albums'));
    await fireEvent.press(screen.getByText('Movies'));
    await fireEvent.press(screen.getByText('5 stars'));
    await fireEvent.press(screen.getByText('1990s'));
    await fireEvent.press(screen.getByText('Drama'));
    await fireEvent.press(screen.getByText('Nigeria'));

    expect(onChange).toHaveBeenLastCalledWith({
      sort: 'title',
      order: 'desc',
      filters: { kinds: ['album', 'movie'], ratings: [5], years: [{ from: 1990, to: 1999 }], genres: ['Drama'], countries: ['NG'] },
    });
    expect(screen.getByText('Filters · 6')).toBeTruthy();

    await fireEvent.press(screen.getByText('Clear filters'));
    expect(onChange).toHaveBeenLastCalledWith({ sort: 'title', order: 'desc', filters: {} });
  });

  it('leaves out rows the list has no values for', async () => {
    await render(
      <ListControls
        query={defaultQuery('added')}
        onQuery={() => undefined}
        sorts={['added']}
        rows={['status', 'genre']}
        facets={{ genres: [], countries: [] }}
        subject="library"
      />,
    );
    await fireEvent.press(screen.getByText('Filters'));

    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Watched / Listened')).toBeTruthy();
    expect(screen.queryByText('Genre')).toBeNull();
    expect(screen.queryByText('Type')).toBeNull();
  });
});

describe('ListControls with its own types and tags', () => {
  it('offers only the types given, and a named tag row', async () => {
    const onQuery = jest.fn();

    await render(
      <ListControls
        query={defaultQuery('popular')}
        onQuery={onQuery}
        sorts={['popular', 'year', 'title']}
        rows={['kind', 'tag']}
        facets={{ genres: [], countries: [], tags: ['Director', 'Writer'] }}
        kinds={['movie', 'show']}
        tagName="Job"
        subject="films and shows"
      />,
    );

    expect(screen.getByText('Popularity')).toBeTruthy();
    expect(screen.getByText('Most popular first')).toBeTruthy();

    await fireEvent.press(screen.getByText('Filters'));
    expect(screen.queryByText('Albums')).toBeNull();
    expect(screen.getByText('Shows')).toBeTruthy();
    expect(screen.getByText('Job')).toBeTruthy();

    await fireEvent.press(screen.getByText('Writer'));
    expect(onQuery).toHaveBeenLastCalledWith({ sort: 'popular', order: 'desc', filters: { tags: ['Writer'] } });
  });
});
