import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BASE_PATH } from '../../../api';
import { provideQueryCache } from '../../../shared/query';
import { PeriodSummary } from './period-summary';

describe('PeriodSummary', () => {
  let fixture: ComponentFixture<PeriodSummary>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PeriodSummary],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PeriodSummary);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('loads a decade with totals, years, rankings and highlights', async () => {
    fixture.componentRef.setInput('kind', 'decade');
    fixture.componentRef.setInput('value', 1990);
    TestBed.tick();

    const req = http.expectOne(r => r.url === '/decade');
    expect(req.request.params.get('decade')).toBe('1990');
    req.flush({
      decade: 1990,
      totals: { albums: 8920, share: 0.1669, artists: 4777, myRating: 7.1 },
      genres: [{ name: 'Folk, World, &amp; Country', albums: 512, share: 0.057 }],
      artists: [
        { name: 'Various', albums: 551 },
        { name: 'Melvins', albums: 31 },
      ],
      cities: [{ key: 'New York, US', albums: 592 }],
      highlights: [
        {
          key: '1990/ween--god-ween-satan',
          albumArtists: ['Ween', 'Guest &amp; Friends'],
          title: 'God Ween Satan',
          releaseYear: 1990,
          myRating: 10,
        },
      ],
      years: [
        { year: 1990, albums: 618 },
        { year: 1991, albums: 710 },
      ],
    });
    await settle();

    const text = element().textContent ?? '';
    expect(element().querySelector('.name')?.textContent).toBe('1990s');
    expect(text).toContain('8.920 albums');
    expect(text).toContain('16,7 % of the collection');
    expect(text).toContain('Folk, World, & Country');
    expect(text).not.toContain('Various');
    expect(text).toContain('Melvins');
    expect(text).toContain('God Ween Satan');
    const highlightArtists = [
      ...element().querySelectorAll<HTMLAnchorElement>(
        '.highlights a[data-filter="albumArtist"]',
      ),
    ].map(link => link.textContent?.trim());
    expect(highlightArtists).toEqual(['Ween', 'Guest & Friends']);
    expect(element().querySelectorAll('.decade').length).toBe(2);

    const city = element().querySelector<HTMLAnchorElement>('a[data-filter="city"]');
    expect(city?.textContent).toBe('New York, US');
    expect(city?.getAttribute('href')).toContain('city=New%20York');
  });

  it('loads a year and links its decade', async () => {
    fixture.componentRef.setInput('kind', 'releaseYear');
    fixture.componentRef.setInput('value', 1968);
    TestBed.tick();

    const req = http.expectOne(r => r.url === '/year');
    expect(req.request.params.get('year')).toBe('1968');
    req.flush({ year: 1968, decade: 1960, totals: { albums: 228 } });
    await settle();

    expect(element().querySelector('.name')?.textContent).toBe('1968');
    const decade = element().querySelector<HTMLAnchorElement>('a[data-filter="decade"]');
    expect(decade?.textContent).toBe('1960s');
  });

  it('shows the written text with its AI source', async () => {
    fixture.componentRef.setInput('kind', 'decade');
    fixture.componentRef.setInput('value', 1980);
    TestBed.tick();

    http
      .expectOne(r => r.url === '/decade')
      .flush({
        decade: 1980,
        totals: { albums: 10 },
        text: { de: 'Die 80er waren laut &amp; bunt.' },
        textSource: { type: 'ai', model: 'claude-opus-5-5', generatedAt: '2026-12-03' },
      });
    await settle();

    const text = element().textContent ?? '';
    expect(text).toContain('Die 80er waren laut & bunt.');
    expect(text).toContain('KI-generiert (claude-opus-5-5, 03.12.2026)');
  });

  it('shows nothing when the backend does not know the period', async () => {
    fixture.componentRef.setInput('kind', 'releaseYear');
    fixture.componentRef.setInput('value', 1800);
    TestBed.tick();

    http
      .expectOne(r => r.url === '/year')
      .flush(null, { status: 404, statusText: 'Not Found' });
    await settle();

    expect(element().querySelector('section')).toBeNull();
  });
});
