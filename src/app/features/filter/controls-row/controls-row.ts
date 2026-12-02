import { Component, computed, inject } from '@angular/core';
import { AlbumFilterService } from '../album-filter-service';
import { FilterChip } from '../filter-chip/filter-chip';
import { PeriodChip } from '../period-chip/period-chip';
import { RatingChip } from '../rating-chip/rating-chip';
import { SortChip } from '../sort-chip/sort-chip';
import { SortOptions } from '../types';

/** The row above the wall: sorting, rating, year/decade, filters and search. */
@Component({
  selector: 'app-controls-row',
  imports: [SortChip, RatingChip, PeriodChip, FilterChip],
  templateUrl: './controls-row.html',
  styleUrl: './controls-row.scss',
})
export class ControlsRow {
  private readonly filters = inject(AlbumFilterService);

  readonly search = computed(() => this.filters.filter().search);
  readonly hasFilters = this.filters.hasFilters;

  /** Sorting by year makes no sense inside a single year. */
  readonly hiddenSortOptions = computed(() =>
    this.filters.filter().releaseYear !== undefined ? [SortOptions.releaseYear] : [],
  );

  updateSearch(event: Event): void {
    this.filters.setSearch((event.target as HTMLInputElement).value);
  }

  clearSearch(): void {
    this.filters.setSearch('');
  }

  searchEverywhere(): void {
    this.filters.searchEverywhere();
  }
}
