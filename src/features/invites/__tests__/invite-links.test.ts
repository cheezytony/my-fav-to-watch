import { friendInviteText, joinLink, parseScan, profileLink } from '../invite-links';

describe('share links', () => {
  it('are web addresses a phone camera can open', () => {
    expect(joinLink('FRDY-MVIE')).toBe('https://my-fav-to-watch.vercel.app/join/FRDY-MVIE');
    expect(profileLink('ada.watches')).toBe('https://my-fav-to-watch.vercel.app/u/ada.watches');
  });
});

describe('parseScan', () => {
  it('reads an invite code from our join link', () => {
    expect(parseScan(joinLink('FRDY-MVIE'))).toEqual({ type: 'code', code: 'FRDY-MVIE' });
  });

  it('reads a profile handle from our profile link', () => {
    expect(parseScan(profileLink('Ada.Watches'))).toEqual({ type: 'profile', handle: 'ada.watches' });
  });

  it('accepts a bare code with or without the dash, in any case', () => {
    expect(parseScan(' frdymvie ')).toEqual({ type: 'code', code: 'FRDY-MVIE' });
    expect(parseScan('afro-crcl')).toEqual({ type: 'code', code: 'AFRO-CRCL' });
  });

  it('still reads links from the older app scheme', () => {
    expect(parseScan('my-fav-to-watch://join/FRDY-MVIE')).toEqual({ type: 'code', code: 'FRDY-MVIE' });
  });

  it('works with https links that end in the same paths', () => {
    expect(parseScan('https://myfavtowatch.app/join/AFRO-CRCL')).toEqual({ type: 'code', code: 'AFRO-CRCL' });
  });

  it('rejects anything else', () => {
    expect(parseScan('https://example.com/something')).toEqual({ type: 'unknown' });
    expect(parseScan('ABC')).toEqual({ type: 'unknown' });
  });
});

describe('friendInviteText', () => {
  it('carries the join link and the code, so it works pasted anywhere', () => {
    const text = friendInviteText('FRDY-MVIE');

    expect(text).toContain('https://my-fav-to-watch.vercel.app/join/FRDY-MVIE');
    expect(text).toContain('type the code FRDY-MVIE');
    expect(parseScan(joinLink('FRDY-MVIE'))).toEqual({ type: 'code', code: 'FRDY-MVIE' });
  });
});
