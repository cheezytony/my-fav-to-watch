import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { AutoSize } from '../auto-size';
import { Presence } from '../presence';
import { Stagger } from '../stagger';

type MockedReanimated = { useReducedMotion: () => boolean };

const reanimated = Reanimated as unknown as MockedReanimated;
const realReducedMotion = reanimated.useReducedMotion;

afterEach(() => {
  reanimated.useReducedMotion = realReducedMotion;
});

const layout = (height: number): object => ({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height } } });

describe('Presence', () => {
  it('draws nothing while hidden and its content once shown', async () => {
    const view = await render(
      <Presence show={false}>
        <Text>Panel</Text>
      </Presence>,
    );

    expect(screen.queryByText('Panel')).toBeNull();

    await view.rerender(
      <Presence show>
        <Text>Panel</Text>
      </Presence>,
    );

    expect(screen.getByText('Panel')).toBeTruthy();
  });

  it('takes the content away at once with reduced motion on', async () => {
    const view = await render(
      <Presence show>
        <Text>Panel</Text>
      </Presence>,
    );

    await view.rerender(
      <Presence show={false}>
        <Text>Panel</Text>
      </Presence>,
    );

    expect(screen.queryByText('Panel')).toBeNull();
  });

  it('keeps the last content on screen while it folds away', async () => {
    reanimated.useReducedMotion = (): boolean => false;

    const view = await render(
      <Presence show>
        <Text>Clear filters</Text>
      </Presence>,
    );

    await view.rerender(<Presence show={false}>{null}</Presence>);

    expect(screen.getByText('Clear filters')).toBeTruthy();
  });
});

describe('AutoSize', () => {
  it('shows its content and takes the size it measures', async () => {
    await render(
      <AutoSize axis="width">
        <Text>Select</Text>
      </AutoSize>,
    );

    await act(async () => {
      fireEvent(screen.getByText('Select').parent as never, 'layout', layout(44));
    });

    expect(screen.getByText('Select')).toBeTruthy();
  });
});

describe('Stagger presence', () => {
  const Rows = ({ labels }: { labels: string[] }): React.ReactElement => (
    <Stagger style={{ gap: 12 }}>
      {labels.map((label) => (
        <Text key={label}>{label}</Text>
      ))}
    </Stagger>
  );

  it('keeps a removed row in its place while it folds away', async () => {
    reanimated.useReducedMotion = (): boolean => false;

    const view = await render(<Rows labels={['One', 'Two', 'Three']} />);

    // Rows measure themselves once drawn; a measured row can fold from its height.
    await act(async () => {
      ['One', 'Two', 'Three'].forEach((label) => fireEvent(screen.getByText(label).parent as never, 'layout', layout(40)));
    });

    await view.rerender(<Rows labels={['One', 'Three']} />);

    expect(screen.getAllByText(/One|Two|Three/).map((node) => node.props.children)).toEqual(['One', 'Two', 'Three']);
  });

  it('drops a removed row at once with reduced motion on', async () => {
    const view = await render(<Rows labels={['One', 'Two']} />);

    await view.rerender(<Rows labels={['One']} />);

    expect(screen.queryByText('Two')).toBeNull();
  });

  it('swaps a long list at once instead of folding every row', async () => {
    reanimated.useReducedMotion = (): boolean => false;

    const many = Array.from({ length: 20 }, (_, index) => `Row ${index}`);
    const view = await render(<Rows labels={many} />);

    await view.rerender(<Rows labels={['Row 0']} />);

    expect(screen.queryByText('Row 5')).toBeNull();
  });
});
