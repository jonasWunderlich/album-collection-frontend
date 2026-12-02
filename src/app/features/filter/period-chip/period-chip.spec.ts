import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CURRENT_YEAR } from '../../../shared/dates';
import { PeriodChip } from './period-chip';

describe('PeriodChip', () => {
  let fixture: ComponentFixture<PeriodChip>;
  let router: Router;
  const el = () => fixture.nativeElement as HTMLElement;
  const buttons = () => el().querySelectorAll<HTMLButtonElement>('.period-step');

  async function navigate(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PeriodChip],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(PeriodChip);
    router = TestBed.inject(Router);
    await fixture.whenStable();
  });

  it('is empty without a year or decade', () => {
    expect(el().querySelector('.period-chip')).toBeNull();
  });

  it('steps through the years and keeps the other filters', async () => {
    await navigate('/?genre=Jazz&releaseYear=1994');
    expect(el().querySelector('.period-value')?.textContent).toContain('1994');
    buttons()[1].click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz&releaseYear=1995');
  });

  it('steps decades by ten and removes the period with ✕', async () => {
    await navigate('/?decade=1990');
    expect(el().querySelector('.period-value')?.textContent).toContain('1990s');
    buttons()[0].click();
    await fixture.whenStable();
    expect(router.url).toBe('/?decade=1980');
    fixture.detectChanges();
    el().querySelector<HTMLButtonElement>('.period-clear')!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/');
  });

  it('can not step past the current year', async () => {
    await navigate(`/?releaseYear=${CURRENT_YEAR}`);
    expect(buttons()[1].disabled).toBe(true);
  });
});
