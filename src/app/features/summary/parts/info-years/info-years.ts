import { Component, computed, inject, input } from '@angular/core';
import { AlbumFilterService } from '../../../filter/album-filter-service';

/** One bar of the albums-per-year chart. */
interface YearBar {
  year: number;
  count: number;
  /** Bar height relative to the biggest year, 0–1. */
  ratio: number;
}

/**
 * Albums per year of a decade as small bars, like the decade bars. A click switches the wall
 * from the decade to that year (keeping the other filters).
 */
@Component({
  selector: 'app-info-years',
  templateUrl: './info-years.html',
  styleUrl: '../info-decades/info-decades.scss',
})
export class InfoYears {
  private readonly albumFilterService = inject(AlbumFilterService);

  readonly years = input<{ year?: number | string; albums?: number }[] | undefined>();

  readonly bars = computed((): YearBar[] => {
    const entries = (this.years() ?? [])
      .map(entry => ({ year: Number(entry.year), count: Number(entry.albums) }))
      .filter(({ year, count }) => Number.isFinite(year) && Number.isFinite(count))
      .sort((a, b) => a.year - b.year);
    const max = Math.max(0, ...entries.map(entry => entry.count));
    return entries.map(entry => ({ ...entry, ratio: max ? entry.count / max : 0 }));
  });

  showYear(year: number): void {
    this.albumFilterService.follow('summary', { releaseYear: year, decade: undefined });
  }
}
