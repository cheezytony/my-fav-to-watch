import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactElement } from 'react';
import type { CatalogFilters } from '@/api/catalog-filters';
import { CatalogSearch, type KindFilter } from '../catalog-search';

/** CatalogSearch with real state, reporting every filter change. */
const Harness = ({ onChange, kind = 'all' }: { onChange: (filters: CatalogFilters) => void; kind?: KindFilter }): ReactElement => {
  const [filters, setFilters] = useState<CatalogFilters>({});

  return (
    <CatalogSearch
      query=""
      onQuery={() => undefined}
      kind={kind}
      onKind={() => undefined}
      filters={filters}
      onFilters={(next) => {
        setFilters(next);
        onChange(next);
      }}
    />
  );
};

describe('CatalogSearch filters', () => {
  it('opens the panel and applies a decade, a genre and a country', async () => {
    const onChange = jest.fn();

    await render(<Harness onChange={onChange} kind="movie" />);
    await fireEvent.press(screen.getByText('Filters'));
    await fireEvent.press(screen.getByText('2010s'));
    await fireEvent.press(screen.getByText('Crime'));
    await fireEvent.press(screen.getByText('Nigeria'));

    expect(onChange).toHaveBeenLastCalledWith({ years: [{ from: 2010, to: 2019 }], genres: ['Crime'], countries: ['NG'] });
    expect(screen.getByText('Filters · 3')).toBeTruthy();
  });

  it('takes several decades, genres and countries at once', async () => {
    const onChange = jest.fn();

    await render(<Harness onChange={onChange} kind="movie" />);
    await fireEvent.press(screen.getByText('Filters'));
    await fireEvent.press(screen.getByText('2010s'));
    await fireEvent.press(screen.getByText('1990s'));
    await fireEvent.press(screen.getByText('Crime'));
    await fireEvent.press(screen.getByText('Comedy'));
    await fireEvent.press(screen.getByText('Nigeria'));
    await fireEvent.press(screen.getByText('South Africa'));
    await fireEvent.changeText(screen.getByLabelText('Exact year'), '1975');

    expect(onChange).toHaveBeenLastCalledWith({
      years: [{ from: 1975, to: 1975 }, { from: 1990, to: 1999 }, { from: 2010, to: 2019 }],
      genres: ['Comedy', 'Crime'],
      countries: ['NG', 'ZA'],
    });
    expect(screen.getByText('Filters · 7')).toBeTruthy();

    await fireEvent.press(screen.getByText('1990s'));

    expect(onChange).toHaveBeenLastCalledWith({
      years: [{ from: 1975, to: 1975 }, { from: 2010, to: 2019 }],
      genres: ['Comedy', 'Crime'],
      countries: ['NG', 'ZA'],
    });
  });

  it('turns a chip off when pressed again, and clears everything', async () => {
    const onChange = jest.fn();

    await render(<Harness onChange={onChange} kind="track" />);
    await fireEvent.press(screen.getByText('Filters'));
    await fireEvent.press(screen.getByText('Afrobeats'));
    await fireEvent.press(screen.getByText('Afrobeats'));

    expect(onChange).toHaveBeenLastCalledWith({});

    await fireEvent.press(screen.getByText('Jazz'));
    await fireEvent.press(screen.getByText('Clear filters'));

    expect(onChange).toHaveBeenLastCalledWith({});
  });

  it('filters to an exact year once four digits are typed', async () => {
    const onChange = jest.fn();

    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByText('Filters'));
    await fireEvent.changeText(screen.getByLabelText('Exact year'), '201');

    expect(onChange).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Exact year'), '2018');

    expect(onChange).toHaveBeenLastCalledWith({ years: [{ from: 2018, to: 2018 }] });

    await fireEvent.changeText(screen.getByLabelText('Exact year'), '201');

    expect(onChange).toHaveBeenLastCalledWith({});
  });

  it('sums up the filters while the panel is closed', async () => {
    await render(<Harness onChange={jest.fn()} kind="movie" />);
    await fireEvent.press(screen.getByText('Filters'));
    await fireEvent.press(screen.getByText('1990s'));
    await fireEvent.press(screen.getByText('Japan'));
    await fireEvent.press(screen.getByText('Filters · 2'));

    expect(screen.getByText('Filtered to 1990s · Japan')).toBeTruthy();

    await fireEvent.press(screen.getByText('Filters · 2'));
    await fireEvent.press(screen.getByText('2010s'));
    await fireEvent.press(screen.getByText('Drama'));
    await fireEvent.press(screen.getByText('Crime'));
    await fireEvent.press(screen.getByText('Horror'));
    await fireEvent.press(screen.getByText('Filters · 6'));

    expect(screen.getByText('Filtered to 1990s, 2010s · Crime, Drama +1 · Japan')).toBeTruthy();
  });

  it('offers Anime beside the kinds and searches it when picked', async () => {
    const onKind = jest.fn();

    await render(
      <CatalogSearch query="" onQuery={() => undefined} kind="all" onKind={onKind} filters={{}} onFilters={() => undefined} />,
    );
    await fireEvent.press(screen.getByText('Anime'));

    expect(onKind).toHaveBeenCalledWith('anime');
    expect(screen.getByText('Movies')).toBeTruthy();
    expect(screen.getByText('Tracks')).toBeTruthy();
  });
});
