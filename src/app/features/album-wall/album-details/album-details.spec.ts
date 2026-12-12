import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query';
import { Album, AlbumDetail, BASE_PATH } from '../../../api';
import { provideQueryCache } from '../../../shared/query';
import { SmoothHeight } from '../../../ui/smooth-height/smooth-height';
import { FloatingPlayer } from '../../player/floating-player';
import { AlbumDetails } from './album-details';

const ALBUM: Album = {
  key: '1979/germs--gi',
  albumArtist: ['Germs'],
  title: '(GI)',
  releaseYear: 1979,
  city: 'Los Angeles',
  state: 'CA',
  country: 'US',
  urlVideo: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
};

const DETAIL: AlbumDetail = {
  ...ALBUM,
  type: 'Album',
  releaseCountry: 'US',
  tracks: [
    { position: 'A1', title: 'What We Do Is Secret', duration: '0:42' },
    { position: 'A2', title: 'Communist Eyes', duration: '2:05' },
  ],
  credits: [
    { name: 'Joan Jett', role: 'Producer' },
    { name: 'Lorna Doom', role: 'Bass' },
  ],
  bandcampCredits: 'Recorded at Quad Teck',
  notes: 'Slash SR 103',
  videos: [
    { url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', title: 'Same as the list' },
    { url: 'https://youtu.be/bbbbbbbbbbb', title: 'Lexicon Devil', duration: 185 },
  ],
  links: [
    { portal: 'rateyourmusic', url: 'https://rateyourmusic.com/release/album/germs/gi/' },
    { portal: 'allmusic', url: 'https://www.allmusic.com/album/gi' },
  ],
  wikipedia: [
    {
      lang: 'en',
      title: '(GI)',
      url: 'https://en.wikipedia.org/wiki/(GI)',
      text: 'English text',
    },
    {
      lang: 'de',
      title: '(GI)',
      url: 'https://de.wikipedia.org/wiki/(GI)',
      text: 'Deutscher Text',
    },
  ],
  reviews: [
    {
      source: 'Pitchfork',
      rating: '9.0',
      ratingMax: '10',
      author: 'A. Writer',
      text: 'Loud &amp; fast.',
    },
  ],
};

describe('AlbumDetails', () => {
  let fixture: ComponentFixture<AlbumDetails>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumDetails],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AlbumDetails);
    fixture.componentRef.setInput('album', ALBUM);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the list data at once and adds the details once loaded', async () => {
    TestBed.tick();
    const req = http.expectOne('/albums/1979/germs--gi');

    // Before the answer: the list's album with a loading bar, no sections yet
    expect(element().textContent).toContain('(GI)');
    expect(element().textContent).toContain('Los Angeles, CA');
    expect(element().querySelector('app-loading-bar')).not.toBeNull();
    expect(element().querySelector('app-album-detail-sections')).toBeNull();
    const rym = () =>
      [...element().querySelectorAll<HTMLAnchorElement>('.portals a')].find(
        link => link.textContent?.trim() === 'Rate Your Music ↗',
      );
    expect(rym()?.title).toBe('Search on Rate Your Music');
    expect(rym()?.classList.contains('link-external')).toBe(true);

    req.flush(DETAIL);
    await settle();

    const text = element().textContent ?? '';
    expect(element().querySelector('app-loading-bar')).toBeNull();
    expect(text).toContain('Pressing');
    expect(text).toContain('What We Do Is Secret');
    expect(text).toContain('2 tracks · 2:47');
    expect(text).toContain('Producer');
    expect(text).toContain('Recorded at Quad Teck');
    expect(text).toContain('Deutscher Text');
    expect(text).toContain('9.0/10');
    expect(text).toContain('Loud & fast.');
    // The Rate Your Music pill now goes straight to the album; AllMusic waits behind "+1 mehr"
    expect(rym()?.href).toBe('https://rateyourmusic.com/release/album/germs/gi/');
    expect(rym()?.title).toBe('Rate Your Music');
    expect(text).toContain('+1 mehr');
  });

  it('blends from the old album to another one while it still shows the old one', () => {
    TestBed.tick();
    http.expectOne('/albums/1979/germs--gi');
    const shownAtCrossfade: string[] = [];
    const crossfade = vi
      .spyOn(SmoothHeight.prototype, 'crossfade')
      .mockImplementation(() => {
        shownAtCrossfade.push(
          element().querySelector('.title')?.textContent?.trim() ?? '',
        );
      });
    try {
      fixture.componentRef.setInput('album', {
        ...ALBUM,
        key: '1980/x--y',
        title: 'Other',
      });
      TestBed.tick();
      http.expectOne('/albums/1980/x--y');
      expect(shownAtCrossfade).toEqual(['(GI)']);
      expect(element().querySelector('.title')?.textContent).toContain('Other');
    } finally {
      crossfade.mockRestore();
    }
  });

  it('swaps the small cover for the high-resolution one once it has loaded', async () => {
    const images: { src: string; onload: (() => void) | null }[] = [];
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        onload: (() => void) | null = null;
        constructor() {
          images.push(this);
        }
      },
    );
    try {
      fixture.componentRef.setInput('album', {
        ...ALBUM,
        urlVideo: undefined,
        urlCover: '/cover/1979/germs--gi.webp',
      });
      TestBed.tick();
      http.expectOne('/albums/1979/germs--gi');
      const cover = () => element().querySelector<HTMLImageElement>('img.cover');
      expect(cover()?.getAttribute('src')).toBe('/cover/1979/germs--gi.webp');
      expect(images.map(image => image.src)).toEqual(['/cover/hd/1979/germs--gi.avif']);

      images[0].onload?.();
      TestBed.tick();
      expect(cover()?.getAttribute('src')).toBe('/cover/hd/1979/germs--gi.avif');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('steps through the videos the details bring', async () => {
    TestBed.tick();
    expect(element().querySelector('.video-nav')).toBeNull();
    http.expectOne('/albums/1979/germs--gi').flush(DETAIL);
    await settle();

    const preview = () =>
      element().querySelector('.video-preview img')?.getAttribute('src');
    expect(preview()).toBe('https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg');
    expect(element().querySelector('.video-nav .count')?.textContent).toBe('1 / 2');

    element().querySelector<HTMLButtonElement>('[aria-label="Next video"]')!.click();
    TestBed.tick();
    expect(preview()).toContain('bbbbbbbbbbb');
    expect(element().querySelector('.video-nav')?.textContent).toContain(
      'Lexicon Devil · 3:05',
    );
  });

  it('starts the video in the page player and shows its place while it plays there', async () => {
    TestBed.tick();
    http.expectOne('/albums/1979/germs--gi').flush(DETAIL);
    await settle();
    const player = TestBed.inject(FloatingPlayer);

    element().querySelector<HTMLButtonElement>('.video-preview')!.click();
    TestBed.tick();

    expect(player.media()).toEqual(
      expect.objectContaining({
        albumKey: '1979/germs--gi',
        embedUrl: 'https://www.youtube-nocookie.com/embed/aaaaaaaaaaa',
      }),
    );
    expect(player.slot()).toBe(element().querySelector('.video'));
    expect(element().querySelector('.video-preview')).toBeNull();
    expect(player.mode()).toBe('docked');

    // Playing, then the details close: the video floats on
    player.setPlayback('playing');
    fixture.destroy();
    expect(player.mode()).toBe('floating');
    player.close();
  });

  it('keeps the list data when the details fail and loads again on retry', async () => {
    const client = TestBed.inject(QueryClient);
    client.setDefaultOptions({
      queries: { ...client.getDefaultOptions().queries, retry: false },
    });
    TestBed.tick();
    http
      .expectOne('/albums/1979/germs--gi')
      .flush('down', { status: 503, statusText: 'Service Unavailable' });
    await settle();

    expect(element().textContent).toContain('(GI)');
    expect(element().querySelector('app-load-error')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('app-load-error button')!.click();
    TestBed.tick();
    http.expectOne('/albums/1979/germs--gi').flush(DETAIL);
    await settle();
    expect(element().querySelector('app-load-error')).toBeNull();
    expect(element().textContent).toContain('What We Do Is Secret');
  });
});
