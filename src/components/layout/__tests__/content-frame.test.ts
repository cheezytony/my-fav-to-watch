import { screenLayoutFor } from '@/hooks/use-screen-layout';
import { CONTAINERS } from '@/theme';
import { contentFrameFor } from '../content-frame';

describe('contentFrameFor', () => {
  it('uses the phone column on a phone', () => {
    const frame = contentFrameFor(screenLayoutFor(390), true);

    expect(frame.style).toBe(CONTAINERS.content);
    expect(frame.width).toBe(390 - 40);
  });

  it('fills the area beside the side nav for tab screens on bigger screens', () => {
    const frame = contentFrameFor(screenLayoutFor(1440), true);

    expect(frame.style).toEqual(expect.objectContaining({ maxWidth: 1600, paddingHorizontal: 40 }));
    expect(frame.width).toBe(1440 - 248 - 80);
  });

  it('keeps detail pages, which have no side nav, to a readable centred column', () => {
    const frame = contentFrameFor(screenLayoutFor(1440), false);

    expect(frame.style).toEqual(expect.objectContaining({ maxWidth: 960, alignSelf: 'center' }));
    expect(frame.width).toBe(960 - 80);
  });
});
