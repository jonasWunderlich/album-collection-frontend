import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BASE_PATH } from '../../../api';
import { AlbumFilterService } from '../album-filter-service';
import { FilterChip } from './filter-chip';

describe('FilterChip', () => {
  let fixture: ComponentFixture<FilterChip>;
  let service: AlbumFilterService;
  let router: Router;

  const el = () => fixture.nativeElement as HTMLElement;
  const items = () =>
    Array.from(el().querySelectorAll<HTMLElement>('.bar-item')).map(item =>
      (
        item.querySelector('.period-value, .filter-segment-label, .rating-chip')
          ?.textContent ?? ''
      )
        .replace(/\s+/g, ' ')
        .trim(),
    );
  const options = () =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.filter-option')).map(o =>
      o.textContent?.trim(),
    );

  async function navigate(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openMenu(): Promise<void> {
    el().querySelector<HTMLButtonElement>('.filter-title')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FilterChip],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FilterChip);
    service = TestBed.inject(AlbumFilterService);
    router = TestBed.inject(Router);
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController)
      .match('/yearsAndDecades')
      .forEach(r => r.flush({ releaseYears: ['1994'], decades: ['1990'] }));
  });

  it('shows only the Filter label while no filter is set', () => {
    expect(el().querySelectorAll('.bar-item').length).toBe(0);
    expect(el().querySelector('.filter-title')?.textContent?.trim()).toBe('Filter');
  });

  it('offers year/decade, the rating types and the flags not set yet', async () => {
    await navigate('/?tino=true');
    await openMenu();
    expect(options()).toEqual([
      'Jahr / Dekade …',
      'Rating min',
      'Rating max',
      'Rating equals',
      'Wire',
      'Owned',
      'Fan',
      'Favorite',
      'Wishlist',
      'Video',
      'Archival',
    ]);
  });

  it('does not offer year/decade while one is set', async () => {
    await navigate('/?releaseYear=1994');
    await openMenu();
    expect(options()).not.toContain('Jahr / Dekade …');
  });

  it('adds a flag and closes the menu', async () => {
    const spy = vi.spyOn(service, 'addFlag');
    await openMenu();
    el().querySelectorAll<HTMLButtonElement>('.flag-option')[1].click();
    expect(spy).toHaveBeenCalledWith('wire');
    expect(fixture.componentInstance.menu()).toBeNull();
  });

  it('sets a rating from the menu with the default value 7', async () => {
    await openMenu();
    el().querySelector<HTMLButtonElement>('.rating-option')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/?ratingMin=7');
    expect(items()).toEqual(['Rating min 7']);
  });

  it('opens the year/decade picker from the menu', async () => {
    await openMenu();
    el().querySelector<HTMLButtonElement>('.filter-option')!.click();
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/yearsAndDecades')
      .flush({ releaseYears: ['1994'], decades: ['1990'] });
    await fixture.whenStable();
    fixture.detectChanges();
    el().querySelector<HTMLButtonElement>('.picker-decades .picker-pill')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/?decade=1990');
  });

  it('shows content filters first in URL order, then rating, then flags', async () => {
    await navigate(
      '/?tino=false&city=New%20York&ratingMin=7&releaseYear=1994&genre=Jazz',
    );
    expect(items()).toEqual(['New York', '1994', 'Jazz', 'Rating min 7', 'no Tino']);
    expect(el().querySelectorAll('.bar-item.primary').length).toBe(1);
    expect(el().querySelector('.bar-item.primary')?.textContent).toContain('New York');
  });

  it('shows grips only on content filters, and only when there are two or more', async () => {
    await navigate('/?genre=Jazz&tino=true&ratingMin=7');
    expect(el().querySelectorAll('[data-grip]').length).toBe(0);
    await navigate('/?genre=Jazz&releaseYear=1994&tino=true&ratingMin=7');
    expect(el().querySelectorAll('[data-grip]').length).toBe(2);
    expect(el().querySelector('[data-filter="tino"] [data-grip]')).toBeNull();
    expect(el().querySelector('[data-filter="rating"] [data-grip]')).toBeNull();
  });

  it('moves a content filter with the arrow keys, and the first one leads', async () => {
    await navigate('/?genre=Jazz&tino=true&releaseYear=1994');
    const grip = el().querySelector<HTMLElement>(
      '[data-filter="releaseYear"] [data-grip]',
    )!;
    grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/?releaseYear=1994&genre=Jazz&tino=true');
    expect(service.primaryPeriod()).toEqual({ key: 'releaseYear', value: 1994 });
    expect(items()).toEqual(['1994', 'Jazz', 'Tino']);
  });

  it('toggles a flag between active and "no", and removes it with ✕', async () => {
    await navigate('/?tino=true');
    el().querySelector<HTMLButtonElement>('.filter-segment-label')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/?tino=false');
    expect(items()).toEqual(['no Tino']);
    expect(el().querySelector('.filter-segment-label')?.classList).toContain('no');

    el().querySelector<HTMLButtonElement>('.filter-segment-remove')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/');
  });

  it('promotes the next content filter when the first one is removed', async () => {
    await navigate('/?city=New%20York&releaseYear=1994&genre=Jazz');
    el().querySelector<HTMLButtonElement>('.filter-segment-remove')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/?releaseYear=1994&genre=Jazz');
    expect(service.primaryPeriod()).toEqual({ key: 'releaseYear', value: 1994 });
    expect(service.primaryCategory()).toBeUndefined();
  });
});
