import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import {
  AlbumFilterService,
  BooleanFilterKey,
} from '../../services/album-filter-service';

export interface BooleanFilterItem {
  key: BooleanFilterKey;
  label: string;
}

/** All boolean filters, in the order the selection menu lists them. */
export const BOOLEAN_FILTER_ITEMS: BooleanFilterItem[] = [
  { key: 'tino', label: 'Tino' },
  { key: 'wire', label: 'Wire' },
  { key: 'owned', label: 'Owned' },
  { key: 'fan', label: 'Fan' },
  { key: 'favorite', label: 'Favorite' },
  { key: 'wishlist', label: 'Wishlist' },
  { key: 'hasVideo', label: 'Video' },
  { key: 'reissue', label: 'Archival' },
];

export interface ActiveBooleanFilter extends BooleanFilterItem {
  value: boolean;
}

/**
 * Split chip for the boolean filters: the blue "Filter" button opens a list of
 * all filters not set yet. Each set filter becomes a segment on the right that
 * toggles between active (yellow) and falsy ("no …", red) on click, and can be
 * removed with its ✕.
 */
@Component({
  selector: 'app-filter-chip',
  imports: [],
  templateUrl: './filter-chip.html',
  styleUrl: './filter-chip.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class FilterChip {
  private readonly albumFilterService = inject(AlbumFilterService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly open = signal(false);

  /** Set filters in the order they were added (order of the URL params). */
  readonly activeFilters = computed<ActiveBooleanFilter[]>(() =>
    this.albumFilterService.booleanFilters().map(({ key, value }) => ({
      ...BOOLEAN_FILTER_ITEMS.find(item => item.key === key)!,
      value,
    })),
  );

  readonly availableFilters = computed(() => {
    const set = new Set(this.activeFilters().map(f => f.key));
    return BOOLEAN_FILTER_ITEMS.filter(item => !set.has(item.key));
  });

  segmentLabel(filter: ActiveBooleanFilter): string {
    return filter.value ? filter.label : `no ${filter.label}`;
  }

  toggleMenu(): void {
    this.open.update(open => !open);
  }

  add(key: BooleanFilterKey): void {
    this.albumFilterService.setBooleanFilter(key, true);
    this.open.set(false);
  }

  toggle(filter: ActiveBooleanFilter): void {
    this.albumFilterService.setBooleanFilter(filter.key, !filter.value);
  }

  remove(key: BooleanFilterKey): void {
    this.albumFilterService.removeFilter(key);
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  protected onEscape(): void {
    this.open.set(false);
  }
}
