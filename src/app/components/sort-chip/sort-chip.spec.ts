import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AlbumFilterService } from '../../services/album-filter-service';
import { SortOptions } from '../types';
import { SortChip } from './sort-chip';

describe('SortChip', () => {
  let fixture: ComponentFixture<SortChip>;
  let service: AlbumFilterService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SortChip],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(SortChip);
    service = TestBed.inject(AlbumFilterService);
    await fixture.whenStable();
  });

  it('opens the option list when the title is clicked', () => {
    const title = fixture.nativeElement.querySelector('.sort-title') as HTMLButtonElement;
    title.click();
    fixture.detectChanges();
    const options = fixture.nativeElement.querySelectorAll('.sort-option');
    expect(options.length).toBeGreaterThan(3);
  });

  it('selects an option from the list', () => {
    const spy = vi.spyOn(service, 'setSortBy');
    fixture.componentInstance.toggleMenu();
    fixture.detectChanges();
    const added = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.sort-option',
      ) as NodeListOf<HTMLButtonElement>,
    ).find(b => b.textContent?.trim() === 'Added')!;
    added.click();
    expect(spy).toHaveBeenCalledWith(SortOptions.addedDate);
    expect(fixture.componentInstance.open()).toBe(false);
  });
});
