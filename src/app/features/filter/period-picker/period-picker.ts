import { Component, computed, inject, output } from '@angular/core';
import { CURRENT_DECADE, CURRENT_YEAR } from '../../../shared/dates';
import { AlbumFilterService } from '../album-filter-service';
import { AlbumMetaService } from '../album-meta-service';

/** One year in the picker grid. */
export interface PickerYear {
  year: number;
  /** False when the collection has no album from that year (or it lies in the future). */
  available: boolean;
}

/**
 * Year/decade picker: the decades of the collection in a row, below them the ten years of the
 * chosen decade. A decade is set right away and the picker stays open to narrow it down; a
 * year is set and `yearPicked` fires, so the popup around it can close. Other filters stay.
 * Shown by the period chip and by the "Filter" menu.
 */
@Component({
  selector: 'app-period-picker',
  templateUrl: './period-picker.html',
  styleUrl: './period-picker.scss',
})
export class PeriodPicker {
  private readonly filters = inject(AlbumFilterService);
  private readonly meta = inject(AlbumMetaService).data;

  readonly yearPicked = output<number>();

  private readonly period = this.filters.period;

  /** The decade the picker shows the years of: the one of the current year or decade. */
  readonly activeDecade = computed(() => {
    const period = this.period();
    return period ? Math.floor(period.value / 10) * 10 : undefined;
  });

  readonly activeYear = computed(() => {
    const period = this.period();
    return period?.key === 'releaseYear' ? period.value : undefined;
  });

  /** Decades with albums (plus the one shown), oldest first. */
  readonly decades = computed(() => {
    const decades = new Set(
      (this.meta.value().decades ?? []).map(Number).filter(Number.isFinite),
    );
    const active = this.activeDecade();
    if (active !== undefined) decades.add(active);
    if (decades.size === 0) decades.add(CURRENT_DECADE);
    return [...decades].sort((a, b) => a - b);
  });

  /** The ten years of the active decade; years without albums can not be picked. */
  readonly years = computed((): PickerYear[] => {
    const decade = this.activeDecade();
    if (decade === undefined) return [];
    const known = new Set(
      (this.meta.value().releaseYears ?? []).map(Number).filter(Number.isFinite),
    );
    return Array.from({ length: 10 }, (_, i) => {
      const year = decade + i;
      return {
        year,
        available: year <= CURRENT_YEAR && (known.size === 0 || known.has(year)),
      };
    });
  });

  /** Shows the decade; the picker stays open to narrow it down to a year. */
  selectDecade(decade: number): void {
    this.filters.setPeriod({ key: 'decade', value: decade });
  }

  selectYear(year: number): void {
    this.filters.setPeriod({ key: 'releaseYear', value: year });
    this.yearPicked.emit(year);
  }
}
