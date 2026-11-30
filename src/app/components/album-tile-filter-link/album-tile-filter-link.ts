import { Component, inject, input } from '@angular/core';
import { AlbumFilterService } from '../../services/album-filter-service';
import { CURRENT_YEAR } from '../../shared/dates';
import { AlbumFilter, SortOptions } from '../types';

@Component({
  selector: 'app-album-tile-filter-link',
  imports: [],
  templateUrl: './album-tile-filter-link.html',
  styleUrl: './album-tile-filter-link.scss',
})
export class AlbumTileFilterLink {
  private readonly albumFilterService = inject(AlbumFilterService);

  readonly filter = input.required<string>();
  readonly title = input<string>();
  readonly noUnderline = input(false);
  readonly value = input<string | number>();

  setFilter(): void {
    const value = this.value();
    if (value) {
      this.albumFilterService.replaceFilters({
        [this.filter()]: value,
        ...this.getDefaultSorting(this.filter(), value),
      });
    }
  }

  getDefaultSorting(filter: string, value?: string | number): Partial<AlbumFilter> {
    switch (filter) {
      case SortOptions.releaseYear:
        if (value && Number(value) === CURRENT_YEAR) {
          return {
            sortBy: SortOptions.addedDate,
            sortDir: 'desc',
          };
        }
        return {
          sortBy: SortOptions.rating,
          sortDir: 'desc',
        };
      case 'albumArtist':
        return {
          sortBy: SortOptions.releaseYear,
          sortDir: 'asc',
        };
      default:
        return {
          sortBy: SortOptions.releaseYear,
          sortDir: 'desc',
        };
    }
  }
}
