import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useAnswerWatch } from '@/hooks/api/use-schedule';
import { PromptCard } from '../prompt-card';
import { watch } from '../__fixtures__/watch';

jest.mock('@/hooks/api/use-schedule', () => ({ useAnswerWatch: jest.fn() }));

describe('PromptCard', () => {
  const mutate = jest.fn();

  beforeEach(() => {
    mutate.mockReset();
    jest.mocked(useAnswerWatch).mockReturnValue({ mutate, isPending: false, isError: false, variables: undefined } as never);
  });

  it('asks about the episode and records watched or missed', async () => {
    const event = watch({ needsAnswer: true });

    await render(<PromptCard event={event} />);

    expect(screen.getByText('Did you watch Severance?')).toBeTruthy();
    expect(screen.getByText('S1 E3: In Perpetuity')).toBeTruthy();

    await fireEvent.press(screen.getByText('Watched'));
    await fireEvent.press(screen.getByText('Missed'));

    expect(mutate.mock.calls.map(([input]) => input.status)).toEqual(['watched', 'missed']);
  });

  it('opens rescheduling for the watch', async () => {
    const push = jest.spyOn(router, 'push').mockImplementation(() => undefined);

    await render(<PromptCard event={watch({ needsAnswer: true })} />);
    await fireEvent.press(screen.getByText('Reschedule'));

    expect(push).toHaveBeenCalledWith({ pathname: '/sheets/schedule-watch', params: { eventId: 'w1' } });
  });
});
