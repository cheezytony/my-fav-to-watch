import { joinLink, parseScan, profileLink } from '../invite-links';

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

  it('works with https links that end in the same paths', () => {
    expect(parseScan('https://myfavtowatch.app/join/AFRO-CRCL')).toEqual({ type: 'code', code: 'AFRO-CRCL' });
  });

  it('rejects anything else', () => {
    expect(parseScan('https://example.com/something')).toEqual({ type: 'unknown' });
    expect(parseScan('ABC')).toEqual({ type: 'unknown' });
  });
});
