import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { DragMove } from '../draggable-event';
import { HourView } from '../hour-view';
import { MonthView } from '../month-view';
import { TimeGrid } from '../time-grid';
import { watch } from '../__fixtures__/watch';

const slots = [{ day: 3, start: 20 * 60, end: 23 * 60 }];

type DragProps = { enabled: boolean; onStart: () => void; onMove: (move: DragMove) => void; onEnd: (move: DragMove | null) => void };

/** The gestures need the native module, so the tests drive each watch's drag callbacks directly. */
const drags: DragProps[] = [];

jest.mock('../draggable-event', () => ({
  DraggableEvent: ({ children, ...props }: DragProps & { children: ReactNode }) => {
    drags.push(props);

    return children;
  },
}));

const lastDrag = (): DragProps => drags[drags.length - 1];

const down = (dy: number): DragMove => ({ dx: 0, dy, x: 0, y: 0, scrolled: 0 });

describe('calendar views', () => {
  beforeEach(() => {
    drags.length = 0;
    jest.useFakeTimers({ now: new Date(2026, 11, 30, 12), doNotFake: ['nextTick', 'setImmediate'] });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows a day’s watches in the month and opens the day', async () => {
    const onPickDay = jest.fn();

    await render(<MonthView anchor={new Date(2026, 11, 15)} events={[watch(), watch({ id: 'w2', needsAnswer: true })]} onPickDay={onPickDay} />);

    const day = screen.getByLabelText(/Wednesday, December 30, 2 watches, 1 waiting for your answer/);

    await fireEvent.press(day);
    expect(onPickDay).toHaveBeenCalledWith(new Date(2026, 11, 30));
  });

  it('places watches in the day’s column and opens one', async () => {
    const onPressEvent = jest.fn();

    await render(
      <TimeGrid
        days={[new Date(2026, 11, 30)]}
        events={[watch()]}
        slots={slots}
        startHour={8}
        hourHeight={48}
        onPressEvent={onPressEvent}
        onPickTime={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByLabelText(/^Severance, S1 E3, 8:00\sPM, Planned$/));
    expect(onPressEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'w1' }));
  });

  it('lists what plays in the hour with exact times, and picks a five-minute time', async () => {
    const onPickTime = jest.fn();

    await render(
      <HourView anchor={new Date(2026, 11, 30, 20, 10)} events={[watch()]} slots={slots} onPressEvent={jest.fn()} onPickTime={onPickTime} />,
    );

    expect(screen.getByText('This hour')).toBeTruthy();
    expect(screen.getByText(/8:00\sPM to 8:50\sPM · Planned/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText(/Schedule something at 8:35\sPM/));
    expect(onPickTime).toHaveBeenCalledWith(new Date(2026, 11, 30, 20, 35));
  });

  it('drags a watch down the day in quarter hours, shows where it lands, and saves it', async () => {
    const onMoveEvent = jest.fn();

    await render(
      <TimeGrid
        days={[new Date(2026, 11, 30)]}
        events={[watch()]}
        slots={slots}
        startHour={8}
        hourHeight={60}
        onPressEvent={jest.fn()}
        onPickTime={jest.fn()}
        onMoveEvent={onMoveEvent}
      />,
    );

    expect(lastDrag().enabled).toBe(true);

    await act(() => {
      lastDrag().onStart();
      lastDrag().onMove(down(80));
    });

    expect(screen.getByLabelText(/^Drop Severance at Wed 9:15\sPM$/)).toBeTruthy();

    await act(() => lastDrag().onEnd(down(80)));

    expect(onMoveEvent).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'w1' }),
      expect.objectContaining({ startsAt: new Date(2026, 11, 30, 21, 15), endsAt: new Date(2026, 11, 30, 22, 5) }),
    );
  });

  it('refuses a drop into the past and leaves past watches still', async () => {
    const onMoveEvent = jest.fn();

    jest.setSystemTime(new Date(2026, 11, 30, 19, 30));
    await render(
      <TimeGrid
        days={[new Date(2026, 11, 30)]}
        events={[watch(), watch({ id: 'w0', startsAt: new Date(2026, 11, 30, 18).toISOString(), endsAt: new Date(2026, 11, 30, 18, 50).toISOString() })]}
        slots={slots}
        startHour={8}
        hourHeight={60}
        onPressEvent={jest.fn()}
        onPickTime={jest.fn()}
        onMoveEvent={onMoveEvent}
      />,
    );

    const [past, upcoming] = drags.slice(-2);

    expect(past.enabled).toBe(false);

    await act(() => {
      upcoming.onStart();
      upcoming.onMove(down(-120));
    });

    expect(screen.getByLabelText('Can’t move into the past')).toBeTruthy();

    await act(() => upcoming.onEnd(down(-120)));
    expect(onMoveEvent).not.toHaveBeenCalled();
  });

  it('moves a watch five minutes at a time in the hour view', async () => {
    const onMoveEvent = jest.fn();

    await render(
      <HourView
        anchor={new Date(2026, 11, 30, 20, 10)}
        events={[watch()]}
        slots={slots}
        onPressEvent={jest.fn()}
        onPickTime={jest.fn()}
        onMoveEvent={onMoveEvent}
      />,
    );

    // Rows are 26 points for five minutes.
    await act(() => lastDrag().onEnd(down(26 * 3)));

    expect(onMoveEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'w1' }), expect.objectContaining({ startsAt: new Date(2026, 11, 30, 20, 15) }));
  });
});
