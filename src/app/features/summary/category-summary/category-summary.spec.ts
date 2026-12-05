import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BASE_PATH } from '../../../api';
import { loadCountryShapes } from '../../../shared/country-shapes';
import { provideQueryCache } from '../../../shared/query';
import { CategorySummary } from './category-summary';

describe('CategorySummary', () => {
  let fixture: ComponentFixture<CategorySummary>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategorySummary],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CategorySummary);
  });

  afterEach(async () => {
    http.verify({ ignoreCancelled: true });
    // The country box loads the outlines lazily; let that finish before the test ends.
    await loadCountryShapes();
  });

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('sends no request without a name', () => {
    fixture.componentRef.setInput('kind', 'genre');
    TestBed.tick();
    http.expectNone(r => r.url === '/genre');
  });

  it('loads a style by name and shows its statistics and rankings', async () => {
    fixture.componentRef.setInput('kind', 'style');
    fixture.componentRef.setInput('name', 'Experimental');
    TestBed.tick();

    const req = http.expectOne(r => r.url === '/style');
    expect(req.request.params.get('name')).toBe('Experimental');
    req.flush({
      name: 'Experimental',
      description: { de: 'Musik-Genre', en: 'a general label' },
      origin: { year: '1960', countries: ['US', 'CA'] },
      albums: 10785,
      artists: 5712,
      firstYear: '1956',
      lastYear: '2026',
      decades: { '1950s': 5, '1960s': 84 },
      topArtists: [
        { name: 'Various', albums: 385 },
        { name: 'Merzbow', albums: 84 },
      ],
      topLabels: [{ name: 'Warp Records', albums: 129 }],
      genres: [{ name: 'Folk, World, &amp; Country', albums: 667 }],
      relatedStyles: [{ name: 'Ambient', albums: 1861 }],
    });
    await settle();

    expect(text()).toContain('Experimental');
    expect(text()).toContain('Musik-Genre');
    expect(text()).toContain('since 1960 in US, CA');
    expect(text()).toContain('10785 albums');
    expect(text()).toContain('1956–2026');
    expect(text()).toContain('Merzbow');
    expect(text()).not.toContain('Various');
    expect(text()).toContain('Warp Records');
    expect(text()).toContain('Folk, World, & Country');
    expect(text()).toContain('Ambient');
    expect(fixture.nativeElement.querySelectorAll('.decade').length).toBe(2);
  });

  it('shows a country without texts or image and with its name per language', async () => {
    fixture.componentRef.setInput('kind', 'country');
    fixture.componentRef.setInput('name', 'Germany');
    TestBed.tick();

    http
      .expectOne(r => r.url === '/country')
      .flush({
        code: 'Germany',
        name: { en: 'Germany' },
        description: {},
        about: [],
        imageUrl: '',
        albums: 7473,
        cities: [
          { name: 'Berlin', lat: 52.5, lon: 13.4, albums: 2007 },
          { name: 'Hamburg', lat: null, lon: null, albums: 834 },
        ],
      });
    await settle();

    expect(text()).toContain('Germany');
    expect(text()).toContain('Berlin');
    expect(text()).toContain('Hamburg');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.componentInstance.mapMarkers().map(m => m.value)).toEqual(['Berlin']);
  });

  it('shows the venues of a city on the map instead of the city and frames them', async () => {
    fixture.componentRef.setInput('kind', 'city');
    fixture.componentRef.setInput('name', 'New York');
    TestBed.tick();

    http
      .expectOne(r => r.url === '/city')
      .flush({
        name: 'New York',
        lat: 40.71,
        lon: -74.0,
        bounds: [
          [40.47, -74.25],
          [40.91, -73.7],
        ],
        venues: [
          {
            name: 'CBGB',
            lat: 40.72,
            lon: -73.99,
            type: 'Club',
            opened: '1973',
            closed: '2006',
            historic: true,
          },
          {
            name: 'Birdland',
            lat: 40.76,
            lon: -73.98,
            type: 'Venue',
            opened: '',
            closed: '',
          },
          { name: 'Far away', lat: 52.5, lon: 13.4, type: 'Club' },
          { name: 'No place', lat: null, lon: null },
        ],
      });
    await settle();

    const markers = fixture.componentInstance.mapMarkers();
    expect(markers.map(m => [m.label, m.detail, !!m.faded, !!m.main])).toEqual([
      ['CBGB', 'Club · 1973–2006', true, false],
      ['Birdland', '', false, false],
      ['Far away', 'Club', false, false],
    ]);
    // The venue that is far off (wrong geocode) doesn't widen the frame
    expect(fixture.componentInstance.mapBounds()).toEqual([
      [40.72, -73.99],
      [40.76, -73.98],
    ]);
  });

  it('shows nothing when the backend does not know the name', async () => {
    fixture.componentRef.setInput('kind', 'city');
    fixture.componentRef.setInput('name', 'Nowhere');
    TestBed.tick();

    http
      .expectOne(r => r.url === '/city')
      .flush('', { status: 404, statusText: 'Not Found' });
    await settle();

    expect(fixture.nativeElement.querySelector('section')).toBeNull();
    // An unknown name is no failure: no load error either.
    expect(fixture.nativeElement.querySelector('app-load-error')).toBeNull();
  });
});
