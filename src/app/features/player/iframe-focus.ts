import { DestroyRef, inject, Injectable } from '@angular/core';

/** How long a clicked player keeps the focus before the page takes it back. */
export const FOCUS_RETURN_MS = 100;

/**
 * Notices clicks into the players' iframes. The page can't see a click inside a cross-origin
 * iframe; it only sees its window lose the focus to the iframe (`blur`). So after a click into
 * a player the focus is taken back right away: the next click, into the same player or
 * another one, again moves the focus away from the page and is noticed as well. Without this,
 * a click from one iframe into another (YouTube → Bandcamp in the same details) moves the
 * focus between iframes and the window reports nothing.
 *
 * Price: keys (space for pause) no longer reach a player after the click; play and pause
 * with the mouse or finger keep working, the focus has nothing to do with playing.
 */
@Injectable({ providedIn: 'root' })
export class IframeFocus {
  private readonly listeners = new Set<(iframe: HTMLIFrameElement) => void>();
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    if (typeof window === 'undefined') return;
    // The new active element is only set after the blur event
    const onBlur = () => setTimeout(() => this.noticed());
    window.addEventListener('blur', onBlur);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('blur', onBlur);
      clearTimeout(this.timer);
    });
  }

  /**
   * Calls `listener` with every iframe clicked into, until the injection context that called
   * this is destroyed. Call it in an injection context.
   */
  onClick(listener: (iframe: HTMLIFrameElement) => void): void {
    this.listeners.add(listener);
    inject(DestroyRef).onDestroy(() => this.listeners.delete(listener));
  }

  private noticed(): void {
    const iframe = document.activeElement;
    if (!(iframe instanceof HTMLIFrameElement)) return;
    for (const listener of this.listeners) listener(iframe);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (document.activeElement !== iframe) return;
      iframe.blur();
      window.focus();
    }, FOCUS_RETURN_MS);
  }
}
