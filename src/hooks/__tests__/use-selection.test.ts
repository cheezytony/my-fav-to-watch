import { act, renderHook } from '@testing-library/react-native';
import { useSelection } from '@/hooks/use-selection';

type Row = { id: string };

const key = (row: Row): string => row.id;
const rows: Row[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('useSelection', () => {
  it('picks, picks all up to the limit, drops and lets every pick go when selecting ends', async () => {
    const { result } = await renderHook(() => useSelection<Row>(key, 2));

    await act(async () => result.current.setSelecting(true));
    await act(async () => result.current.toggle(rows[2] as Row));
    expect(result.current.isPicked('c')).toBe(true);

    await act(async () => result.current.toggleAll(rows));
    expect(result.current.picked.map(key)).toEqual(['c', 'a']);
    expect(result.current.full).toBe(true);
    expect(result.current.allPicked(rows)).toBe(false);

    await act(async () => result.current.drop(['c']));
    expect(result.current.picked.map(key)).toEqual(['a']);

    await act(async () => result.current.setSelecting(false));
    expect(result.current.selecting).toBe(false);
    expect(result.current.picked).toEqual([]);
  });
});
