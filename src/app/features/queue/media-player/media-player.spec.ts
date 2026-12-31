import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { YoutubeApi, YoutubeApiLoader, YT_STATE } from '../../player/youtube-api';
import { AlbumMedia } from '../album-media';
import { QueuePlayer } from '../queue-player';
import { autoplaySrc, MediaPlayer } from './media-player';

const video = (id: string): AlbumMedia => ({
  kind: 'youtube',
  embedUrl: `https://www.youtube-nocookie.com/embed/${id.repeat(11)}`,
});
const CAMP: AlbumMedia = {
  kind: 'bandcamp',
  embedUrl: 'https://bandcamp.com/EmbeddedPlayer/album=7/size=large/',
};

describe('MediaPlayer', () => {
  let fixture: ComponentFixture<MediaPlayer>;
  let queue: QueuePlayer;
  let made: FakePlayer[];

  class FakePlayer {
    loadVideoById = vi.fn();
    pauseVideo = vi.fn();
    destroy = vi.fn();
    constructor(
      readonly iframe: HTMLIFrameElement,
      readonly options: ConstructorParameters<YoutubeApi['Player']>[1],
    ) {
      made.push(this);
    }
    state(data: number): void {
      this.options.events.onStateChange!({ data });
    }
  }

  const iframe = () =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLIFrameElement>('iframe')!;
  const show = async (media: AlbumMedia) => {
    fixture.componentRef.setInput('media', media);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    made = [];
    const api = { Player: FakePlayer } as unknown as YoutubeApi;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: YoutubeApiLoader, useValue: { load: () => Promise.resolve(api) } },
      ],
    });
    queue = TestBed.inject(QueuePlayer);
    fixture = TestBed.createComponent(MediaPlayer);
    await show(video('a'));
  });

  it('loads the next video in the same iframe once the player has answered', async () => {
    const first = iframe();
    made[0].state(YT_STATE.PLAYING);
    expect(queue.playback()).toBe('playing');
    await show(video('b'));
    expect(iframe()).toBe(first);
    expect(made[0].loadVideoById).toHaveBeenCalledWith('b'.repeat(11));
    expect(made.length).toBe(1);
  });

  it('makes a new iframe when it can not, and for Bandcamp', async () => {
    const first = iframe();
    await show(video('b'));
    expect(iframe()).not.toBe(first);
    made[1].state(YT_STATE.PLAYING);
    await show(CAMP);
    expect(iframe().src).toContain('bandcamp.com');
    expect(made[1].destroy).toHaveBeenCalled();
  });

  it('reports the end once, not the late one of the video before', () => {
    const ended = vi.spyOn(queue, 'ended').mockImplementation(() => undefined);
    made[0].state(YT_STATE.ENDED);
    expect(ended).not.toHaveBeenCalled();
    made[0].state(YT_STATE.PLAYING);
    made[0].state(YT_STATE.ENDED);
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('skips a video that may not be embedded, but not on other errors', () => {
    const failed = vi.spyOn(queue, 'failed').mockImplementation(() => undefined);
    made[0].options.events.onError!({ data: 153 });
    expect(failed).not.toHaveBeenCalled();
    made[0].options.events.onError!({ data: 150 });
    expect(failed).toHaveBeenCalledTimes(1);
  });

  it('knows from the message of Bandcamp that it plays, only from its own iframe', async () => {
    await show(CAMP);
    queue.setPlayback('loading');
    const send = (source: Window | null, origin = 'https://bandcamp.com') =>
      window.dispatchEvent(
        new MessageEvent('message', { data: 'playerinited', origin, source }),
      );
    send(window);
    send(iframe().contentWindow, 'https://evil.example');
    expect(queue.playback()).toBe('loading');
    send(iframe().contentWindow);
    expect(queue.playback()).toBe('playing');
  });

  it('starts Bandcamp by itself', () => {
    expect(autoplaySrc(CAMP, undefined)).toBe(
      'https://bandcamp.com/EmbeddedPlayer/album=7/size=large/facebook.com=1/',
    );
  });
});
