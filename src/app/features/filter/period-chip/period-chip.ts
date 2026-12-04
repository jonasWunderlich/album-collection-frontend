import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { AlbumFilterService } from '../album-filter-service';
import { ChipGrip } from '../chip-grip/chip-grip';
import { PeriodPicker } from '../period-picker/period-picker';

/**
 * The year or decade in the filter bar: ← steps back, a click on the value opens the
 * year/decade picker, → steps forward, ✕ removes it. With `draggable` the value shows a grip
 * to move it within the filter bar. The other filters stay as they are.
 */
@Component({
  selector: 'app-period-chip',
  imports: [PeriodPicker, ChipGrip],
  templateUrl: './period-chip.html',
  styleUrl: './period-chip.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class PeriodChip {
  private readonly filters = inject(AlbumFilterService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Shows the drag handle (only when there is more than one content filter). */
  readonly draggable = input(false);

  readonly period = this.filters.period;
  readonly previous = this.filters.previousPeriod;
  readonly next = this.filters.nextPeriod;

  readonly open = signal(false);

  readonly label = computed(() => {
    const period = this.period();
    if (!period) return '';
    return period.key === 'decade' ? `${period.value}s` : String(period.value);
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

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
