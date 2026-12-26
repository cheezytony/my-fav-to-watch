import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { HeroPageSkeleton, ListSkeleton, PosterGridSkeleton, TabListSkeleton } from '..';

const blocks = (): ReturnType<typeof screen.queryAllByTestId> => screen.queryAllByTestId('skeleton-block', { includeHiddenElements: true });

describe('skeletons', () => {
  it('reads out one loading label instead of the empty blocks', async () => {
    await render(
      <SkeletonGroup label="Loading playlist">
        <Skeleton />
        <Skeleton />
      </SkeletonGroup>,
    );

    const group = screen.getByRole('progressbar');

    expect(group.props.accessibilityLabel).toBe('Loading playlist');
    expect(group.props.accessibilityState).toEqual({ busy: true });
  });

  it('hides each block from screen readers', async () => {
    await render(<Skeleton />);

    expect(screen.queryByTestId('skeleton-block')).toBeNull();
    expect(blocks()).toHaveLength(1);
  });

  it('draws as many rows as asked for', async () => {
    const one = await render(<ListSkeleton count={1} />);
    const perRow = blocks().length;

    await one.unmount();
    await render(<ListSkeleton count={3} />);

    expect(blocks()).toHaveLength(perRow * 3);
  });

  it('labels whole-screen placeholders', async () => {
    await render(<TabListSkeleton label="Loading groups" row="badge" />);

    expect(screen.getByLabelText('Loading groups')).toBeTruthy();
  });

  it('labels the playlist and group page placeholder', async () => {
    await render(<HeroPageSkeleton label="Loading group" row="avatar" />);

    expect(screen.getByLabelText('Loading group')).toBeTruthy();
  });

  it('fits the poster grid to its width and columns', async () => {
    await render(<PosterGridSkeleton width={336} columns={3} count={3} />);

    // (336 - 12 * 2) / 3 = 104 per column, less a 6 point inset for the cover.
    const covers = blocks().filter((block) => StyleSheet.flatten(block.props.style).width === 98);

    expect(covers).toHaveLength(3);
  });
});
