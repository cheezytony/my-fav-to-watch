import { act, renderHook } from '@testing-library/react-native';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

type Props = { value: string };

describe('useDebouncedValue', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('waits until typing stops', async () => {
    const { result, rerender } = await renderHook<string, Props>(({ value }) => useDebouncedValue(value, 300), {
      initialProps: { value: '' },
    });

    await rerender({ value: 'f' });
    await act(async () => jest.advanceTimersByTime(200));
    await rerender({ value: 'fa' });
    await act(async () => jest.advanceTimersByTime(200));

    expect(result.current).toBe('');

    await act(async () => jest.advanceTimersByTime(100));

    expect(result.current).toBe('fa');
  });
});
