import {
  albumLinksOf,
  albumVideosOf,
  moreAlbumLinksOf,
  searchTermOf,
  youtubeEmbedUrl,
  youtubeThumbnailUrl,
} from './album-links';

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

  it('lists the details links the pills do not show, by label', () => {
    const detail = {
      title: '(GI)',
      urlWikipedia: 'https://en.wikipedia.org/wiki/GI',
      links: [
        { portal: 'wikidata', url: 'https://www.wikidata.org/wiki/Q1' },
        { portal: 'rateyourmusic', url: 'https://rateyourmusic.com/release/album/x/' },
        { portal: 'wikipedia', lang: 'de', url: 'https://de.wikipedia.org/wiki/GI' },
        { portal: 'wikipedia', lang: 'en', url: 'https://en.wikipedia.org/wiki/GI' },
        { portal: 'allmusic', url: 'javascript:alert(1)' },
      ],
    };
    expect(
      albumLinksOf(detail).find(link => link.label === 'Rate Your Music')?.direct,
    ).toBe(true);
    expect(moreAlbumLinksOf(detail).map(link => link.label)).toEqual([
      'Wikidata',
      'Wikipedia (de)',
    ]);
  });

  it('puts the list video first and each YouTube video once', () => {
    const videos = albumVideosOf({
      urlVideo: 'https://youtu.be/aaaaaaaaaaa',
      videos: [
        { url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', title: 'Same' },
        { url: 'https://vimeo.com/1', title: 'Not YouTube' },
        {
          url: 'https://www.youtube.com/watch?v=bbbbbbbbbbb',
          title: 'Other',
          duration: 60,
        },
      ],
    });
    expect(videos.map(video => video.title)).toEqual([undefined, 'Other']);
    expect(videos[1].embedUrl).toBe('https://www.youtube-nocookie.com/embed/bbbbbbbbbbb');
  });

  it('gives the preview image of a single video, none for a playlist', () => {
    expect(
      youtubeThumbnailUrl('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?list=PL1'),
    ).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    expect(
      youtubeThumbnailUrl('https://www.youtube-nocookie.com/embed/videoseries?list=PL1'),
    ).toBeUndefined();
    expect(youtubeThumbnailUrl(undefined)).toBeUndefined();
  });
});
