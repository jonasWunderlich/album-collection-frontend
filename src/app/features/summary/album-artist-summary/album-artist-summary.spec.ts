import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BASE_PATH } from '../../../api';
import { AlbumArtistSummary } from './album-artist-summary';

describe('AlbumArtistSummary', () => {
  let fixture: ComponentFixture<AlbumArtistSummary>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumArtistSummary],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AlbumArtistSummary);
  });

  afterEach(() => {
    // The map looks up where the entry comes from; covered by PlaceMap itself.
    http.match(r => r.url === '/city' || r.url === '/country');
    http.verify({ ignoreCancelled: true });
  });

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('sends no request without name or discogsId', () => {
    TestBed.tick();
    http.expectNone(r => r.url === '/albumArtist');
  });

  it('loads the artist by name and shows the summary', async () => {
    fixture.componentRef.setInput('name', 'Can');
    TestBed.tick();

    const req = http.expectOne(r => r.url === '/albumArtist');
    expect(req.request.params.get('name')).toBe('Can');
    expect(req.request.params.has('discogsId')).toBe(false);
    req.flush({
      name: 'Can',
      discogsId: 22917,
      country: 'Germany',
      genres: ['Rock'],
      styles: ['Krautrock'],
      albums: 12,
      myRating: 8.5,
      myRatedAlbums: 4,
      members: ['Holger Czukay', { name: 'Irmin Schmidt' }],
      communityRatings: { musicbrainz: { average: 4.1, votes: 30 } },
      description: { en: 'German band from Cologne.' },
    });
    await settle();

    expect(text()).toContain('Can');
    expect(text()).toContain('Germany');
    expect(text()).toContain('Krautrock');
    expect(text()).toContain('Holger Czukay, Irmin Schmidt');
    expect(text()).toContain('musicbrainz 4.1');
    expect(text()).toContain('German band from Cologne.');
    const discogs = fixture.nativeElement.querySelector(
      'a.link-external',
    ) as HTMLAnchorElement;
    expect(discogs.href).toBe('https://www.discogs.com/artist/22917');
  });

  it('asks by discogsId when one is given', () => {
    fixture.componentRef.setInput('name', 'Can');
    fixture.componentRef.setInput('discogsId', 22917);
    TestBed.tick();

    const req = http.expectOne(r => r.url === '/albumArtist');
    expect(req.request.params.get('discogsId')).toBe('22917');
  });

  it('shows nothing for an unknown artist', async () => {
    fixture.componentRef.setInput('name', 'Nobody');
    TestBed.tick();
    http
      .expectOne(r => r.url === '/albumArtist')
      .flush('Album artist not found.', { status: 404, statusText: 'Not Found' });
    await settle();

    expect(fixture.nativeElement.querySelector('.summary')).toBeNull();
  });

  it('shows the image from the data and hides it when it fails to load', async () => {
    fixture.componentRef.setInput('name', 'X');
    TestBed.tick();
    http
      .expectOne(r => r.url === '/albumArtist')
      .flush({
        name: 'X',
        images: [
          { type: 'secondary', uri: 'https://img/2.jpg' },
          { type: 'primary', uri: 'https://img/1.jpg' },
        ],
      });
    await settle();

    const img = fixture.nativeElement.querySelector('img.portrait') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://img/1.jpg');

    img.dispatchEvent(new Event('error'));
    TestBed.tick();
    expect(fixture.nativeElement.querySelector('img.portrait')).toBeNull();
  });

  it('shows no image when the data has none', async () => {
    fixture.componentRef.setInput('name', 'X');
    TestBed.tick();
    http.expectOne(r => r.url === '/albumArtist').flush({ name: 'X' });
    await settle();

    expect(fixture.nativeElement.querySelector('.summary')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('img.portrait')).toBeNull();
  });

  it('shows a person with tagline, life years, featured links and the longest about text', async () => {
    fixture.componentRef.setInput('name', 'Sarah Davachi');
    TestBed.tick();
    http
      .expectOne(r => r.url === '/albumArtist')
      .flush({
        name: 'Sarah Davachi',
        type: 'Person',
        description: { en: 'musician', de: 'kanadische Komponistin' },
        area: 'United States',
        foundedIn: 'Calgary',
        founded: '',
        born: '1987',
        memberOf: ['Some Group (2)'],
        imageUrl: 'https://img/davachi.jpg',
        bandcamp: 'https://sarahdavachi.bandcamp.com/',
        links: [
          { portal: 'wikipedia', url: 'https://en.wikipedia.org/wiki/Sarah_Davachi' },
          { portal: 'wikipedia', url: 'https://de.wikipedia.org/wiki/Sarah_Davachi' },
          { portal: 'spotify', url: 'https://open.spotify.com/artist/x' },
        ],
        about: [
          { portal: 'discogs', lang: 'en', text: 'Short Discogs text.', license: 'CC0' },
          {
            portal: 'wikipedia',
            lang: 'en',
            text: 'Longer Wikipedia text about her.',
            license: 'CC BY-SA 4.0',
          },
        ],
        communityRating: 7.9,
        communityVotes: 210,
      });
    await settle();

    expect(text()).toContain('kanadische Komponistin');
    expect(text()).toContain('Person · Calgary, United States · born 1987');
    expect(text()).toContain('community 7.9');
    expect(text().replace(/\s+/g, ' ')).toMatch(/Member of: ?Some Group/);
    expect(text()).toContain('Longer Wikipedia text about her.');
    expect(fixture.nativeElement.querySelector('img.portrait').getAttribute('src')).toBe(
      'https://img/davachi.jpg',
    );
    const links = [...fixture.nativeElement.querySelectorAll('a.link-external')].map(
      (a: HTMLAnchorElement) => a.textContent?.trim(),
    );
    expect(links).toEqual(['Wikipedia ↗', 'Bandcamp ↗']);
  });
});
