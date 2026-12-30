import { addedLabel } from '../added-label';

describe('addedLabel', () => {
  const now = new Date(2026, 11, 30, 15, 0);

  it('says Today and Yesterday for the last two days', () => {
    expect(addedLabel(new Date(2026, 11, 30, 1, 0).toISOString(), now)).toBe('Today');
    expect(addedLabel(new Date(2026, 11, 29, 23, 0).toISOString(), now)).toBe('Yesterday');
  });

  it('gives the day and month this year, and adds the year before that', () => {
    expect(addedLabel(new Date(2026, 11, 22).toISOString(), now)).toBe('22 Dec');
    expect(addedLabel(new Date(2025, 2, 4).toISOString(), now)).toBe('4 Mar 2025');
  });

  it('gives nothing for a date it cannot read', () => {
    expect(addedLabel('not a date', now)).toBe('');
  });
});
