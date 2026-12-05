import {
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  untracked,
} from '@angular/core';

export interface PopoverOptions {
  /** True while the popup is shown. */
  isOpen: () => boolean;
  /** Hides the popup. */
  close: () => void;
  /**
   * Elements a click may land in without closing the popup. Defaults to the host element, i.e.
   * the trigger and the popup itself.
   */
  inside?: () => (Element | null | undefined)[];
}

/**
 * Shared behavior of the popups on chips and in the menu. Call it in the constructor (injection
 * context) of the component that owns the popup:
 * - a click outside closes it,
 * - Escape closes it; if the focus was in the popup or on its trigger, the trigger gets the
 *   focus back, so keyboard users don't land on the page body.
 * The trigger is the element that had the focus when the popup opened, otherwise the element
 * in the host marked with `aria-expanded="true"`.
 */
export function popover(options: PopoverOptions): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const document = inject(DOCUMENT);
  const { isOpen, close, inside = () => [host] } = options;

  let trigger: HTMLElement | null = null;
  effect(() => {
    if (!isOpen()) return;
    untracked(() => {
      const focused = document.activeElement;
      trigger = focused instanceof HTMLElement && host.contains(focused) ? focused : null;
    });
  });

  const onClick = (event: MouseEvent) => {
    if (!isOpen()) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    // A click in the popup can re-render it, so the target may be gone already.
    if (!target.isConnected) return;
    if (!inside().some(element => element?.contains(target))) close();
  };

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    const focused = document.activeElement;
    const focusInside = !!focused && host.contains(focused);
    const returnTo = trigger?.isConnected
      ? trigger
      : host.querySelector<HTMLElement>('[aria-expanded="true"]');
    close();
    trigger = null;
    if (focusInside && returnTo && returnTo !== focused) returnTo.focus();
  };

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeydown);
  inject(DestroyRef).onDestroy(() => {
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeydown);
  });
}
