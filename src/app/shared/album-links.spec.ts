import { albumLinksOf, searchTermOf, youtubeEmbedUrl } from './album-links';

describe('album links', () => {
  it('searches the portals for artist and title', () => {
    const links = albumLinksOf({ albumArtist: ['Can '], title: 'Tago Mago' });
    expect(searchTermOf({ albumArtist: ['Can '], title: 'Tago Mago' })).toBe(
      'Can Tago Mago',
    );
    expect(links.map(link => link.label)).toEqual([
      'Discogs',
      'Rate Your Music',
      'Spotify',
      'Apple Music',
    ]);
    expect(links[0].url).toBe(
      'https://www.discogs.com/search/?q=Can%20Tago%20Mago&type=all',
    );
    expect(links.every(link => !link.direct)).toBe(true);
  });

  it('links straight to a portal when the album has a link there, and keeps its other links', () => {
    const links = albumLinksOf({
      artist: 'Germs',
      title: '(GI)',
      urlAlbum: 'https://open.spotify.com/album/123',
      urlWikipedia: 'https://en.wikipedia.org/wiki/GI',
    });
    expect(links.find(link => link.label === 'Spotify')).toEqual({
      label: 'Spotify',
      url: 'https://open.spotify.com/album/123',
      direct: true,
    });
    expect(links.at(-1)).toEqual({
      label: 'Wikipedia',
      url: 'https://en.wikipedia.org/wiki/GI',
      direct: true,
    });
  });

  it('names a Bandcamp album link', () => {
    const links = albumLinksOf({
      artist: 'X',
      title: 'Y',
      urlAlbum: 'https://x.bandcamp.com/album/y',
    });
    expect(links.at(-1)?.label).toBe('Bandcamp');
  });

  it('builds YouTube embed addresses', () => {
    const embed = 'https://www.youtube-nocookie.com/embed/';
    expect(youtubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      `${embed}dQw4w9WgXcQ`,
    );
    expect(youtubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ?t=3')).toBe(
      `${embed}dQw4w9WgXcQ`,
    );
    expect(youtubeEmbedUrl('https://music.youtube.com/playlist?list=OLAK5uy_abc')).toBe(
      `${embed}videoseries?list=OLAK5uy_abc`,
    );
    expect(youtubeEmbedUrl('https://vimeo.com/123')).toBeUndefined();
    expect(youtubeEmbedUrl('https://youtu.be/...')).toBeUndefined();
    expect(youtubeEmbedUrl('not a url')).toBeUndefined();
  });
});
