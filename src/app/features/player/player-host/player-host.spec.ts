import { playerSrc } from './player-host';

describe('playerSrc', () => {
  it('switches the API on and starts at once', () => {
    const src = playerSrc(
      {
        kind: 'youtube',
        embedUrl: 'https://www.youtube-nocookie.com/embed/aaaaaaaaaaa',
        albumKey: 'k',
      },
      'https://example.org',
    );
    expect(src).toBe(
      'https://www.youtube-nocookie.com/embed/aaaaaaaaaaa?enablejsapi=1&autoplay=1&playsinline=1&origin=https%3A%2F%2Fexample.org',
    );
  });

  it('keeps a playlist', () => {
    const src = playerSrc(
      {
        kind: 'youtube',
        embedUrl: 'https://www.youtube-nocookie.com/embed/videoseries?list=PL123',
        albumKey: 'k',
      },
      undefined,
    );
    expect(src).toBe(
      'https://www.youtube-nocookie.com/embed/videoseries?list=PL123&enablejsapi=1&autoplay=1&playsinline=1',
    );
  });
});
