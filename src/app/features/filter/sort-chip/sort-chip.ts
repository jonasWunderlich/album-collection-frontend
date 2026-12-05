import { Component, computed, inject, input, signal } from '@angular/core';
import { popover } from '../../../shared/popover';
import { AlbumFilterService } from '../album-filter-service';
import { SortOptions } from '../types';

export interface SortOptionItem {
  value: SortOptions;
  label: string;
}

export const SORT_OPTION_ITEMS: SortOptionItem[] = [
  { value: SortOptions.rating, label: 'Rating' },
  { value: SortOptions.addedDate, label: 'Added' },
  { value: SortOptions.lastPlayedDate, label: 'Played' },
  { value: SortOptions.releaseYear, label: 'Jahr' },
  { value: SortOptions.releaseDate, label: 'Veröffentlichung' },
  { value: SortOptions.popularity, label: 'Popularität' },
  // { value: SortOptions.artist, label: 'Artist' },
  // { value: SortOptions.title, label: 'Titel' },
  // { value: SortOptions.genre, label: 'Genre' },
  // { value: SortOptions.style, label: 'Style' },
  // { value: SortOptions.publisher, label: 'Label' },
  // { value: SortOptions.country, label: 'Land' },
  // { value: SortOptions.city, label: 'Stadt' },
];

/**
 * Split chip for sorting: the title opens a list of all sort options,
 * the arrow on the right only flips the sort direction.
 */
@Component({
  selector: 'app-sort-chip',
  imports: [],
  templateUrl: './sort-chip.html',
  styleUrl: './sort-chip.scss',
})
export class SortChip {
  private readonly albumFilterService = inject(AlbumFilterService);

  /** Sort options that make no sense in the current view (e.g. year inside a single year). */
  readonly hiddenOptions = input<SortOptions[]>([]);

  readonly open = signal(false);

  constructor() {
    popover({ isOpen: this.open, close: () => this.open.set(false) });
  }

  readonly sortBy = computed(() => this.albumFilterService.filter().sortBy);
  readonly sortDir = computed(() => this.albumFilterService.filter().sortDir);

  readonly options = computed(() => {
    const hidden = this.hiddenOptions();
    return SORT_OPTION_ITEMS.filter(
      o => !hidden.includes(o.value) || o.value === this.sortBy(),
    );
  });

  readonly label = computed(
    () =>
      SORT_OPTION_ITEMS.find(o => o.value === this.sortBy())?.label ??
      this.sortBy() ??
      '',
  );

  readonly directionLabel = computed(() =>
    this.sortDir() === 'asc' ? 'aufsteigend' : 'absteigend',
  );

  toggleMenu(): void {
    this.open.update(open => !open);
  }

  select(option: SortOptions): void {
    this.albumFilterService.setSortBy(option);
    this.open.set(false);
  }

  toggleDirection(): void {
    this.albumFilterService.toggleSortDir();
  }
}
