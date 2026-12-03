import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BASE_PATH } from '../../../api';
import { CURRENT_YEAR } from '../../../shared/dates';
import { PeriodChip } from './period-chip';

describe('PeriodChip', () => {
  let fixture: ComponentFixture<PeriodChip>;
  let router: Router;
  const el = () => fixture.nativeElement as HTMLElement;
  const buttons = () => el().querySelectorAll<HTMLButtonElement>('.period-step');
  const pills = (group: string) => [
    ...el().querySelectorAll<HTMLButtonElement>(`.${group} .picker-pill`),
  ];

  async function navigate(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openPicker(): Promise<void> {
    el().querySelector<HTMLButtonElement>('.period-open')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PeriodChip],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PeriodChip);
    router = TestBed.inject(Router);
    TestBed.tick();
    TestBed.inject(HttpTestingController)
      .expectOne('/yearsAndDecades')
      .flush({ releaseYears: ['1971', '1994', '1997'], decades: ['1970', '1990'] });
    await fixture.whenStable();
  });

  it('only opens the picker without a year or decade', () => {
    expect(el().querySelector('.period-open')?.textContent).toContain('Jahr');
    expect(buttons().length).toBe(0);
    expect(el().querySelector('.period-clear')).toBeNull();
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

  it('lists the decades of the collection and the years of the shown decade', async () => {
    await navigate('/?genre=Jazz&releaseYear=1994');
    await openPicker();
    expect(pills('picker-decades').map(b => b.textContent?.trim())).toEqual([
      '1970s',
      '1990s',
    ]);
    const years = pills('picker-years');
    expect(years.map(b => b.textContent?.trim())[0]).toBe('1990');
    expect(years.length).toBe(10);
    expect(years.filter(b => !b.disabled).map(b => b.textContent?.trim())).toEqual([
      '1994',
      '1997',
    ]);
    expect(years.find(b => b.classList.contains('selected'))?.textContent).toContain(
      '1994',
    );
  });

  it('picks a decade, then a year from it, and keeps the other filters', async () => {
    await navigate('/?genre=Jazz&releaseYear=1994');
    await openPicker();
    pills('picker-decades')[0].click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz&decade=1970');
    fixture.detectChanges();
    pills('picker-years')
      .find(b => b.textContent?.trim() === '1971')!
      .click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz&releaseYear=1971');
    fixture.detectChanges();
    expect(el().querySelector('.period-picker')).toBeNull();
  });

  it('opens without a year or decade and starts with the decades', async () => {
    await navigate('/?genre=Jazz');
    await openPicker();
    expect(pills('picker-years').length).toBe(0);
    pills('picker-decades')[1].click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz&decade=1990');
  });
});
