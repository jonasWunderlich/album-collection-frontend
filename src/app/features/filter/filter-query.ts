import { Params } from '@angular/router';
import { categoryDefinition, flagDefinition } from './filter-definitions';
import { BEHAVIOR_SORTING, behaviorResets, FilterBehavior } from './link-behavior';
import { AlbumFilter, FilterSegment, PeriodKey, SortOptions } from './types';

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

const PERIOD_KEYS = new Set(['releaseYear', 'decade']);

/** Whether the key is a content filter: year/decade or a category. These can be reordered. */
export function isContentKey(key: string): boolean {
  return PERIOD_KEYS.has(key) || !!categoryDefinition(key);
}

/**
 * The parts of the filter bar: first the content filters (year/decade and categories) in URL
 * order, the first of them primary (it owns the info box), then the flags in URL order.
 */
export function parseSegments(params: Params): FilterSegment[] {
  const content: FilterSegment[] = [];
  const flags: FilterSegment[] = [];
  for (const key of Object.keys(params)) {
    if (PERIOD_KEYS.has(key)) {
      const value = toNumber(params[key]);
      if (value !== undefined) {
        const label = key === 'decade' ? `${value}s` : String(value);
        content.push({
          kind: 'period',
          key: key as PeriodKey,
          label,
          title: key === 'decade' ? `Dekade: ${label}` : `Jahr: ${label}`,
          primary: false,
          negated: false,
          negatable: false,
        });
      }
      continue;
    }
    const category = categoryDefinition(key);
    if (category) {
      const value = text(params[key]);
      if (value !== undefined) {
        content.push({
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
        flags.push({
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
  if (content.length > 0) content[0] = { ...content[0], primary: true };
  return [...content, ...flags];
}

/**
 * The params with the content filters in the given order (keys not named keep their order
 * after them). The first content filter owns the info box.
 */
export function reorderContent(current: Params, order: string[]): Params {
  const result: Params = {};
  for (const key of order) {
    if (key in current) result[key] = current[key];
  }
  for (const [key, value] of Object.entries(current)) {
    if (!(key in result)) result[key] = value;
  }
  return result;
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
