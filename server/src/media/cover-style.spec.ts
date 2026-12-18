import { coverStyle, pickPalette } from './cover-style.js';

describe('cover styles', () => {
  it('gives the same id the same cover every time', () => {
    expect(coverStyle('tmm_603')).toEqual(coverStyle('tmm_603'));
    expect(coverStyle('tmm_603').motif).toBeGreaterThanOrEqual(0);
    expect(coverStyle('tmm_603').motif).toBeLessThan(6);
  });

  it('matches the app for a known id', () => {
    // The app computes this from the same id; a change here would change every cover there.
    expect(coverStyle('tmm_603')).toEqual({ palette: expect.any(Array), motif: 1 });
  });

  it('picks a palette from a name', () => {
    expect(pickPalette('Friday movie night')).toHaveLength(2);
  });
});
