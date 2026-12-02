import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WorldSummary } from './world-summary';

describe('WorldSummary', () => {
  let fixture: ComponentFixture<WorldSummary>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorldSummary],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(WorldSummary);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  async function settle() {
    for (let i = 0; i < 5; i++) {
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
      cities: [
        { key: 'London, UK', name: 'London', lat: 51.51, lon: -0.13, albums: 3009 },
        { key: 'Paris, Canada', name: 'Paris', lat: null, lon: null, albums: 3 },
      ],
    });
    await settle();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('53.406 albums');
    expect(text).toContain('1920–2026');

    const component = fixture.componentInstance;
    expect(component.cities().map(city => city.value)).toEqual(['London']);
    expect(
      component.countries().map(({ value, label, count }) => ({ value, label, count })),
    ).toEqual([
      { value: 'Germany', label: 'Germany', count: 7475 },
      { value: 'UK', label: 'United Kingdom', count: 6826 },
    ]);
  });
});
