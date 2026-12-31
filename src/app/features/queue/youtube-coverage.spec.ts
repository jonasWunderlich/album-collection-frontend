import { AlbumDetail } from '../../api';
import { youtubeCovers } from './youtube-coverage';

const video = (index: number, title?: string, duration?: number) => ({
  url: `https://youtu.be/video00000${index}`,
  title,
  duration,
});
const TRACKS = [
  { title: 'Lexicon Devil', duration: '1:44' },
  { title: "What's Love", duration: '2:05' },
  { title: 'Love', duration: '3:00' },
  { title: 'Media Blitz', duration: '1:29' },
  { title: 'Café', duration: '4:10' },
];
const album = (videos: AlbumDetail['videos'], rest: Partial<AlbumDetail> = {}) =>
  youtubeCovers({ key: '2015/a--b', releaseYear: 2015, tracks: TRACKS, videos, ...rest });

describe('youtubeCovers', () => {
  it('finds the tracks in the titles of the videos', () => {
    const four = [
      video(1, 'Germs - Lexicon Devil (Official Video)'),
      video(2, 'GERMS: Whats Love'),
      video(3, 'Germs – Love'),
      video(4, 'germs cafe'),
    ];
    expect(album(four)).toBe(true);
    expect(album(four.slice(0, 3))).toBe(false);
  });

  it('counts each video once and only whole words', () => {
    expect(
      album([video(1, "What's Love"), video(2, 'Glove'), video(3, 'Trailer')], {
        tracks: TRACKS.slice(1, 3),
      }),
    ).toBe(false);
  });

  it('is content with half the tracks of an album older than Bandcamp', () => {
    const three = [
      video(1, 'Lexicon Devil'),
      video(2, 'Media Blitz'),
      video(3, 'Germs - Café'),
    ];
    expect(album(three)).toBe(false);
    expect(album(three, { releaseYear: 1979 })).toBe(true);
    // A reissue counts by its first release
    expect(album(three, { firstReleaseDate: '1979-10-01' })).toBe(true);
  });

  it('takes one video with the whole album', () => {
    expect(album([video(1, 'Germs - GI (Full Album)')])).toBe(true);
    expect(album([video(1, 'Germs - GI', 745)])).toBe(true);
    expect(album([video(1, 'Lexicon Devil', 104)])).toBe(false);
  });

  it('compares lengths when a video has no title', () => {
    const lengths = [104, 125, 181, 88].map((s, i) => video(i, undefined, s));
    expect(album(lengths)).toBe(true);
  });

  it('goes by number and length without a tracklist', () => {
    expect(album([video(1, 'Single', 200)], { tracks: [] })).toBe(false);
    expect(album([video(1, 'GI', 1600)], { tracks: undefined })).toBe(true);
    expect(album([], {})).toBe(false);
  });
});
