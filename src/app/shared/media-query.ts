import { DestroyRef, inject, Signal, signal } from '@angular/core';

/** Below this width the info boxes are stacked and fold their links and texts tighter. */
export const COMPACT_QUERY = '(max-width: 640px)';

/** The user asked the system for less motion: scroll and animate without movement. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Whether less motion is asked for right now (false where matchMedia is missing). */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Whether a CSS media query matches right now, as a signal that follows window resizes.
 * Call it in an injection context (field initializer). False where matchMedia is missing.
 */
export function mediaQuery(query: string): Signal<boolean> {
  if (typeof matchMedia !== 'function') return signal(false).asReadonly();
  const list = matchMedia(query);
  const matches = signal(list.matches);
  const onChange = (event: MediaQueryListEvent) => matches.set(event.matches);
  list.addEventListener('change', onChange);
  inject(DestroyRef).onDestroy(() => list.removeEventListener('change', onChange));
  return matches.asReadonly();
}
