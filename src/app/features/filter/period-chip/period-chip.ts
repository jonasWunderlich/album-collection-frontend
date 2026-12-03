import { Component, computed, ElementRef, inject, signal } from '@angular/core';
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
 * Split chip for the year or decade shown: ← steps back, ✕ removes it, → steps forward.
 * A click on the value opens a picker: the decades of the collection in a row, below them
 * the ten years of the chosen decade. Without a year or decade the chip only opens the picker.
 * The other filters stay as they are.
 */
@Component({
  selector: 'app-period-chip',
  imports: [],
  templateUrl: './period-chip.html',
  styleUrl: './period-chip.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class PeriodChip {
  private readonly filters = inject(AlbumFilterService);
  private readonly meta = inject(AlbumMetaService).data;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly period = this.filters.period;
  readonly previous = this.filters.previousPeriod;
  readonly next = this.filters.nextPeriod;

  readonly open = signal(false);

  readonly label = computed(() => {
    const period = this.period();
    if (!period) return '';
    return period.key === 'decade' ? `${period.value}s` : String(period.value);
  });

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

  toggle(): void {
    this.open.update(open => !open);
  }

  step(direction: -1 | 1): void {
    this.filters.stepPeriod(direction);
  }

  clear(): void {
    this.open.set(false);
    this.filters.clearPeriod();
  }

  /** Shows the decade; the picker stays open to narrow it down to a year. */
  selectDecade(decade: number): void {
    this.filters.setPeriod({ key: 'decade', value: decade });
  }

  selectYear(year: number): void {
    this.open.set(false);
    this.filters.setPeriod({ key: 'releaseYear', value: year });
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
