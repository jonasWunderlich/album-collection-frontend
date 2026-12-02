import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AlbumFilterService } from '../album-filter-service';
import { FilterChip } from './filter-chip';

describe('FilterChip', () => {
  let fixture: ComponentFixture<FilterChip>;
  let service: AlbumFilterService;
  let router: Router;

  const el = () => fixture.nativeElement as HTMLElement;
  const segments = () =>
    Array.from(el().querySelectorAll('.filter-segment-label')).map(s =>
      s.textContent?.trim(),
    );

  async function navigate(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FilterChip],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(FilterChip);
    service = TestBed.inject(AlbumFilterService);
    router = TestBed.inject(Router);
    await fixture.whenStable();
  });

  it('shows only the Filter button while no filter is set', () => {
    expect(el().querySelectorAll('.filter-segment').length).toBe(0);
    expect(el().querySelector('.filter-title')?.textContent?.trim()).toBe('Filter');
  });

  it('adds a picked filter as active and closes the menu', () => {
    const spy = vi.spyOn(service, 'addFlag');
    fixture.componentInstance.toggleMenu();
    fixture.detectChanges();
    const options = Array.from(
      el().querySelectorAll<HTMLButtonElement>('.filter-option'),
    );
    expect(options.map(o => o.textContent?.trim())).toEqual([
      'Tino',
      'Wire',
      'Owned',
      'Fan',
      'Favorite',
      'Wishlist',
      'Video',
      'Archival',
    ]);
    options[1].click();
    expect(spy).toHaveBeenCalledWith('wire');
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('shows set filters in URL order, falsy ones with "no"', async () => {
    await navigate('/?reissue=false&tino=true&owned=true');
    expect(segments()).toEqual(['no Archival', 'Tino', 'Owned']);
    expect(el().querySelector('.filter-segment')?.classList).toContain('falsy');
  });

  it('only offers filters that are not set yet', async () => {
    await navigate('/?tino=true&wire=false');
    expect(fixture.componentInstance.availableFlags().map(f => f.key)).not.toContain(
      'tino',
    );
    expect(fixture.componentInstance.availableFlags().map(f => f.key)).not.toContain(
      'wire',
    );
  });

  it('toggles between active and falsy, and removes with ✕', async () => {
    await navigate('/?tino=true');
    el().querySelector<HTMLButtonElement>('.filter-segment-label')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/?tino=false');
    expect(segments()).toEqual(['no Tino']);

    el().querySelector<HTMLButtonElement>('.filter-segment-label')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/?tino=true');

    el().querySelector<HTMLButtonElement>('.filter-segment-remove')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/');
    expect(segments()).toEqual([]);
  });

  it('puts the first category first and marks it primary, the rest in URL order', async () => {
    await navigate('/?tino=true&city=New%20York&genre=Jazz');
    expect(segments()).toEqual(['New York', 'Tino', 'Jazz']);
    const first = el().querySelector('.filter-segment')!;
    expect(first.classList).toContain('primary');
    expect(el().querySelectorAll('.filter-segment.primary').length).toBe(1);
  });

  it('promotes the next category when the primary one is removed', async () => {
    await navigate('/?city=New%20York&genre=Jazz');
    el().querySelector<HTMLButtonElement>('.filter-segment-remove')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/?genre=Jazz');
    expect(service.primaryCategory()).toEqual({ key: 'genre', value: 'Jazz' });
    expect(el().querySelector('.filter-segment')!.classList).toContain('primary');
  });

  it('does not negate a category on click (not supported yet)', async () => {
    await navigate('/?genre=Jazz');
    el().querySelector<HTMLButtonElement>('.filter-segment-label')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz');
  });
});
