import { Component, computed, input, linkedSignal } from '@angular/core';
import { RankedItem } from '../../../../shared/info-entry';
import { FilterLink } from '../../../filter/filter-link/filter-link';
import { LinkContext } from '../../../filter/link-behavior';
import { LinkFilterKey } from '../../../filter/types';

/**
 * A labelled, comma separated list for the info boxes ("Top artists: Melvins (91), …").
 * With `filter` every name sets that filter; long lists are cut and can be expanded.
 */
@Component({
  selector: 'app-info-ranking',
  imports: [FilterLink],
  templateUrl: './info-ranking.html',
  styleUrl: './info-ranking.scss',
})
export class InfoRanking {
  readonly label = input.required<string>();
  readonly items = input.required<RankedItem[]>();
  /** Filter that a click on a name sets, e.g. "albumArtist"; plain text without it. */
  readonly filter = input<LinkFilterKey>();
  /** How a click on a name treats the other filters; info boxes add, entity lists reset. */
  readonly context = input<LinkContext>('summary');
  readonly limit = input(10);
  /** Shows the album count behind each name. */
  readonly showCounts = input(true);

  readonly showAll = linkedSignal({ source: this.items, computation: () => false });

  readonly shown = computed(() =>
    this.showAll() ? this.items() : this.items().slice(0, this.limit()),
  );

  readonly hiddenCount = computed(() => this.items().length - this.shown().length);
}
