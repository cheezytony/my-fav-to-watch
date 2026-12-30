import { episodeCode, eventSubtitle, placementLabel, statusLabel, timeRange } from '../labels';

describe('watch labels', () => {
  it('names episodes and leaves films plain', () => {
    expect(episodeCode({ season: 1, episode: 3 })).toBe('S1 E3');
    expect(eventSubtitle({ season: 1, episode: 3, episodeTitle: 'In Perpetuity' })).toBe('S1 E3: In Perpetuity');
    expect(eventSubtitle({ season: null, episode: null, episodeTitle: null })).toBe('');
  });

  it('says when, how it stands and who placed it', () => {
    const range = timeRange({
      startsAt: new Date(2026, 11, 30, 20, 0).toISOString(),
      endsAt: new Date(2026, 11, 30, 20, 55).toISOString(),
    });

    expect(range).toMatch(/8:00\sPM to 8:55\sPM/);
    expect(statusLabel({ status: 'planned', needsAnswer: true })).toBe('Waiting for your answer');
    expect(statusLabel({ status: 'missed', needsAnswer: false })).toBe('Missed');
    const later = new Date(Date.now() + 60_000).toISOString();

    expect(placementLabel({ pinned: false, planId: 'p', status: 'planned', startsAt: later })).toMatch(/moves when your times change/);
    expect(placementLabel({ pinned: false, planId: 'p', status: 'watched', startsAt: later })).toBe('Filled in by the series.');
    expect(placementLabel({ pinned: true, planId: 'p', status: 'planned', startsAt: later })).toMatch(/Placed by you/);
  });
});
