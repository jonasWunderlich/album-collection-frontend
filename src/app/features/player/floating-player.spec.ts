import { TestBed } from '@angular/core/testing';
import { FloatingPlayer, PlayerMedia } from './floating-player';

const VIDEO: PlayerMedia = {
  kind: 'youtube',
  embedUrl: 'https://www.youtube-nocookie.com/embed/aaaaaaaaaaa',
  albumKey: '1979/germs--gi',
};

/** Stands in for IntersectionObserver: the test says when the slot is in view. */
class FakeObserver {
  static last?: FakeObserver;
  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeObserver.last = this;
  }
  observed = 0;
  observe(): void {
    this.observed++;
  }
  disconnect(): void {
    this.observed = 0;
  }
  report(visible: boolean): void {
    this.callback(
      [
        {
          isIntersecting: visible,
          intersectionRatio: visible ? 1 : 0,
        } as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    );
  }
}

describe('FloatingPlayer', () => {
  let player: FloatingPlayer;
  let slot: HTMLElement;
  const inView = (visible: boolean) => FakeObserver.last!.report(visible);

  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    player = TestBed.inject(FloatingPlayer);
    slot = document.createElement('div');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is hidden until a video starts, then docked on its slot', () => {
    expect(player.mode()).toBe('hidden');
    player.play(VIDEO, slot);
    inView(true);
    expect(player.mode()).toBe('docked');
    expect(player.isPlaying(VIDEO.albumKey, VIDEO.embedUrl)).toBe(true);
  });

  it('floats only while playing when the slot scrolls away', () => {
    player.play(VIDEO, slot);
    inView(true);
    inView(false);
    // Never played: scrolls away with its place
    expect(player.mode()).toBe('docked');

    player.setPlayback('playing');
    expect(player.mode()).toBe('floating');

    // Paused while floating: stays until × or its place is back
    player.setPlayback('paused');
    expect(player.mode()).toBe('floating');
    inView(true);
    expect(player.mode()).toBe('docked');
  });

  it('floats on when the details close while playing, and closes when they close paused', () => {
    player.play(VIDEO, slot);
    inView(true);
    player.setPlayback('playing');
    player.detach(slot);
    expect(player.mode()).toBe('floating');
    player.close();

    player.play(VIDEO, slot);
    inView(true);
    player.setPlayback('paused');
    player.detach(slot);
    expect(player.mode()).toBe('hidden');
    expect(player.media()).toBeUndefined();
  });

  it('closes when the video ends away from its place, keeps the end screen in it', () => {
    player.play(VIDEO, slot);
    inView(true);
    player.setPlayback('ended');
    expect(player.mode()).toBe('docked');

    player.setPlayback('playing');
    inView(false);
    expect(player.mode()).toBe('floating');
    player.setPlayback('ended');
    expect(player.mode()).toBe('hidden');
  });

  it('replaces the running video with a new one', () => {
    player.play(VIDEO, slot);
    inView(false);
    player.setPlayback('playing');
    expect(player.mode()).toBe('floating');

    const other = document.createElement('div');
    const next = {
      ...VIDEO,
      embedUrl: 'https://www.youtube-nocookie.com/embed/bbbbbbbbbbb',
    };
    player.play(next, other);
    inView(true);
    expect(player.media()?.embedUrl).toBe(next.embedUrl);
    expect(player.slot()).toBe(other);
    expect(player.mode()).toBe('docked');
  });
});
