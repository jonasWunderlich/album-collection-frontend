import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  OnDestroy,
  signal,
} from '@angular/core';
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
import { FilterSegment, FlagKey, RatingFilterType } from '../types';

/** Pixels the pointer has to move before a press on a value becomes a drag. */
const DRAG_THRESHOLD = 5;

/** The click after a drag must not open the year picker; dropped if no click follows. */
function swallowNextClick(): void {
  const swallow = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  document.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => document.removeEventListener('click', swallow, { capture: true }));
}

interface Drag {
  key: string;
  pointerId: number;
  startX: number;
  /** The item's layout position (offsetLeft) when the drag started. */
  startLeft: number;
  moved: boolean;
}

/**
 * The filter bar: the purple "Filter" label, then every set filter as its own chip, each with
 * a red ✕ to remove it:
 * - content filters first (year/decade with its arrows, artist, label, genre, …), in the order
 *   of the URL. The first one drives the info box. With more than one, each value shows ⠿ and
 *   can be dragged sideways as a whole (or moved with ←/→); dropping it first hands it the
 *   info box.
 * - then the rating (label = type, number = value) and the yes/no filters; they always stay
 *   at the end and can't be dragged. A click on a yes/no filter flips it to "no …" (red).
 * The "Filter" label opens the menu: year/decade (while none is set), the rating types and the
 * yes/no filters not set yet.
 */
@Component({
  selector: 'app-filter-chip',
  imports: [PeriodChip, RatingChip, PeriodPicker, ChipGrip],
  templateUrl: './filter-chip.html',
  styleUrl: './filter-chip.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closeMenu()',
    '(pointerdown)': 'onPointerDown($event)',
    '(keydown)': 'onKeydown($event)',
  },
})
export class FilterChip implements OnDestroy {
  private readonly filters = inject(AlbumFilterService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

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
  readonly order = linkedSignal(() => this.filters.contentSegments().map(s => s.key as string));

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

  private drag: Drag | null = null;
  private readonly listeners: [string, (event: PointerEvent) => void][] = [
    ['pointermove', event => this.onPointerMove(event)],
    ['pointerup', event => this.onPointerUp(event)],
    ['pointercancel', event => this.onPointerUp(event)],
  ];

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
    this.filters.setRatingFilter(type, ratingMin ?? ratingMax ?? rating ?? DEFAULT_RATING_VALUE);
    this.closeMenu();
  }

  // Segments

  toggle(segment: FilterSegment): void {
    this.filters.toggleSegment(segment);
  }

  remove(segment: FilterSegment): void {
    this.filters.removeSegment(segment);
  }

  // Reordering: drag a value (with its ⠿) sideways, or focus it and press ←/→.
  // A drag only starts after a few pixels, so a plain click still opens e.g. the year picker.

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this.drag) return;
    const item = this.itemOfGrip(event.target);
    if (!item) return;
    this.drag = {
      key: item.dataset['sortKey']!,
      pointerId: event.pointerId,
      startX: event.clientX,
      startLeft: item.offsetLeft,
      moved: false,
    };
    for (const [type, listener] of this.listeners) {
      document.addEventListener(type, listener as EventListener);
    }
  }

  private onPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const item = this.item(drag.key);
    if (!item) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      drag.moved = true;
      item.classList.add('dragging');
      this.closeMenu();
    }
    const shift = dx - (item.offsetLeft - drag.startLeft);
    item.style.transform = `translateX(${shift}px)`;

    // Swap with a neighbour once the dragged item's middle passes the neighbour's middle.
    const order = this.order();
    const index = order.indexOf(drag.key);
    const center = item.offsetLeft + shift + item.offsetWidth / 2;
    const next = this.item(order[index + 1]);
    const previous = this.item(order[index - 1]);
    if (next && center > next.offsetLeft + next.offsetWidth / 2) {
      this.move(drag.key, 1, dx);
    } else if (previous && center < previous.offsetLeft + previous.offsetWidth / 2) {
      this.move(drag.key, -1, dx);
    }
  }

  private onPointerUp(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    for (const [type, listener] of this.listeners) {
      document.removeEventListener(type, listener as EventListener);
    }
    this.drag = null;
    if (!drag.moved) return;
    swallowNextClick();
    const item = this.item(drag.key);
    if (item) {
      item.classList.remove('dragging');
      // Glide into its slot.
      item.animate?.(
        [{ transform: item.style.transform || 'none' }, { transform: 'none' }],
        { duration: 150, easing: 'ease-out' },
      );
      item.style.transform = '';
    }
    this.commit();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const item = this.itemOfGrip(event.target);
    if (!item) return;
    event.preventDefault();
    const key = item.dataset['sortKey']!;
    if (this.move(key, event.key === 'ArrowLeft' ? -1 : 1)) {
      this.commit();
      afterNextRender(() => this.item(key)?.querySelector<HTMLElement>('[data-grip]')?.focus(), {
        injector: this.injector,
      });
    }
  }

  /**
   * Moves a content filter one place left or right in the shown order. The neighbour slides
   * over (FLIP); while dragging, the dragged item stays under the pointer (`dragX`).
   */
  private move(key: string, direction: -1 | 1, dragX?: number): boolean {
    const order = [...this.order()];
    const index = order.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= order.length) return false;
    const neighbourKey = order[target];
    const neighbourLeft = this.item(neighbourKey)?.offsetLeft;
    [order[index], order[target]] = [order[target], order[index]];
    this.order.set(order);

    afterNextRender(
      () => {
        const neighbour = this.item(neighbourKey);
        if (neighbour && neighbourLeft !== undefined) {
          const from = neighbourLeft - neighbour.offsetLeft;
          neighbour.animate?.(
            [{ transform: `translateX(${from}px)` }, { transform: 'none' }],
            { duration: 180, easing: 'ease-out' },
          );
        }
        const item = this.item(key);
        if (item && dragX !== undefined && this.drag) {
          item.style.transform = `translateX(${dragX - (item.offsetLeft - this.drag.startLeft)}px)`;
        }
      },
      { injector: this.injector },
    );
    return true;
  }

  /** Writes the shown order into the URL (the first one takes the info box). */
  private commit(): void {
    const order = this.order();
    const current = this.filters.contentSegments().map(s => s.key as string);
    if (order.join() !== current.join()) {
      void this.filters.reorderContent(order);
    }
  }

  private item(key: string | undefined): HTMLElement | null {
    if (key === undefined) return null;
    const items = this.host.nativeElement.querySelectorAll<HTMLElement>('[data-sort-key]');
    return Array.from(items).find(item => item.dataset['sortKey'] === key) ?? null;
  }

  private itemOfGrip(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element) || !target.closest('[data-grip]')) return null;
    return target.closest<HTMLElement>('[data-sort-key]');
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (!this.menu()) return;
    const title = this.host.nativeElement.querySelector('.filter-title');
    const menu = this.host.nativeElement.querySelector('.filter-menu');
    const target = event.target as Node;
    // A click in the picker can re-render it, so the target may be gone already.
    if (!target.isConnected) return;
    if (!title?.contains(target) && !menu?.contains(target)) {
      this.closeMenu();
    }
  }

  ngOnDestroy(): void {
    for (const [type, listener] of this.listeners) {
      document.removeEventListener(type, listener as EventListener);
    }
  }
}
