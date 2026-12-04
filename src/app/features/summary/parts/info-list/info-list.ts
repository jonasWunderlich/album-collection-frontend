import { Component, input } from '@angular/core';
import { RankedItem } from '../../../../shared/info-entry';
import { INFO_LIST_LIMIT, showMore } from '../../../../shared/show-more';
import { MoreToggle } from '../../../../ui/more-toggle/more-toggle';
import { FilterLink } from '../../../filter/filter-link/filter-link';
import { LinkContext } from '../../../filter/link-behavior';
import { LinkFilterKey } from '../../../filter/types';

/**
 * The one list for all info boxes: a label, then the names as comma separated links
 * ("Genres: Rock (12), Jazz (8), …", "Top artists: …", "Scene labels: …").
 * With `filter` every name sets that filter; long lists are cut and can be expanded.
 */
@Component({
  selector: 'app-info-list',
  imports: [FilterLink, MoreToggle],
  templateUrl: './info-list.html',
  styleUrl: './info-list.scss',
})
export class InfoList {
  readonly label = input.required<string>();
  readonly items = input.required<RankedItem[]>();
  /** Filter that a click on a name sets, e.g. "albumArtist"; plain text without it. */
  readonly filter = input<LinkFilterKey>();
  /** How a click on a name treats the other filters; info boxes add, entity lists reset. */
  readonly context = input<LinkContext>('summary');
  /** Shows the album count behind each name (when the data has one). */
  readonly showCounts = input(true);

  readonly list = showMore(this.items, () => INFO_LIST_LIMIT);
}
