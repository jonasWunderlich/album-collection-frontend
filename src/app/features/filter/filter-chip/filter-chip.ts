import {
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { popover } from '../../../shared/popover';
import { AlbumFilterService } from '../album-filter-service';
import { ChipGrip } from '../chip-grip/chip-grip';
import { FLAG_FILTERS } from '../filter-definitions';
import { PeriodChip } from '../period-chip/period-chip';
import { PeriodPicker } from '../period-picker/period-picker';
import {
  DEFAULT_RATING_VALUE,
  RATING_TYPE_ITEMS,
  RatingChip,
} from '../rating-chip/rating-chip';
import { Sortable } from '../sortable/sortable';
import { FilterSegment, FlagKey, RatingFilterType } from '../types';

/**
 * The filter bar: the purple "Filter" label, then every set filter as its own chip, each with
 * a red ✕ to remove it:
 * - content filters first (year/decade with its arrows, artist, label, genre, …), in the order
 *   of the URL. The first one drives the info box. With more than one, each value shows ⠿ and
 *   can be dragged as a whole, also across rows (or moved with ←/→); dropping it first hands it the
 *   info box.
 * - then the rating (label = type, number = value) and the yes/no filters; they always stay
 *   at the end and can't be dragged. A click on a yes/no filter flips it to "no …" (red).
 * The "Filter" label opens the menu: year/decade (while none is set), the rating types and the
 * yes/no filters not set yet.
 */
@Component({
  selector: 'app-filter-chip',
  imports: [PeriodChip, RatingChip, PeriodPicker, ChipGrip, Sortable],
  templateUrl: './filter-chip.html',
  styleUrl: './filter-chip.scss',
  host: {
    '[class.sorting]': 'sorting()',
  },
})
export class FilterChip {
  private readonly filters = inject(AlbumFilterService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** null = closed, 'main' = the list, 'period' = the year/decade picker. */
  readonly menu = signal<'main' | 'period' | null>(null);

  readonly period = this.filters.period;
  readonly hasRating = this.filters.hasRatingFilter;
  readonly flagSegments = this.filters.flagSegments;
  readonly ratingTypes = RATING_TYPE_ITEMS;

  /**
   * The order of the content filters as shown. Follows the URL, but changes right away while
   * dragging; the URL only follows on drop.
   */
  readonly order = linkedSignal(() =>
    this.filters.contentSegments().map(s => s.key as string),
  );

  readonly contentSegments = computed(() => {
    const byKey = new Map(this.filters.contentSegments().map(s => [s.key as string, s]));
    return this.order()
      .map(key => byKey.get(key))
      .filter((s): s is FilterSegment => !!s);
  });

  /** Dragging only makes sense with something to swap with. */
  readonly draggable = computed(() => this.contentSegments().length > 1);

  readonly ratingType = computed<RatingFilterType | null>(() => {
    const { rating, ratingMin, ratingMax } = this.filters.filter();
    if (ratingMin !== undefined) return 'min';
    if (ratingMax !== undefined) return 'max';
    if (rating !== undefined) return 'equals';
    return null;
  });

  readonly availableFlags = computed(() => {
    const set = new Set(this.flagSegments().map(s => s.key));
    return FLAG_FILTERS.filter(flag => !set.has(flag.key));
  });

  private readonly sortable = viewChild(Sortable);
  /** True while a filter is dragged: shows where it can go (see the styles). */
  readonly sorting = computed(() => this.sortable()?.sorting() ?? false);

  constructor() {
    // Clicks on the other chips in the bar close the menu, so only the title and the menu
    // itself count as inside.
    const host = this.host.nativeElement;
    popover({
      isOpen: () => this.menu() !== null,
      close: () => this.closeMenu(),
      inside: () => [
        host.querySelector('.filter-title'),
        host.querySelector('.filter-menu'),
      ],
    });
  }

  // Menu

  toggleMenu(): void {
    this.menu.update(menu => (menu ? null : 'main'));
  }

  closeMenu(): void {
    this.menu.set(null);
  }

  showPeriodPicker(): void {
    this.menu.set('period');
  }

  addFlag(key: FlagKey): void {
    this.filters.addFlag(key);
    this.closeMenu();
  }

  selectRatingType(type: RatingFilterType): void {
    const { rating, ratingMin, ratingMax } = this.filters.filter();
    this.filters.setRatingFilter(
      type,
      ratingMin ?? ratingMax ?? rating ?? DEFAULT_RATING_VALUE,
    );
    this.closeMenu();
  }

  // Segments

  toggle(segment: FilterSegment): void {
    this.filters.toggleSegment(segment);
  }

  remove(segment: FilterSegment): void {
    this.filters.removeSegment(segment);
  }

  // Reordering (Sortable): drag a value by its ⠿, or focus it and press ←/→.

  /** The new order goes into the URL (the first one takes the info box). */
  protected commit(order: string[]): void {
    const current = this.filters.contentSegments().map(s => s.key as string);
    if (order.join() !== current.join()) {
      void this.filters.reorderContent(order);
    }
  }
}
