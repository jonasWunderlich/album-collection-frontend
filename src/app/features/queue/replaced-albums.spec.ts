import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query';
import { AlbumDetailLoader } from '../../shared/album-detail-query';
import { BandcampDock } from '../player/bandcamp';
import { FloatingPlayer } from '../player/floating-player';
import { AlbumLibrary } from './album-library';
import { ReplacedAlbums } from './replaced-albums';

const EMBED = 'https://www.youtube-nocookie.com/embed/';

describe('ReplacedAlbums', () => {
  let library: AlbumLibrary;
  let video: FloatingPlayer;
  let dock: BandcampDock;
  const slot = () => document.createElement('div');
  const queued = () => library.groups().map(group => group.album.key);
  const settle = async () => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  };
  const playVideo = async (albumKey: string) => {
    video.play({ kind: 'youtube', albumKey, embedUrl: `${EMBED}${albumKey}` }, slot());
    TestBed.tick();
    video.setPlayback('playing');
    await settle();
  };
  const playBandcamp = async (albumKey: string) => {
    dock.attach({ albumKey, embedUrl: `https://bandcamp.com/${albumKey}` }, slot());
    dock.activated(dock.players().at(-1)!);
    await settle();
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        QueryClient,
        {
          provide: AlbumDetailLoader,
          useValue: {
            options: (key: string) => ({
              queryKey: [key],
              queryFn: () =>
                Promise.resolve({
                  key,
                  title: key,
                  videos: [{ url: 'https://youtu.be/aaaaaaaaaaa' }],
                }),
            }),
          },
        },
      ],
    });
    library = TestBed.inject(AlbumLibrary);
    video = TestBed.inject(FloatingPlayer);
    dock = TestBed.inject(BandcampDock);
    TestBed.inject(ReplacedAlbums);
  });
  afterEach(() => localStorage.clear());

  it('queues an album another one replaces, once', async () => {
    await playVideo('a');
    expect(queued()).toEqual([]);
    await playVideo('b');
    expect(queued()).toEqual(['a']);
    await playBandcamp('c');
    expect(queued()).toEqual(['a', 'b']);
    await playVideo('a');
    await playVideo('d');
    expect(queued()).toEqual(['a', 'b', 'c']);
    expect(library.current()).toBeUndefined();
  });

  it('also one that was paused', async () => {
    await playVideo('a');
    video.setPlayback('paused');
    await settle();
    await playVideo('b');
    expect(queued()).toEqual(['a']);
  });

  it('not another video of the same album, nor one that ended or was closed', async () => {
    await playVideo('a');
    await playVideo('a');
    video.setPlayback('ended');
    await settle();
    await playVideo('b');
    video.dismiss();
    await settle();
    await playVideo('c');
    expect(queued()).toEqual([]);

    await playBandcamp('d');
    video.setPlayback('paused'); // the player obeys
    await settle();
    dock.stopActive();
    await settle();
    await playVideo('e');
    expect(queued()).toEqual(['c']);
  });
});
