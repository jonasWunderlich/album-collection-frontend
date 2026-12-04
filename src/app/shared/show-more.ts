import { computed, linkedSignal, Signal, WritableSignal } from '@angular/core';

/** A list cut to its first few entries that can be shown in full ("+N mehr" / "weniger"). */
export interface ShowMore<T> {
  /** True while the whole list is shown; back to false whenever the list changes. */
  readonly showAll: WritableSignal<boolean>;
  /** The entries to render. */
  readonly shown: Signal<T[]>;
  /** How many entries the cut hides (0 when shown in full). */
  readonly hiddenCount: Signal<number>;
  /** Whether the list is long enough to be cut at all. */
  readonly isCut: Signal<boolean>;
}

/**
 * A list is only cut when that hides more than this many entries: hiding just one or two
 * behind "+2 mehr" saves no space, so those are shown right away.
 */
export const SHOW_MORE_SLACK = 2;

/** How many names every list in the info boxes (genres, styles, top artists, …) shows before "+N mehr". */
export const INFO_LIST_LIMIT = 7;

/** The one "show the first few, rest on demand" logic for all lists in the info boxes. */
export function showMore<T>(
  items: () => T[],
  limit: () => number,
  slack = SHOW_MORE_SLACK,
): ShowMore<T> {
  const showAll = linkedSignal({ source: items, computation: () => false });
  const isCut = computed(() => items().length > limit() + slack);
  const shown = computed(() =>
    showAll() || !isCut() ? items() : items().slice(0, limit()),
  );
  const hiddenCount = computed(() => items().length - shown().length);
  return { showAll, shown, hiddenCount, isCut };
}
