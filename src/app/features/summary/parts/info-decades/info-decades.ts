import { Component, computed, inject, input } from '@angular/core';
import { decadeBarsOf } from '../../../../shared/info-entry';
import { AlbumFilterService } from '../../../filter/album-filter-service';

/**
 * Albums per decade as small bars ({ "1990s": 26 }). A click narrows the wall to that decade
 * (keeping the other filters), a click on the active decade lifts that again.
 */
@Component({
  selector: 'app-info-decades',
  templateUrl: './info-decades.html',
  styleUrl: './info-decades.scss',
})
export class InfoDecades {
  private readonly albumFilterService = inject(AlbumFilterService);

  readonly decades = input<Record<string, number> | undefined>();

  readonly bars = computed(() => decadeBarsOf(this.decades()));

  readonly activeDecade = computed(
    () => this.albumFilterService.parsedQueryParams().decade,
  );

  toggleDecade(decade: number): void {
    this.albumFilterService.updateFilters({
      decade: this.activeDecade() === decade ? undefined : decade,
    });
  }
}
