import { Params } from '@angular/router';
import { categoryDefinition, flagDefinition } from './filter-definitions';
import { BEHAVIOR_SORTING, behaviorResets, FilterBehavior } from './link-behavior';
import { AlbumFilter, FilterSegment, SortOptions } from './types';

/*
 * Pure functions between the URL query params and the filter state.
 * The URL is the only state: the order of its params is the order the filters were added.
 */

/** A param as a single string ('?genre=a&genre=b' keeps the first). */
function text(value: unknown): string | undefined {
  const single = Array.isArray(value) ? value[0] : value;
  if (single === undefined || single === null) return undefined;
  const result = String(single).trim();
  return result === '' ? undefined : result;
}

/** 'true' → true, 'false' → false, anything else → not set. */
export function toBoolean(value: unknown): boolean | undefined {
  const single = Array.isArray(value) ? value[0] : value;
  if (single === 'true' || single === true) return true;
  if (single === 'false' || single === false) return false;
  return undefined;
}

/** Parses a numeric param; keeps 0 (unlike a plain truthy check). */
export function toNumber(value: unknown): number | undefined {
  const single = text(value);
  if (single === undefined) return undefined;
  const n = Number(single);
  return Number.isNaN(n) ? undefined : n;
}

/** All query params of the wall, typed. Defaults: sorted by rating, descending. */
export function parseFilter(params: Params): AlbumFilter {
  return {
    sortBy: (text(params['sortBy']) as SortOptions) ?? SortOptions.rating,
    sortDir: text(params['sortDir']) === 'asc' ? 'asc' : 'desc',
    // Categories
    albumArtist: text(params['albumArtist']),
    publisher: text(params['publisher']),
    genre: text(params['genre']),
    style: text(params['style']),
    country: text(params['country']),
    city: text(params['city']),
    // Period
    releaseYear: toNumber(params['releaseYear']),
    decade: toNumber(params['decade']),
    // Rating
    rating: toNumber(params['rating']),
    ratingMax: toNumber(params['ratingMax']),
    ratingMin: toNumber(params['ratingMin']),
    // Flags: true = only matching albums, false = exclude them
    fan: toBoolean(params['fan']),
    favorite: toBoolean(params['favorite']),
    hasVideo: toBoolean(params['hasVideo']),
    owned: toBoolean(params['owned']),
    reissue: toBoolean(params['reissue']),
    tino: toBoolean(params['tino']),
    wire: toBoolean(params['wire']),
    wishlist: toBoolean(params['wishlist']),
    // Search
    search: text(params['search']),
  };
}

/**
 * The parts of the filter chip: categories and flags in the order they were added,
 * except that the first category (the one with the info box) always comes first.
 */
export function parseSegments(params: Params): FilterSegment[] {
  const segments: FilterSegment[] = [];
  for (const key of Object.keys(params)) {
    const category = categoryDefinition(key);
    if (category) {
      const value = text(params[key]);
      if (value !== undefined) {
        segments.push({
          kind: 'category',
          key: category.key,
          label: value,
          title: `${category.label}: ${value}`,
          primary: false,
          negated: false,
          negatable: category.negatable,
        });
      }
      continue;
    }
    const flag = flagDefinition(key);
    if (flag) {
      const value = toBoolean(params[key]);
      if (value !== undefined) {
        const label = value ? flag.label : `no ${flag.label}`;
        segments.push({
          kind: 'flag',
          key: flag.key,
          label,
          title: label,
          primary: false,
          negated: !value,
          negatable: true,
        });
      }
    }
  }
  const primaryIndex = segments.findIndex(s => s.kind === 'category');
  if (primaryIndex >= 0) {
    const [primary] = segments.splice(primaryIndex, 1);
    segments.unshift({ ...primary, primary: true });
  }
  return segments;
}

/** Drops unset values, so they disappear from the URL. */
function compact(params: Record<string, unknown>): Params {
  const result: Params = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      result[key] = value;
    }
  }
  return result;
}

/** Year and decade exclude each other: setting one clears the other. */
function withExclusivePeriod(params: Partial<AlbumFilter>): Partial<AlbumFilter> {
  if (params.releaseYear !== undefined) return { decade: undefined, ...params };
  if (params.decade !== undefined) return { releaseYear: undefined, ...params };
  return params;
}

/**
 * Switching between year and decade keeps the period's place in the URL (and with it whether
 * the period comes first and owns the info box).
 */
function periodInPlace(current: Params, params: Partial<AlbumFilter>): Params {
  const next =
    params.releaseYear !== undefined
      ? 'releaseYear'
      : params.decade !== undefined
        ? 'decade'
        : undefined;
  if (!next) return current;
  const other = next === 'releaseYear' ? 'decade' : 'releaseYear';
  if (!(other in current) || next in current) return current;
  return Object.fromEntries(
    Object.entries(current).map(([key, value]) => [key === other ? next : key, value]),
  );
}

/**
 * Whether the year or decade was set before any category filter, so its info box shows
 * (the URL keeps the order in which filters were added).
 */
export function isPeriodFirst(params: Params): boolean {
  for (const key of Object.keys(params)) {
    if (params[key] === undefined || params[key] === null || params[key] === '') continue;
    if (key === 'releaseYear' || key === 'decade') return true;
    if (categoryDefinition(key)) return false;
  }
  return false;
}

/**
 * The query params after following a link with the given behavior.
 * `add` keeps the current params (and their order) and appends new ones at the end;
 * a filter of the same kind is replaced in place.
 */
export function targetParams(
  behavior: FilterBehavior,
  params: Partial<AlbumFilter>,
  current: Params,
): Params {
  const sorting = BEHAVIOR_SORTING[behavior] ?? {};
  if (behaviorResets(behavior)) {
    return compact({ ...params, ...sorting });
  }
  return compact({
    ...periodInPlace(current, params),
    ...withExclusivePeriod(params),
    ...sorting,
  });
}
