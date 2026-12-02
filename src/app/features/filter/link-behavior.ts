import { Sorting, SortOptions } from './types';

/**
 * What following a filter link does:
 * - `reset`: drop all filters, show only this one, newest releases first
 * - `add`:   keep the current filters and sorting, add this one (same kind is replaced)
 * - `menu`:  drop all filters, show only these, by release year
 * - `home`:  drop all filters, show only these, last played first
 */
export type FilterBehavior = 'reset' | 'add' | 'menu' | 'home';

/** Where a link sits. Each place has one behavior, set in LINK_BEHAVIOR below. */
export type LinkContext =
  /** Links in the infos of an album tile or list row */
  | 'album'
  /** Links inside an artist/label info box (members, parent label, sublabels) */
  | 'entity'
  /** Chips and lists in the info boxes (genres, styles, top artists, cities, …) */
  | 'summary'
  /** Clicks on a place on a map */
  | 'map'
  /** Entries in the menu */
  | 'menu'
  /** The home button */
  | 'home';

/**
 * The one place that decides how links behave. To make e.g. map clicks reset the
 * filters instead, change `map: 'add'` to `map: 'reset'`. A single link can also
 * override this with its `behavior` input.
 */
export const LINK_BEHAVIOR: Record<LinkContext, FilterBehavior> = {
  album: 'reset',
  entity: 'reset',
  summary: 'add',
  map: 'add',
  menu: 'menu',
  home: 'home',
};

/** The sorting a behavior sets. Without an entry the current sorting stays. */
export const BEHAVIOR_SORTING: Partial<Record<FilterBehavior, Sorting>> = {
  reset: { sortBy: SortOptions.releaseDate, sortDir: 'desc' },
  menu: { sortBy: SortOptions.releaseYear, sortDir: 'desc' },
  home: { sortBy: SortOptions.lastPlayedDate, sortDir: 'desc' },
};

/** Whether a behavior starts from an empty filter. */
export function behaviorResets(behavior: FilterBehavior): boolean {
  return behavior !== 'add';
}
