import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query';
import { BASE_PATH } from '../../../api';
import { provideQueryCache } from '../../../shared/query';
import { WorldSummary } from './world-summary';

describe('WorldSummary', () => {
  let fixture: ComponentFixture<WorldSummary>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorldSummary],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(WorldSummary);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  /** Lets the resources resolve; the country outlines are a lazily imported JSON file. */
  async function settle(until: () => boolean = () => true) {
    for (let i = 0; i < 100 && (i < 5 || !until()); i++) {
      await new Promise(resolve => setTimeout(resolve, 20));
      TestBed.tick();
    }
  }

  it('shows the totals, cities with coordinates and countries with an outline', async () => {
    TestBed.tick();
    http.expectOne('/world').flush({
      totals: { albums: 53406, artists: 22469, firstYear: '1920', lastYear: '2026' },
      countries: [
        { code: 'Germany', name: { en: 'Germany' }, albums: 7473 },
        { code: 'germany', name: { en: 'germany' }, albums: 2 },
        { code: 'UK', iso: 'GB', name: { en: 'United Kingdom' }, albums: 6826 },
        { code: 'Owl Kingdom', name: { en: 'Owl Kingdom' }, albums: 21 },
      ],
      genres: [{ name: 'Rock', albums: 26157 }],
      styles: [{ name: 'Experimental', albums: 10785 }],
      artists: [
        { name: 'Various', albums: 2614 },
        { name: 'Merzbow', albums: 202 },
      ],
      labels: [{ name: 'Columbia', albums: 551 }],
      cities: [
        { key: 'London, UK', name: 'London', lat: 51.51, lon: -0.13, albums: 3009 },
        { key: 'Paris, Canada', name: 'Paris', lat: null, lon: null, albums: 3 },
      ],
    });
    await settle(() => fixture.componentInstance.countries().length > 0);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('53.406 albums');
    expect(text).toContain('1920–2026');
    expect(text).toContain('Rock');
    expect(text).toContain('Experimental');
    expect(text).toContain('Merzbow');
    expect(text).not.toContain('Various');
    expect(text).toContain('Columbia');
    expect(fixture.componentInstance.topCountries().map(c => c.value)).toEqual([
      'Germany',
      'UK',
      'Owl Kingdom',
    ]);

    const component = fixture.componentInstance;
    expect(component.cities().map(city => city.value)).toEqual(['London']);
    expect(
      component.countries().map(({ value, label, count }) => ({ value, label, count })),
    ).toEqual([
      { value: 'Germany', label: 'Germany', count: 7475 },
      { value: 'UK', label: 'United Kingdom', count: 6826 },
    ]);
  });

  it('switches between globe and flat map and remembers it in a cookie', () => {
    document.cookie = 'world_projection=mercator; path=/';
    const flat = TestBed.createComponent(WorldSummary).componentInstance;
    expect(flat.projection()).toBe('mercator');

    flat.setProjection('globe');
    expect(flat.projection()).toBe('globe');
    expect(document.cookie).toContain('world_projection=globe');
    expect(TestBed.createComponent(WorldSummary).componentInstance.projection()).toBe(
      'globe',
    );
  });

  it('shows the load error when the backend fails and loads again on retry', async () => {
    const client = TestBed.inject(QueryClient);
    client.setDefaultOptions({
      queries: { ...client.getDefaultOptions().queries, retry: false },
    });
    TestBed.tick();
    http.expectOne('/world').flush('down', { status: 503, statusText: 'Unavailable' });
    await settle();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Konnte nicht geladen werden');

    host.querySelector<HTMLButtonElement>('app-load-error button')!.click();
    TestBed.tick();
    expect(host.querySelector('app-loading-bar')).not.toBeNull();
    http.expectOne('/world').flush({ totals: { albums: 12 } });
    await settle();

    expect(host.textContent).toContain('12 albums');
    expect(host.querySelector('app-load-error')).toBeNull();
  });
});
