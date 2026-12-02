import { computed, Directive, inject, input } from '@angular/core';
import { AlbumFilterService } from '../album-filter-service';
import { FilterBehavior, LINK_BEHAVIOR, LinkContext } from '../link-behavior';
import { AlbumFilter, LinkFilterKey } from '../types';

/**
 * Turns an `<a>` into a filter link. What a click does depends on where the link sits
 * (`context`, see LINK_BEHAVIOR) and can be overridden per link with `behavior`.
 *
 *   <a appFilterLink="genre" [value]="genre" context="album">Jazz</a>
 *   <a appFilterLink [params]="{ owned: true }" context="menu">Sammlung</a>
 *
 * The link gets a real href (so it opens in a new tab with a middle click) and classes
 * for styling: `filter-link`, `filter-link--<behavior>`, `filter-link--<context>` and
 * `filter-link--active` while its filter is already set.
 */
@Directive({
  selector: 'a[appFilterLink]',
  host: {
    class: 'filter-link',
    '[class]': 'modifierClasses()',
    '[class.filter-link--active]': 'isActive()',
    '[attr.href]': 'href()',
    '[attr.data-filter]': 'key() || null',
    '(click)': 'onClick($event)',
  },
})
export class FilterLink {
  private readonly filters = inject(AlbumFilterService);

  /** The filter this link sets, e.g. "genre". Leave empty when passing `params`. */
  readonly key = input<LinkFilterKey | ''>('', { alias: 'appFilterLink' });
  readonly value = input<string | number | null | undefined>();
  /** Several params at once (menu entries); wins over key/value. */
  readonly params = input<Partial<AlbumFilter>>();
  readonly context = input.required<LinkContext>();
  /** Overrides the behavior of the context for this one link. */
  readonly behavior = input<FilterBehavior>();

  readonly effectiveBehavior = computed(
    () => this.behavior() ?? LINK_BEHAVIOR[this.context()],
  );

  private readonly target = computed<Partial<AlbumFilter> | undefined>(() => {
    const params = this.params();
    if (params) return params;
    const key = this.key();
    const value = this.value();
    if (!key || value === undefined || value === null || value === '') return undefined;
    return { [key]: typeof value === 'string' ? value.trim() : value };
  });

  readonly href = computed(() => {
    const target = this.target();
    return target ? this.filters.urlFor(this.effectiveBehavior(), target) : null;
  });

  readonly modifierClasses = computed(() => [
    `filter-link--${this.effectiveBehavior()}`,
    `filter-link--${this.context()}`,
  ]);

  /** The filter of this link is already set (with the same value). */
  readonly isActive = computed(() => {
    const target = this.target();
    if (!target) return false;
    const current = this.filters.filter();
    return Object.entries(target).every(
      ([key, value]) => String(current[key as keyof AlbumFilter]) === String(value),
    );
  });

  protected onClick(event: MouseEvent): void {
    // Tiles open their details on click; a link inside must not do that too.
    event.stopPropagation();
    const target = this.target();
    if (!target) {
      event.preventDefault();
      return;
    }
    // Let the browser handle new tab / new window.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    this.filters.apply(this.effectiveBehavior(), target);
  }
}
