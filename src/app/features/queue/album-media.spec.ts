import { AlbumDetail } from '../../api';
import { albumMediaOf, isPlayerUrl } from './album-media';

const DETAIL: AlbumDetail = {
  key: '2015/a--b',
  releaseYear: 2015,
  tracks: [
    { title: 'One', duration: '3:00' },
    { title: 'Two', duration: '4:00' },
  ],
  bandcamp: { albumId: 7 },
};
const video = (id: string, title: string) => ({
  url: `https://youtu.be/${id.repeat(11)}`,
  title,
});

describe('albumMediaOf', () => {
  it('plays all videos when they cover the album', () => {
    const videos = [video('a', 'One'), video('b', 'Two'), video('c', 'Live')];
    const media = albumMediaOf({ ...DETAIL, videos });
    expect(media.map(entry => [entry.kind, entry.title])).toEqual([
      ['youtube', 'One'],
      ['youtube', 'Two'],
      ['youtube', 'Live'],
    ]);
  });

  it('plays Bandcamp when only some songs have a video, with the length of the album', () => {
    const media = albumMediaOf({ ...DETAIL, videos: [video('a', 'One')] });
    expect(media).toEqual([expect.objectContaining({ kind: 'bandcamp', duration: 420 })]);
  });

  it('knows no length when a track has none', () => {
    const [media] = albumMediaOf({ ...DETAIL, tracks: [{ title: 'One' }] });
    expect(media.duration).toBeUndefined();
  });

  it('takes the few videos when there is no Bandcamp, nothing when there is neither', () => {
    const only = { ...DETAIL, bandcamp: undefined };
    expect(albumMediaOf({ ...only, videos: [video('a', 'One')] }).length).toBe(1);
    expect(albumMediaOf(only)).toEqual([]);
  });

  it('builds only addresses the storage check lets through', () => {
    const list = 'https://www.youtube.com/watch?v=aaaaaaaaaaa&list=PL1';
    const media = [
      ...albumMediaOf(DETAIL),
      ...albumMediaOf({ key: 'k', videos: [video('a', 'One'), { url: list }] }),
    ];
    expect(media.length).toBe(3);
    for (const { kind, embedUrl } of media)
      expect(isPlayerUrl(kind, embedUrl)).toBe(true);
    expect(isPlayerUrl('youtube', 'https://evil.example/embed/aaaaaaaaaaa')).toBe(false);
    expect(isPlayerUrl('youtube', 'javascript:alert(1)')).toBe(false);
    expect(isPlayerUrl('bandcamp', 'https://bandcamp.com/EmbeddedPlayer/../x')).toBe(
      false,
    );
  });
});
