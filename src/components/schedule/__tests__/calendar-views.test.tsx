import { fireEvent, render, screen } from '@testing-library/react-native';
import { HourView } from '../hour-view';
import { MonthView } from '../month-view';
import { TimeGrid } from '../time-grid';
import { watch } from '../__fixtures__/watch';

const slots = [{ day: 3, start: 20 * 60, end: 23 * 60 }];

describe('calendar views', () => {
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
});
