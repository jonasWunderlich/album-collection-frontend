import { Component, computed, inject, signal } from '@angular/core';
import { popover } from '../../../shared/popover';
import { AlbumFilterService } from '../album-filter-service';
import { RatingFilterType } from '../types';

export interface RatingTypeItem {
  value: RatingFilterType;
  label: string;
}

export const RATING_TYPE_ITEMS: RatingTypeItem[] = [
  { value: 'min', label: 'Rating min' },
  { value: 'max', label: 'Rating max' },
  { value: 'equals', label: 'Rating equals' },
];

export function ratingTypeLabel(type: RatingFilterType | null): string {
  return RATING_TYPE_ITEMS.find(t => t.value === type)?.label ?? 'Rating';
}

/** Value used when a rating filter is switched on and no value is set yet. */
export const DEFAULT_RATING_VALUE = 7;

/** 0 stands for "no rating". */
export const RATING_VALUES = Array.from({ length: 11 }, (_, i) => i);

/**
 * The rating filter in the filter bar, shown once a rating is set (from the "Filter" menu):
 * the label picks the type (min / max / equals), the number opens the values 0–10, ✕ removes it.
 */
@Component({
  selector: 'app-rating-chip',
  imports: [],
  templateUrl: './rating-chip.html',
  styleUrl: './rating-chip.scss',
})
export class RatingChip {
  private readonly albumFilterService = inject(AlbumFilterService);

  readonly types = RATING_TYPE_ITEMS;
  readonly values = RATING_VALUES;

  readonly openMenu = signal<'type' | 'value' | null>(null);

  constructor() {
    popover({
      isOpen: () => this.openMenu() !== null,
      close: () => this.openMenu.set(null),
    });
  }

  private readonly filter = computed(() => {
    const p = this.albumFilterService.filter();
    if (p.ratingMin !== undefined) return { type: 'min' as const, value: p.ratingMin };
    if (p.ratingMax !== undefined) return { type: 'max' as const, value: p.ratingMax };
    if (p.rating !== undefined) return { type: 'equals' as const, value: p.rating };
    return null;
  });

  readonly active = computed(() => this.filter() !== null);
  readonly type = computed(() => this.filter()?.type ?? null);
  readonly value = computed(() => this.filter()?.value ?? null);

  readonly label = computed(() => ratingTypeLabel(this.type()));

  valueTitle(value: number): string {
    return value === 0 ? 'ohne Rating' : `Rating ${value}`;
  }

  toggleMenu(menu: 'type' | 'value'): void {
    this.openMenu.update(open => (open === menu ? null : menu));
  }

  selectType(type: RatingFilterType): void {
    this.albumFilterService.setRatingFilter(type, this.value() ?? DEFAULT_RATING_VALUE);
    this.openMenu.set(null);
  }

  selectValue(value: number): void {
    this.albumFilterService.setRatingFilter(this.type() ?? 'min', value);
    this.openMenu.set(null);
  }

  /** ✕: removes the rating filter. */
  clear(): void {
    this.openMenu.set(null);
    this.albumFilterService.clearRatingFilter();
  }
}
