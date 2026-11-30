import { Component, computed, EventEmitter, inject, Input, Output } from '@angular/core';
import { AlbumFilterService } from '../../services/album-filter-service';
import { FilterChip } from '../filter-chip/filter-chip';
import { RatingChip } from '../rating-chip/rating-chip';
import { SortChip } from '../sort-chip/sort-chip';
import { SortOptions } from '../types';

@Component({
  selector: 'app-controls-row',
  imports: [SortChip, RatingChip, FilterChip],
  templateUrl: './controls-row.html',
  styleUrl: './controls-row.scss',
})
export class ControlsRow {
  private readonly albumFilterService = inject(AlbumFilterService);
  readonly SortOptions = SortOptions;

  @Input() showInfos = true;
  @Input() showList = false;
  @Output() showInfosChange = new EventEmitter<boolean>();
  @Output() showListChange = new EventEmitter<boolean>();

  readonly filters = computed(() => this.albumFilterService.parsedQueryParams());
  readonly hasFilters = computed(() => {
    const p = this.albumFilterService.parsedQueryParams();
    return (
      p.releaseYear !== undefined ||
      p.decade !== undefined ||
      p.albumArtist !== undefined ||
      p.publisher !== undefined ||
      p.genre !== undefined ||
      p.style !== undefined ||
      p.city !== undefined ||
      p.country !== undefined ||
      p.rating !== undefined ||
      p.ratingMax !== undefined ||
      p.ratingMin !== undefined ||
      this.albumFilterService.booleanFilters().length > 0
    );
  });

  updateSearch(event: Event): void {
    const search = (event.target as HTMLInputElement).value;
    this.albumFilterService.updateFilters({ search: search || undefined });
  }

  clearSearch(): void {
    this.albumFilterService.updateFilters({ search: undefined });
  }

  expandSearch(): void {
    this.albumFilterService.replaceFilters({
      search: this.albumFilterService.parsedQueryParams().search,
    });
  }
}
