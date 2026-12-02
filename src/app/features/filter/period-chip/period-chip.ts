import { Component, computed, inject } from '@angular/core';
import { AlbumFilterService } from '../album-filter-service';

/**
 * Split chip for the year or decade shown: ← steps back, ✕ removes it, → steps forward.
 * Only shown while a year or decade is set; the other filters stay as they are.
 */
@Component({
  selector: 'app-period-chip',
  imports: [],
  templateUrl: './period-chip.html',
  styleUrl: './period-chip.scss',
})
export class PeriodChip {
  private readonly filters = inject(AlbumFilterService);

  readonly period = this.filters.period;
  readonly previous = this.filters.previousPeriod;
  readonly next = this.filters.nextPeriod;

  readonly label = computed(() => {
    const period = this.period();
    if (!period) return '';
    return period.key === 'decade' ? `${period.value}s` : String(period.value);
  });

  step(direction: -1 | 1): void {
    this.filters.stepPeriod(direction);
  }

  clear(): void {
    this.filters.clearPeriod();
  }
}
