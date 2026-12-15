import { signal } from '@angular/core';

/** Share of a slot that must be in view to keep a player docked on it. */
export const VISIBLE_RATIO = 0.5;

/**
 * The place a player docks on (a slot in the album details) and whether at least half of it
 * is in view. Used by the video player and the Bandcamp players alike.
 */
export class SlotTracker {
  private readonly slotState = signal<HTMLElement | undefined>(undefined);
  private readonly visibleState = signal(false);
  private observer?: IntersectionObserver;

  readonly slot = this.slotState.asReadonly();
  readonly visible = this.visibleState.asReadonly();

  /** @param changed called after each visibility report of the observer */
  constructor(private readonly changed?: () => void) {}

  /** Follows this slot from now on (the previous one is let go). */
  track(slot: HTMLElement): void {
    if (this.slotState() === slot) return;
    this.observer?.disconnect();
    this.slotState.set(slot);
    this.visibleState.set(inView(slot));
    if (typeof IntersectionObserver === 'undefined') return;
    this.observer = new IntersectionObserver(
      entries => {
        const entry = entries[entries.length - 1];
        this.visibleState.set(
          entry.isIntersecting && entry.intersectionRatio >= VISIBLE_RATIO,
        );
        this.changed?.();
      },
      { threshold: [0, VISIBLE_RATIO, 1] },
    );
    this.observer.observe(slot);
  }

  /** No slot anymore (details closed, other album). */
  release(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    this.slotState.set(undefined);
    this.visibleState.set(false);
  }
}

/** First guess until the observer reports. */
function inView(slot: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof slot.getBoundingClientRect !== 'function') {
    return false;
  }
  const rect = slot.getBoundingClientRect();
  if (!rect.height) return false;
  const visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
  return visible / rect.height >= VISIBLE_RATIO;
}
