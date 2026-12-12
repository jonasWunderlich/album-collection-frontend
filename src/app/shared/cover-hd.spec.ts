import { hdCoverUrl } from './cover-hd';

describe('hdCoverUrl', () => {
  it('points to the AVIF in the hd subfolder', () => {
    expect(hdCoverUrl('/cover/1979/germs--gi.webp')).toBe(
      '/cover/hd/1979/germs--gi.avif',
    );
    expect(hdCoverUrl('cover/1979/germs--gi.webp')).toBe('cover/hd/1979/germs--gi.avif');
    expect(hdCoverUrl('https://host/cover/2001/a--b.c.jpg')).toBe(
      'https://host/cover/hd/2001/a--b.c.avif',
    );
  });

  it('gives nothing without a cover', () => {
    expect(hdCoverUrl(undefined)).toBeUndefined();
    expect(hdCoverUrl('')).toBeUndefined();
    expect(hdCoverUrl('cover')).toBeUndefined();
  });
});
