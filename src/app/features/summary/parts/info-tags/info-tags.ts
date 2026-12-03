import { Component, input } from '@angular/core';
import { Tag } from '../../../../shared/info-entry';
import { showMore } from '../../../../shared/show-more';
import { MoreToggle } from '../../../../ui/more-toggle/more-toggle';
import { FilterLink } from '../../../filter/filter-link/filter-link';

/** Genre (filled) and style (outlined) pills that set the filter; long lists are cut. */
@Component({
  selector: 'app-info-tags',
  imports: [FilterLink, MoreToggle],
  templateUrl: './info-tags.html',
  styleUrl: './info-tags.scss',
})
export class InfoTags {
  readonly tags = input.required<Tag[]>();
  readonly limit = input(14);
  /** Shown in front of the pills, e.g. "Genres". */
  readonly label = input<string>();

  readonly list = showMore(this.tags, this.limit);
}
