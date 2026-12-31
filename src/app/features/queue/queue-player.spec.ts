import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AlbumDetail, BASE_PATH } from '../../api';
import { provideQueryCache } from '../../shared/query';
import { BandcampDock } from '../player/bandcamp';
import { FloatingPlayer } from '../player/floating-player';
import { AlbumLibrary } from './album-library';
import { AlbumRef } from './queue-model';
import { BANDCAMP_EXTRA_S, QueuePlayer } from './queue-player';

const embed = (id: string) => `https://www.youtube-nocookie.com/embed/${id.repeat(11)}`;
const watch = (id: string) => ({ url: `https://youtu.be/${id.repeat(11)}`, title: id });

const TWO: AlbumRef = { key: '1979/two', title: 'Two videos', artist: 'A' };
const ONE: AlbumRef = { key: '1980/one', title: 'One video', artist: 'B' };
const CAMP: AlbumRef = { key: '2020/camp', title: 'Bandcamp', artist: 'C' };
const NONE: AlbumRef = { key: '2021/none', title: 'Nothing', artist: 'D' };
const DETAILS: Record<string, AlbumDetail> = {
  [TWO.key]: { ...TWO, artist: 'A', videos: [watch('a'), watch('b')] },
  [ONE.key]: { ...ONE, artist: 'B', videos: [watch('c')] },
  [CAMP.key]: {
    ...CAMP,
    artist: 'C',
    bandcamp: { albumId: 7 },
    tracks: [{ title: 'x', duration: '1:00' }],
  },
  [NONE.key]: { ...NONE, artist: 'D' },
};

describe('QueuePlayer', () => {
  let queue: QueuePlayer;
  let library: AlbumLibrary;
  let video: FloatingPlayer;
  let dock: BandcampDock;

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    });
    queue = TestBed.inject(QueuePlayer);
    library = TestBed.inject(AlbumLibrary);
    video = TestBed.inject(FloatingPlayer);
    dock = TestBed.inject(BandcampDock);
  };
  /** Lets the lookups run and answers them. */
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(1);
      for (const request of TestBed.inject(HttpTestingController).match(() => true)) {
        const key = Object.keys(DETAILS).find(k => request.request.url.endsWith(k))!;
        request.flush(DETAILS[key]);
      }
    }
    TestBed.tick();
  };
  const add = async (...albums: AlbumRef[]) => {
    albums.forEach(album => queue.enqueue(album));
    await settle();
  };
  const playing = () => library.current()?.media?.embedUrl;
  const end = async () => {
    queue.setPlayback('playing');
    queue.ended();
    await settle();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    setup();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('queues all videos of an album without starting', async () => {
    await add(TWO, ONE);
    expect(library.queue().map(item => item.media?.embedUrl)).toEqual([
      embed('a'),
      embed('b'),
      embed('c'),
    ]);
    expect(library.groups().map(group => group.items.length)).toEqual([2, 1]);
    expect(playing()).toBeUndefined();
  });

  it('plays one after the other and notes the played albums', async () => {
    await add(TWO, ONE);
    await queue.next();
    expect(playing()).toBe(embed('a'));
    await end();
    expect(playing()).toBe(embed('b'));
    expect(library.played()).toEqual([]);
    await end();
    expect(playing()).toBe(embed('c'));
    expect(library.played().map(album => album.key)).toEqual([TWO.key]);
    await end();
    expect(library.current()).toBeUndefined();
    expect(library.played().map(album => album.key)).toEqual([ONE.key, TWO.key]);
  });

  it('puts what was cut off back to the front when it is stopped', async () => {
    await add(TWO);
    await queue.next();
    queue.stop();
    expect(library.current()).toBeUndefined();
    expect(library.queue().map(item => item.media?.embedUrl)).toEqual([
      embed('a'),
      embed('b'),
    ]);
    expect(library.groups().length).toBe(1);
  });

  it('pauses for a video of the album details, and pauses that one when it starts', async () => {
    const controls = { play: vi.fn(), pause: vi.fn() };
    queue.connect(controls);
    await add(TWO);
    await queue.next();
    queue.setPlayback('playing');
    TestBed.tick();
    expect(controls.pause).not.toHaveBeenCalled();

    const other = { kind: 'youtube' as const, embedUrl: embed('z'), albumKey: 'z' };
    video.play(other, document.createElement('div'));
    video.setPlayback('playing');
    TestBed.tick();
    expect(controls.pause).toHaveBeenCalledTimes(1);

    queue.setPlayback('paused');
    const before = video.pauseRequest();
    queue.togglePause();
    expect(controls.play).toHaveBeenCalledTimes(1);
    expect(video.pauseRequest()).toBe(before + 1);
    // Its own start doesn't turn it off again
    TestBed.tick();
    expect(controls.pause).toHaveBeenCalledTimes(1);

    // Ends in the details: the queue doesn't start by itself
    video.setPlayback('ended');
    TestBed.tick();
    expect(playing()).toBe(embed('a'));
  });

  it('stops its Bandcamp player, which can not pause, for one of the details', async () => {
    await add(CAMP);
    await queue.next();
    TestBed.tick();
    expect(queue.canPause()).toBe(false);
    const slot = document.createElement('div');
    dock.attach({ albumKey: 'x', embedUrl: 'https://bandcamp.com/x' }, slot);
    dock.activated(dock.players()[0]);
    TestBed.tick();
    expect(library.current()).toBeUndefined();
    expect(library.queue().length).toBe(1);

    await queue.next();
    expect(dock.active()).toBeUndefined();
  });

  it('skips a video that can not be played', async () => {
    await add(ONE, TWO);
    await queue.next();
    queue.failed();
    await settle();
    expect(playing()).toBe(embed('a'));
    expect(queue.notice()).toContain('Übersprungen');
    expect(library.played()).toEqual([]);
  });

  it('drops an album with nothing to play and says so', async () => {
    await add(NONE);
    expect(library.queue()).toEqual([]);
    expect(queue.notice()).toContain('Nothing');
  });

  it('starts Bandcamp and goes on after its length', async () => {
    await add(CAMP, ONE);
    await queue.next();
    TestBed.tick();
    expect(library.current()?.media?.kind).toBe('bandcamp');
    queue.setPlayback('playing');
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(59_000);
    expect(library.current()?.album.key).toBe(CAMP.key);
    await vi.advanceTimersByTimeAsync((BANDCAMP_EXTRA_S + 1) * 1000);
    expect(playing()).toBe(embed('c'));
  });

  it('waits for the button once someone clicked into Bandcamp', async () => {
    await add(CAMP, ONE);
    await queue.next();
    TestBed.tick();
    queue.setPlayback('playing');
    TestBed.tick();
    queue.setPlayback('unknown');
    TestBed.tick();
    expect(queue.manual()).toBe(true);
    await vi.advanceTimersByTimeAsync(200_000);
    expect(library.current()?.album.key).toBe(CAMP.key);
    await queue.next();
    expect(playing()).toBe(embed('c'));
  });

  it('starts a picked entry first; the one that played comes after it', async () => {
    await add(TWO, ONE);
    await queue.next();
    TestBed.tick();
    await queue.playItems([library.queue().at(-1)!.id]);
    expect(playing()).toBe(embed('c'));
    expect(library.queue().map(item => item.media?.embedUrl)).toEqual([
      embed('a'),
      embed('b'),
    ]);
  });

  it('jumps ahead within the album that plays', async () => {
    await add(TWO);
    await queue.next();
    await queue.playItems([library.queue()[0].id]);
    expect(playing()).toBe(embed('b'));
    expect(library.queue()).toEqual([]);
  });

  it('keeps everything over a reload, what played at the front', async () => {
    library.toggleSaved(CAMP);
    await add(TWO);
    await queue.next();
    library.setByAlbum(false);
    TestBed.resetTestingModule();
    setup();
    expect(library.isSaved(CAMP.key)).toBe(true);
    expect(library.byAlbum()).toBe(false);
    expect(library.queue().map(item => item.media?.embedUrl)).toEqual([
      embed('a'),
      embed('b'),
    ]);
  });
});
