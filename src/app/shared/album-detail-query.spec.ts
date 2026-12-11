import { splitAlbumKey } from './album-detail-query';

describe('splitAlbumKey', () => {
  it('splits year and cover stem at the first slash', () => {
    expect(splitAlbumKey('1979/germs--gi')).toEqual({ year: '1979', stem: 'germs--gi' });
  });

  it('gives nothing without a usable key', () => {
    expect(splitAlbumKey(undefined)).toBeUndefined();
    expect(splitAlbumKey('germs--gi')).toBeUndefined();
    expect(splitAlbumKey('1979/')).toBeUndefined();
  });
});
