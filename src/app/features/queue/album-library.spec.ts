import { TestBed } from '@angular/core/testing';
import { AlbumLibrary } from './album-library';
import { parse } from './library-storage';
import { AlbumRef, expandItem, pendingItem } from './queue-model';

const album = (key: string): AlbumRef => ({ key, title: key, artist: '' });
const videos = (key: string, count: number) =>
  expandItem(
    pendingItem(album(key)),
    Array.from({ length: count }, (_, i) => ({
      kind: 'youtube' as const,
      embedUrl: `https://www.youtube-nocookie.com/embed/${key}0000000${i}`,
      title: `${key}${i}`,
    })),
  );

describe('AlbumLibrary', () => {
  let library: AlbumLibrary;
  const titles = () => library.queue().map(item => item.media?.title);

  beforeEach(() => {
    localStorage.clear();
    library = TestBed.inject(AlbumLibrary);
  });
  afterEach(() => localStorage.clear());

  it('saves an album and forgets it again, the newest first', () => {
    library.toggleSaved(album('a'));
    library.toggleSaved(album('b'));
    expect(library.saved().map(entry => entry.key)).toEqual(['b', 'a']);
    library.toggleSaved(album('b'));
    expect(library.isSaved('b')).toBe(false);
    expect(library.isSaved('a')).toBe(true);
  });

  it('moves whole albums in the album view, single videos in the video view', () => {
    const [a, b] = [videos('a', 2), videos('b', 2)];
    library.update(() => [...a, ...b]);
    library.move([b[0].id], -1);
    expect(titles()).toEqual(['b0', 'b1', 'a0', 'a1']);
    library.move([b[0].id], -1);
    expect(titles()).toEqual(['b0', 'b1', 'a0', 'a1']);
    library.setByAlbum(false);
    library.move([a[0].id], -1);
    expect(titles()).toEqual(['b0', 'a0', 'b1', 'a1']);
  });

  it('lists a played album once, the last one first', () => {
    library.addPlayed(album('a'));
    library.addPlayed(album('b'));
    library.addPlayed(album('a'));
    expect(library.played().map(entry => entry.key)).toEqual(['a', 'b']);
  });
});

describe('parse', () => {
  it('starts empty with nothing or something broken', () => {
    const empty = { saved: [], queue: [], played: [], byAlbum: true };
    expect(parse(null)).toEqual(empty);
    expect(parse('{')).toEqual(empty);
    expect(parse('{"saved":[1,null],"queue":{}}')).toEqual(empty);
  });

  it('drops an entry whose address is not one of the players', () => {
    const [good] = videos('a', 1);
    const bad = {
      ...good,
      media: { kind: 'youtube', embedUrl: 'https://evil.example/' },
    };
    expect(parse(JSON.stringify({ queue: [bad, good] })).queue).toEqual([good]);
  });
});
