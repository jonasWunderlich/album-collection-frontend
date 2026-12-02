import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { AlbumFilterService } from '../album-filter-service';
import { FLAG_FILTERS } from '../filter-definitions';
import { FilterSegment, FlagKey } from '../types';

/**
 * Split chip for all filters: the blue "Filter" button opens the list of yes/no filters
 * not set yet. Every set filter is a segment on the right, removable with its ✕:
 * - the first category (artist, label, genre, …) comes first in orange; it drives the
 *   info box, and when it is removed the next category takes over
 * - further categories and yes/no filters follow in yellow, in the order they were added
 * - a click on a yes/no filter flips it to "no …" (red); categories can't be negated yet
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
  private readonly filters = inject(AlbumFilterService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly open = signal(false);

  readonly segments = this.filters.segments;

  readonly availableFlags = computed(() => {
    const set = new Set(this.segments().map(s => s.key));
    return FLAG_FILTERS.filter(flag => !set.has(flag.key));
  });

  toggleMenu(): void {
    this.open.update(open => !open);
  }

  add(key: FlagKey): void {
    this.filters.addFlag(key);
    this.open.set(false);
  }

  toggle(segment: FilterSegment): void {
    this.filters.toggleSegment(segment);
  }

  remove(segment: FilterSegment): void {
    this.filters.removeSegment(segment);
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
