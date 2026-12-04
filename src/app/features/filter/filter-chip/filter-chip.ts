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

function contains(rect: DOMRect, point: { clientX: number; clientY: number }): boolean {
  return (
    point.clientX >= rect.left &&
    point.clientX <= rect.right &&
    point.clientY >= rect.top &&
    point.clientY <= rect.bottom
  );
}

interface Drag {
  key: string;
  pointerId: number;
  startX: number;
  startY: number;
  /** The item's layout position (offsetLeft/Top) when the drag started. */
  startLeft: number;
  startTop: number;
  /** Pointer offset from the start, kept to place the item again after a swap. */
  dx: number;
  dy: number;
  moved: boolean;
  /** The item just swapped with; ignored until the pointer leaves it (no flip-flopping). */
  blocked: string | null;
}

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
  imports: [PeriodChip, RatingChip, PeriodPicker, ChipGrip],
  templateUrl: './filter-chip.html',
  styleUrl: './filter-chip.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closeMenu()',
    '(pointerdown)': 'onPointerDown($event)',
    '(keydown)': 'onKeydown($event)',
    '[class.sorting]': 'sorting()',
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

  /** True while a filter is dragged: shows where it can go (see the styles). */
  readonly sorting = signal(false);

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

  // Reordering: drag a value (with its ⠿), or focus it and press ←/→. The bar wraps into
  // several rows on small screens, so the value follows the pointer in both directions and
  // takes the place of the filter it is dropped on. A drag only starts after a few pixels,
  // so a plain click still opens e.g. the year picker.

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this.drag) return;
    const item = this.itemOfGrip(event.target);
    if (!item) return;
    this.drag = {
      key: item.dataset['sortKey']!,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: item.offsetLeft,
      startTop: item.offsetTop,
      dx: 0,
      dy: 0,
      moved: false,
      blocked: null,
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
    drag.dx = event.clientX - drag.startX;
    drag.dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(drag.dx, drag.dy) < DRAG_THRESHOLD) return;
      drag.moved = true;
      item.classList.add('dragging');
      this.sorting.set(true);
      // Place the drop slot as soon as it is rendered.
      afterNextRender(
        () => {
          const dragged = this.drag && this.item(this.drag.key);
          if (dragged && this.drag) this.follow(dragged, this.drag);
        },
        { injector: this.injector },
      );
      this.closeMenu();
    }
    this.follow(item, drag);

    // Take the place of the filter under the pointer.
    const over = this.order().find(key => {
      if (key === drag.key) return false;
      const other = this.item(key);
      return !!other && contains(other.getBoundingClientRect(), event);
    });
    if (drag.blocked && drag.blocked !== over) drag.blocked = null;
    if (over && over !== drag.blocked) {
      drag.blocked = over;
      this.moveTo(drag.key, this.order().indexOf(over));
    }
  }

  private onPointerUp(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    for (const [type, listener] of this.listeners) {
      document.removeEventListener(type, listener as EventListener);
    }
    this.drag = null;
    this.sorting.set(false);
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
    const index = this.order().indexOf(key) + (event.key === 'ArrowLeft' ? -1 : 1);
    if (this.moveTo(key, index)) {
      this.commit();
      afterNextRender(() => this.item(key)?.querySelector<HTMLElement>('[data-grip]')?.focus(), {
        injector: this.injector,
      });
    }
  }

  /**
   * Keeps the dragged item under the pointer, wherever its slot is now, and moves the dashed
   * drop slot to the place it will land in.
   */
  private follow(item: HTMLElement, drag: Drag): void {
    const x = drag.dx - (item.offsetLeft - drag.startLeft);
    const y = drag.dy - (item.offsetTop - drag.startTop);
    item.style.transform = `translate(${x}px, ${y}px)`;
    const slot = this.host.nativeElement.querySelector<HTMLElement>('.drop-slot');
    if (slot) {
      slot.style.left = `${item.offsetLeft}px`;
      slot.style.top = `${item.offsetTop}px`;
      slot.style.width = `${item.offsetWidth}px`;
      slot.style.height = `${item.offsetHeight}px`;
    }
  }

  /**
   * Moves a content filter to another place in the shown order. The filters in between slide
   * to their new places (FLIP), also across rows.
   */
  private moveTo(key: string, target: number): boolean {
    const order = [...this.order()];
    const index = order.indexOf(key);
    if (index < 0 || target < 0 || target >= order.length || target === index) return false;
    const before = new Map(
      order
        .filter(k => k !== key)
        .map(k => {
          const el = this.item(k);
          return [k, el ? { left: el.offsetLeft, top: el.offsetTop } : undefined] as const;
        }),
    );
    order.splice(index, 1);
    order.splice(target, 0, key);
    this.order.set(order);

    afterNextRender(
      () => {
        for (const [k, from] of before) {
          const el = this.item(k);
          if (!el || !from) continue;
          const x = from.left - el.offsetLeft;
          const y = from.top - el.offsetTop;
          if (x || y) {
            el.animate?.(
              [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }],
              { duration: 180, easing: 'ease-out' },
            );
          }
        }
        const item = this.item(key);
        if (item && this.drag?.key === key) this.follow(item, this.drag);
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
