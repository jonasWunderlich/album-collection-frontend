import { Component, computed, input } from '@angular/core';
import { FilterLink } from '../filter-link/filter-link';
import { LinkContext } from '../link-behavior';
import { LinkFilterKey } from '../types';

/**
 * Filter links for several values of one filter, with a separator between them, e.g. the
 * artists or labels of an album:
 *
 *   <div class="link-list">
 *     <app-filter-link-list key="publisher" [values]="album.publisher" context="album" />
 *   </div>
 *
 * The links join the surrounding list (the element itself takes no box). The separator is
 * "+" unless the list sets `--link-separator` (e.g. `',\00a0'`).
 */
@Component({
  selector: 'app-filter-link-list',
  imports: [FilterLink],
  template: `
    @for (value of shown(); track $index) {
      <a [appFilterLink]="key()" [value]="value" [context]="context()">{{ value }}</a>
      @if (!$last) {
        <span class="separator"></span>
      }
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .separator::after {
      color: var(--text-color-muted);
      content: var(--link-separator, '+');
    }
  `,
})
export class FilterLinkList {
  readonly key = input.required<LinkFilterKey>();
  readonly values = input<readonly (string | undefined)[] | undefined>();
  readonly context = input.required<LinkContext>();

  /** The values without surrounding blanks; empty ones are left out. */
  protected readonly shown = computed(() =>
    (this.values() ?? []).map(value => value?.trim() ?? '').filter(Boolean),
  );
}
