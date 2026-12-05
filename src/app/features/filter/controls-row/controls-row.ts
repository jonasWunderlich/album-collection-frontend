import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Album } from '../../../api';
import { AlbumFilterService } from '../album-filter-service';
import { AlbumMetaService } from '../album-meta-service';
import { FilterChip } from '../filter-chip/filter-chip';
import { SearchSuggestion, searchSuggestions } from '../search-suggestions';
import { SortChip } from '../sort-chip/sort-chip';
import { SuggestionData } from '../suggestion-data';
import { SortOptions } from '../types';

/** The row above the wall: sorting, the filter bar and search. */
@Component({
  selector: 'app-controls-row',
  imports: [SortChip, FilterChip],
  templateUrl: './controls-row.html',
  styleUrl: './controls-row.scss',
})
export class ControlsRow {
  private readonly filters = inject(AlbumFilterService);
  private readonly meta = inject(AlbumMetaService).data;
  private readonly suggestionData = inject(SuggestionData);

  /** The albums loaded so far for the current filters and search. */
  readonly albums = input<Album[]>([]);
  /** True while the next page (or a new search) is loading. */
  readonly loading = input(false);

  readonly search = computed(() => this.filters.filter().search);
  readonly hasFilters = this.filters.hasFilters;

  /** Sorting by year makes no sense inside a single year. */
  readonly hiddenSortOptions = computed(() =>
    this.filters.filter().releaseYear !== undefined ? [SortOptions.releaseYear] : [],
  );

  /** The last loaded hits; kept while a new search loads, so the list doesn't flicker. */
  private readonly hits = linkedSignal<{ albums: Album[]; loading: boolean }, Album[]>({
    source: () => ({ albums: this.albums(), loading: this.loading() }),
    computation: ({ albums, loading }, previous) =>
      loading && albums.length === 0 && previous ? previous.value : albums,
  });

  private readonly periods = computed(() => ({
    years: (this.meta.value().releaseYears ?? []).map(Number).filter(Number.isFinite),
    decades: (this.meta.value().decades ?? []).map(Number).filter(Number.isFinite),
  }));

  /** Filters to offer under the search field. */
  readonly suggestions = computed(() =>
    searchSuggestions(
      this.search(),
      {
        albums: [...this.hits(), ...this.suggestionData.albums()],
        catalog: this.suggestionData.catalog(),
        ...this.periods(),
      },
      this.filters.filter(),
    ),
  );

  readonly focused = signal(false);

  onFocus(): void {
    this.focused.set(true);
    this.suggestionData.load();
  }
  /** Closed with Escape until the text changes. */
  private readonly dismissed = linkedSignal({
    source: this.search,
    computation: () => false,
  });
  /** The suggestion picked with the arrow keys; -1 = none, Enter keeps the text search. */
  readonly activeIndex = linkedSignal({
    source: this.suggestions,
    computation: () => -1,
  });

  readonly showSuggestions = computed(
    () => this.focused() && !this.dismissed() && this.suggestions().length > 0,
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

  pick(suggestion: SearchSuggestion): void {
    this.filters.applySuggestion(suggestion);
  }

  onKeydown(event: KeyboardEvent): void {
    if (!this.showSuggestions()) {
      if (event.key === 'ArrowDown' && this.suggestions().length > 0) {
        this.dismissed.set(false);
        event.preventDefault();
      }
      return;
    }
    const count = this.suggestions().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.activeIndex.update(i => (i + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.activeIndex.update(i => (i <= 0 ? count - 1 : i - 1));
        break;
      case 'Enter': {
        const suggestion = this.suggestions()[this.activeIndex()];
        if (suggestion) {
          event.preventDefault();
          this.pick(suggestion);
        }
        break;
      }
      case 'Escape':
        this.dismissed.set(true);
        break;
    }
  }
}
