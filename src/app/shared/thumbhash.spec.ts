import { rgbaToThumbHash } from 'thumbhash';
import { testAlbum } from '../../testing/test-album';
import { thumbHashPreview } from './thumbhash';

/** ThumbHash of a small orange square, base64 like the crawler writes it. */
function sampleHash(): string {
  const size = 8;
  const rgba = new Uint8Array(size * size * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba.set([230, 120, 40, 255], i);
  }
  return btoa(String.fromCharCode(...rgbaToThumbHash(size, size, rgba)));
}

describe('thumbHashPreview', () => {
  it('turns a base64 ThumbHash into a PNG data URL and its average color', () => {
    const preview = thumbHashPreview(testAlbum({ thumbHash: sampleHash() }));
    expect(preview?.url).toMatch(/^data:image\/png;base64,/);
    expect(preview?.color).toMatch(/^rgb\(2[23]\d 1[12]\d (39|40|41)\)$/);
  });

  it('returns the same data URL again from the cache', () => {
    const album = testAlbum({ thumbHash: sampleHash() });
    expect(thumbHashPreview(album)).toBe(thumbHashPreview(album));
  });

  it('is undefined without a hash or with a broken one', () => {
    expect(thumbHashPreview(testAlbum())).toBeUndefined();
    expect(thumbHashPreview(testAlbum({ thumbHash: '' }))).toBeUndefined();
    expect(thumbHashPreview(testAlbum({ thumbHash: '%%%' }))).toBeUndefined();
  });
});
