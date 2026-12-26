import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text, View } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { FadeIn } from '../fade-in';
import { Stagger } from '../stagger';

type MockedReanimated = { useReducedMotion: () => boolean };

const reanimated = Reanimated as unknown as MockedReanimated;
const realReducedMotion = reanimated.useReducedMotion;

afterEach(() => {
  reanimated.useReducedMotion = realReducedMotion;
});

describe('Stagger', () => {
  it('shows every child in order and skips empty slots', async () => {
    const hidden = false;

    await render(
      <Stagger>
        <Text>Header</Text>
        {hidden ? <Text>Never</Text> : null}
        {['One', 'Two'].map((label) => (
          <Text key={label}>{label}</Text>
        ))}
      </Stagger>,
    );

    expect(screen.getAllByText(/Header|One|Two/).map((node) => node.props.children)).toEqual(['Header', 'One', 'Two']);
    expect(screen.queryByText('Never')).toBeNull();
  });

  it('keeps rows that were already on screen when more arrive', async () => {
    const Rows = ({ labels }: { labels: string[] }): React.ReactElement => (
      <Stagger>
        {labels.map((label) => (
          <Text key={label}>{label}</Text>
        ))}
      </Stagger>
    );

    const view = await render(<Rows labels={['One']} />);

    await view.rerender(<Rows labels={['One', 'Two', 'Three']} />);

    expect(screen.getByText('One')).toBeTruthy();
    expect(screen.getByText('Three')).toBeTruthy();
  });

  it('lets a wrapped scroll area keep shrinking to fit', async () => {
    await render(
      <Stagger>
        <View testID="scroll" style={{ flexGrow: 0, flexShrink: 1, minHeight: 0 }} />
      </Stagger>,
    );

    const wrapper = screen.getByTestId('scroll').parent;

    expect(StyleSheet.flatten(wrapper?.props.style)).toEqual(expect.objectContaining({ flexGrow: 0, flexShrink: 1, minHeight: 0 }));
  });
});

describe('FadeIn', () => {
  it('starts hidden and lowered, ready to fade up', async () => {
    reanimated.useReducedMotion = (): boolean => false;

    await render(
      <FadeIn testID="fade">
        <Text>Hello</Text>
      </FadeIn>,
    );

    expect(screen.getByTestId('fade').props.style).toEqual(expect.arrayContaining([{ opacity: 0, transform: [{ translateY: 10 }] }]));
  });

  it('shows content straight away when reduced motion is on', async () => {
    reanimated.useReducedMotion = (): boolean => true;

    await render(
      <FadeIn testID="fade">
        <Text>Hello</Text>
      </FadeIn>,
    );

    expect(screen.getByTestId('fade').props.style).toEqual(expect.arrayContaining([{ opacity: 1, transform: [{ translateY: 0 }] }]));
  });

  it('passes accessibility props through', async () => {
    await render(
      <FadeIn accessibilityRole="progressbar" accessibilityLabel="Opening the invite">
        <Text>Opening</Text>
      </FadeIn>,
    );

    expect(screen.getByLabelText('Opening the invite').props.accessibilityRole).toBe('progressbar');
  });
});
