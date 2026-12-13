import {
  afterNextRender,
  Directive,
  ElementRef,
  inject,
  Injector,
  model,
  OnDestroy,
  output,
  signal,
} from '@angular/core';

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
 * Lets the items of a bar be reordered: drag an item by its grip, or focus the grip and press
 * ←/→. The bar may wrap into several rows, so the item follows the pointer in both directions
 * and takes the place of the item it is dropped on; the items in between slide to their new
 * places (FLIP). A drag only starts after a few pixels, so a plain click still works.
 *
 *   <div [(appSortable)]="order" (sorted)="save($event)" (dragStart)="closeMenu()" #sort="appSortable">
 *     @if (sort.sorting()) { <div class="drop-slot"></div> }
 *     @for (key of order(); track key) {
 *       <div [attr.data-sort-key]="key"><span data-grip tabindex="0">⠿ {{ key }}</span></div>
 *     }
 *   </div>
 *
 * Items carry `data-sort-key`, their grip `data-grip`. `appSortable` is the shown order: it
 * changes right away while dragging; `sorted` reports the new order on drop (or after a key).
 * While dragging, the item gets the class `dragging` and `.drop-slot` marks where it lands.
 */
@Directive({
  selector: '[appSortable]',
  exportAs: 'appSortable',
  host: {
    '(pointerdown)': 'onPointerDown($event)',
    '(keydown)': 'onKeydown($event)',
  },
})
export class Sortable implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** The keys of the items in the shown order. */
  readonly order = model.required<string[]>({ alias: 'appSortable' });
  /** The order after a drop or a key press, to be saved. */
  readonly sorted = output<string[]>();
  /** A drag has started (moved past the threshold). */
  readonly dragStart = output<void>();

  /** True while an item is dragged: shows where it can go. */
  readonly sorting = signal(false);

  private drag: Drag | null = null;
  private readonly listeners: [string, (event: PointerEvent) => void][] = [
    ['pointermove', event => this.onPointerMove(event)],
    ['pointerup', event => this.onPointerUp(event)],
    ['pointercancel', event => this.onPointerUp(event)],
  ];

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
      this.dragStart.emit();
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
    this.sorted.emit(this.order());
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const item = this.itemOfGrip(event.target);
    if (!item) return;
    event.preventDefault();
    const key = item.dataset['sortKey']!;
    const index = this.order().indexOf(key) + (event.key === 'ArrowLeft' ? -1 : 1);
    if (this.moveTo(key, index)) {
      this.sorted.emit(this.order());
      afterNextRender(
        () => this.item(key)?.querySelector<HTMLElement>('[data-grip]')?.focus(),
        {
          injector: this.injector,
        },
      );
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
    if (index < 0 || target < 0 || target >= order.length || target === index)
      return false;
    const before = new Map(
      order
        .filter(k => k !== key)
        .map(k => {
          const el = this.item(k);
          return [
            k,
            el ? { left: el.offsetLeft, top: el.offsetTop } : undefined,
          ] as const;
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

  private item(key: string | undefined): HTMLElement | null {
    if (key === undefined) return null;
    const items =
      this.host.nativeElement.querySelectorAll<HTMLElement>('[data-sort-key]');
    return Array.from(items).find(item => item.dataset['sortKey'] === key) ?? null;
  }

  private itemOfGrip(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element) || !target.closest('[data-grip]')) return null;
    return target.closest<HTMLElement>('[data-sort-key]');
  }

  ngOnDestroy(): void {
    for (const [type, listener] of this.listeners) {
      document.removeEventListener(type, listener as EventListener);
    }
  }
}
