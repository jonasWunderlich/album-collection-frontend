import { Component, input } from '@angular/core';
import { EntryLink } from '../../../../shared/info-entry';
import { showMore } from '../../../../shared/show-more';
import { MoreToggle } from '../../../../ui/more-toggle/more-toggle';

/**
 * External links of an artist or label ("Wikipedia ↗ Discogs ↗ …"), cut like the other
 * lists in the info boxes. Flows inline into the row it sits in.
 */
@Component({
  selector: 'app-info-links',
  imports: [MoreToggle],
  template: `
    @for (link of list.shown(); track link.url) {
      <a class="external" [href]="link.url" target="_blank" rel="noopener"
        >{{ link.label }} ↗</a
      >
    }
    <app-more-toggle [list]="list" />
  `,
  styles: `
    :host {
      display: contents;
    }

    .external {
      color: var(--text-color-link-external);
    }
  `,
})
export class InfoLinks {
  readonly links = input.required<EntryLink[]>();
  readonly limit = input(6);

  readonly list = showMore(this.links, this.limit);
}
