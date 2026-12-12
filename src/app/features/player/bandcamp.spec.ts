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
  it('builds the 120 px player from the album id', () => {
    expect(bandcampEmbedUrl({ albumId: 2497221679 })).toBe(
      'https://bandcamp.com/EmbeddedPlayer/album=2497221679/size=large/bgcol=ffffff/linkcol=0687f5/artwork=small/tracklist=false/transparent=true/',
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
  let slot: HTMLElement;
  let report: (visible: boolean) => void;

  class FakeObserver {
    constructor(callback: IntersectionObserverCallback) {
      report = visible =>
        callback(
          [
            {
              isIntersecting: visible,
              intersectionRatio: visible ? 1 : 0,
            } as IntersectionObserverEntry,
          ],
          this as unknown as IntersectionObserver,
        );
    }
    observed = false;
    observe(): void {
      this.observed = true;
    }
    disconnect(): void {
      this.observed = false;
    }
  }

  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    dock = TestBed.inject(BandcampDock);
    video = TestBed.inject(FloatingPlayer);
    slot = document.createElement('div');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('docks a player on the open details, which scrolls away until it plays', () => {
    dock.attach(ALBUM, slot);
    report(true);
    const [media] = dock.players();
    expect(dock.modeOf(media)).toBe('docked');
    report(false);
    expect(dock.modeOf(media)).toBe('docked');

    dock.activated(media);
    expect(dock.modeOf(media)).toBe('floating');
    expect(dock.floating()).toBe(true);
    report(true);
    expect(dock.modeOf(media)).toBe('docked');
  });

  it('floats on when the details close, docks back when they open again', () => {
    dock.attach(ALBUM, slot);
    const [media] = dock.players();
    dock.activated(media);
    dock.detach(slot);
    expect(dock.players()).toEqual([media]);
    expect(dock.modeOf(media)).toBe('floating');

    const again = document.createElement('div');
    dock.attach({ ...ALBUM }, again);
    report(true);
    expect(dock.players()).toEqual([media]);
    expect(dock.modeOf(media)).toBe('docked');
  });

  it('drops a player that never played when its details close', () => {
    dock.attach(ALBUM, slot);
    dock.detach(slot);
    expect(dock.players()).toEqual([]);
  });

  it('replaces the playing album when another one is started', () => {
    dock.attach(ALBUM, slot);
    const [first] = dock.players();
    dock.activated(first);
    dock.detach(slot);

    const other = document.createElement('div');
    dock.attach({ ...ALBUM, albumKey: '1981/a--b' }, other);
    expect(dock.players().length).toBe(2);
    const second = dock.players()[1];
    dock.activated(second);
    expect(dock.players()).toEqual([second]);
  });

  it('pauses a playing video when a player is clicked', () => {
    video.play(VIDEO, slot);
    video.setPlayback('playing');
    TestBed.tick();
    const before = video.pauseRequest();
    const bandcampSlot = document.createElement('div');
    dock.attach(ALBUM, bandcampSlot);
    dock.activated(dock.players()[0]);
    expect(video.pauseRequest()).toBe(before + 1);
  });

  it('stops when a video starts: loaded anew in its slot, closed when floating', () => {
    dock.attach(ALBUM, slot);
    report(true);
    const [docked] = dock.players();
    dock.activated(docked);
    video.play(VIDEO, document.createElement('div'));
    video.setPlayback('playing');
    TestBed.tick();
    expect(dock.active()).toBeUndefined();
    expect(dock.players()[0]).not.toBe(docked);
    expect(dock.players()[0]).toEqual(docked);

    dock.activated(dock.players()[0]);
    dock.detach(slot);
    video.setPlayback('paused');
    video.setPlayback('playing');
    TestBed.tick();
    expect(dock.players()).toEqual([]);
  });

  it('× stops the active player', () => {
    dock.attach(ALBUM, slot);
    dock.activated(dock.players()[0]);
    dock.detach(slot);
    dock.stopActive();
    expect(dock.players()).toEqual([]);
  });
});
