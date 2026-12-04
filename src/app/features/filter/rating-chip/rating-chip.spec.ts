import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { RatingChip } from './rating-chip';

describe('RatingChip', () => {
  let fixture: ComponentFixture<RatingChip>;
  let router: Router;
  const el = () => fixture.nativeElement as HTMLElement;
  const options = () =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.rating-option'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RatingChip],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(RatingChip);
    router = TestBed.inject(Router);
    await router.navigateByUrl('/?genre=Jazz&ratingMin=7');
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('shows type, value and ✕', () => {
    expect(el().querySelector('.rating-type')?.textContent?.trim()).toBe('Rating min');
    expect(el().querySelector('.rating-value')?.textContent?.trim()).toBe('7');
    expect(el().querySelector('.rating-clear')).not.toBeNull();
  });

  it('changes the type from the label, without a "remove" entry', async () => {
    el().querySelector<HTMLButtonElement>('.rating-type')!.click();
    fixture.detectChanges();
    expect(options().map(o => o.textContent?.trim())).toEqual([
      'Rating min',
      'Rating max',
      'Rating equals',
    ]);
    options()[1].click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz&ratingMax=7');
    expect(fixture.componentInstance.openMenu()).toBeNull();
  });

  it('changes the value from the number', async () => {
    el().querySelector<HTMLButtonElement>('.rating-value')!.click();
    fixture.detectChanges();
    expect(options().length).toBe(11);
    options()[9].click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz&ratingMin=9');
  });

  it('removes the rating filter with ✕', async () => {
    el().querySelector<HTMLButtonElement>('.rating-clear')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz');
  });
});
