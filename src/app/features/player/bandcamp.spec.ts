import { TestBed } from '@angular/core/testing';
import { BandcampDock, BandcampMedia, bandcampEmbedUrl } from './bandcamp';
import { FloatingPlayer, PlayerMedia } from './floating-player';

const ALBUM: BandcampMedia = {
  albumKey: '1979/germs--gi',
  title: 'GI',
  embedUrl: 'https://bandcamp.com/EmbeddedPlayer/album=7/size=small/',
};

const VIDEO: PlayerMedia = {
  kind: 'youtube',
  embedUrl: 'https://www.youtube-nocookie.com/embed/aaaaaaaaaaa',
  albumKey: '1980/x--y',
};

describe('bandcampEmbedUrl', () => {
  it('builds the small player from the album id', () => {
    expect(bandcampEmbedUrl({ albumId: 2497221679 })).toBe(
      'https://bandcamp.com/EmbeddedPlayer/album=2497221679/size=small/bgcol=ffffff/linkcol=0687f5/transparent=true/',
    );
  });

  it('prefers the album id and falls back to the track id', () => {
    expect(bandcampEmbedUrl({ albumId: 1, trackId: 2 })).toContain('/album=1/');
    expect(bandcampEmbedUrl({ trackId: 42 })).toContain('/track=42/');
  });

  it('gives nothing without a usable id', () => {
    expect(bandcampEmbedUrl(undefined)).toBeUndefined();
    expect(bandcampEmbedUrl({ about: 'x' })).toBeUndefined();
    expect(bandcampEmbedUrl({ albumId: 0 })).toBeUndefined();
    expect(bandcampEmbedUrl({ albumId: 1.5 })).toBeUndefined();
  });
});

describe('BandcampDock', () => {
  let dock: BandcampDock;
  let video: FloatingPlayer;
  const slot = document.createElement('div');

  beforeEach(() => {
    dock = TestBed.inject(BandcampDock);
    video = TestBed.inject(FloatingPlayer);
  });

  it('loads an album, replaces it, and closes with ×', () => {
    dock.play(ALBUM);
    expect(dock.isLoaded(ALBUM.albumKey)).toBe(true);
    dock.play({ ...ALBUM, albumKey: '1981/a--b' });
    expect(dock.isLoaded(ALBUM.albumKey)).toBe(false);
    dock.close();
    expect(dock.media()).toBeUndefined();
  });

  it('pauses a playing video when it starts or is clicked', () => {
    video.play(VIDEO, slot);
    video.setPlayback('playing');
    TestBed.tick();
    const before = video.pauseRequest();
    dock.play(ALBUM);
    expect(video.pauseRequest()).toBe(before + 1);
    video.setPlayback('paused');
    video.setPlayback('playing');
    TestBed.tick();
    dock.activated();
    expect(video.pauseRequest()).toBe(before + 2);
  });

  it('is loaded anew (stopped) when a video starts, keeping the album', () => {
    dock.play(ALBUM);
    const loaded = dock.media();
    video.play(VIDEO, slot);
    video.setPlayback('playing');
    TestBed.tick();
    expect(dock.media()).not.toBe(loaded);
    expect(dock.media()).toEqual(loaded);

    // Not started again since: no further reload
    const stopped = dock.media();
    video.setPlayback('paused');
    video.setPlayback('playing');
    TestBed.tick();
    expect(dock.media()).toBe(stopped);
  });
});
