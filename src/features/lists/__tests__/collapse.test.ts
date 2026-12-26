import { hasMoreThanPreview, resizeAction, toggleCollapsed, visibleRowCount } from '../collapse';

describe('collapsible lists', () => {
  it('shows no rows folded, five in the preview and every row expanded', () => {
    expect(visibleRowCount('collapsed', 12)).toBe(0);
    expect(visibleRowCount('preview', 12)).toBe(5);
    expect(visibleRowCount('expanded', 12)).toBe(12);
  });

  it('shows a short list whole in the preview', () => {
    expect(visibleRowCount('preview', 3)).toBe(3);
    expect(hasMoreThanPreview(5)).toBe(false);
    expect(hasMoreThanPreview(6)).toBe(true);
  });

  it('opens a folded list back to how it was open last', () => {
    expect(toggleCollapsed('preview', 'preview')).toBe('collapsed');
    expect(toggleCollapsed('expanded', 'expanded')).toBe('collapsed');
    expect(toggleCollapsed('collapsed', 'expanded')).toBe('expanded');
    expect(toggleCollapsed('collapsed', 'preview')).toBe('preview');
  });

  it('moves between the preview and the whole list from under it', () => {
    expect(resizeAction('preview', 12)).toEqual({ to: 'expanded', label: 'Show all 12' });
    expect(resizeAction('expanded', 12)).toEqual({ to: 'preview', label: 'Show fewer' });
    expect(resizeAction('collapsed', 12)).toBeNull();
    expect(resizeAction('preview', 4)).toBeNull();
  });
});
