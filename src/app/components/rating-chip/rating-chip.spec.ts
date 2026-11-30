import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AlbumFilterService } from '../../services/album-filter-service';
import { RatingChip } from './rating-chip';

describe('RatingChip', () => {
  let fixture: ComponentFixture<RatingChip>;
  let service: AlbumFilterService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RatingChip],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(RatingChip);
    service = TestBed.inject(AlbumFilterService);
    await fixture.whenStable();
  });

  it('shows only the type side while no rating filter is set', () => {
    expect(fixture.nativeElement.querySelector('.rating-value')).toBeNull();
    expect(fixture.nativeElement.querySelector('.rating-type').textContent.trim()).toBe(
      'Rating',
    );
  });

  it('starts "Rating min" with the default value 7', () => {
    const spy = vi.spyOn(service, 'setRatingFilter');
    fixture.componentInstance.toggleMenu('type');
    fixture.detectChanges();
    const min = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.rating-option',
      ) as NodeListOf<HTMLButtonElement>,
    ).find(b => b.textContent?.trim() === 'Rating min')!;
    min.click();
    expect(spy).toHaveBeenCalledWith('min', 7);
    expect(fixture.componentInstance.openMenu()).toBeNull();
  });
});
