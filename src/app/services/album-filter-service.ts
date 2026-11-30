import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AlbumFilter, SortOptions } from '../components/types';

const ASCENDING_BY_DEFAULT = new Set<SortOptions>([
  SortOptions.artist,
  SortOptions.title,
  SortOptions.genre,
  SortOptions.style,
  SortOptions.country,
  SortOptions.city,
  SortOptions.publisher,
]);

export type BooleanFilterKey =
  'tino' | 'wire' | 'owned' | 'fan' | 'favorite' | 'wishlist' | 'hasVideo' | 'reissue';

export const BOOLEAN_FILTER_KEYS: BooleanFilterKey[] = [
  'tino',
  'wire',
  'owned',
  'fan',
  'favorite',
  'wishlist',
  'hasVideo',
  'reissue',
];

const BOOLEAN_FILTER_KEY_SET = new Set<string>(BOOLEAN_FILTER_KEYS);

/** 'true' → true, 'false' → false, anything else → not set. */
function toBoolean(value: unknown): boolean | undefined {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return undefined;
}

export type RatingFilterType = 'min' | 'max' | 'equals';

const RATING_PARAM: Record<RatingFilterType, 'ratingMin' | 'ratingMax' | 'rating'> = {
  min: 'ratingMin',
  max: 'ratingMax',
  equals: 'rating',
};

/** Parses a numeric query param; keeps 0 (unlike a plain truthy check). */
function toNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isNaN(n) ? undefined : n;
}

@Injectable({ providedIn: 'root' })
export class AlbumFilterService {
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  private readonly routeQueryParams = toSignal(this.route.queryParams, {
    initialValue: this.route.snapshot.queryParams,
  });

  public readonly parsedQueryParams = computed(() =>
    this.parseParams(this.routeQueryParams() ?? {}),
  );

  /** True when the URL carries an explicit sortBy (otherwise the default sort applies). */
  public readonly hasExplicitSort = computed(() => !!this.routeQueryParams()?.['sortBy']);

  /** Set boolean filters in the order their params appear in the URL (= order added). */
  public readonly booleanFilters = computed(() => {
    const params = this.routeQueryParams() ?? {};
    const result: { key: BooleanFilterKey; value: boolean }[] = [];
    for (const key of Object.keys(params)) {
      if (!BOOLEAN_FILTER_KEY_SET.has(key)) continue;
      const value = toBoolean(params[key]);
      if (value !== undefined) result.push({ key: key as BooleanFilterKey, value });
    }
    return result;
  });

  private parseParams(params: Record<string, any>): AlbumFilter {
    return {
      // Sort Params
      sortBy: params['sortBy'] || 'rating',
      sortDir: params['sortDir'] || 'desc',
      // String Params
      albumArtist: params['albumArtist'] || undefined,
      city: params['city'] || undefined,
      country: params['country'] || undefined,
      genre: params['genre'] || undefined,
      publisher: params['publisher'] || undefined,
      search: params['search'] || null,
      style: params['style'] || undefined,
      // Numerical Params
      decade: params['decade'] ? Number(params['decade']) : undefined,
      rating: toNumber(params['rating']),
      ratingMax: toNumber(params['ratingMax']),
      ratingMin: toNumber(params['ratingMin']),
      releaseYear: params['releaseYear'] ? Number(params['releaseYear']) : undefined,
      // Boolean Params: true = only matching albums, false = exclude them
      fan: toBoolean(params['fan']),
      favorite: toBoolean(params['favorite']),
      hasVideo: toBoolean(params['hasVideo']),
      owned: toBoolean(params['owned']),
      reissue: toBoolean(params['reissue']),
      tino: toBoolean(params['tino']),
      wire: toBoolean(params['wire']),
      wishlist: toBoolean(params['wishlist']),
    };
  }

  /** Switches the sort field. Text fields start ascending, everything else descending. */
  setSortBy(sortBy: SortOptions): void {
    const current = this.parsedQueryParams();
    if (current.sortBy === sortBy && this.hasExplicitSort()) {
      return;
    }
    this.updateFilters({
      sortBy,
      sortDir: ASCENDING_BY_DEFAULT.has(sortBy) ? 'asc' : 'desc',
    });
  }

  /** Flips only the sort direction and keeps the sort field. */
  toggleSortDir(): void {
    const current = this.parsedQueryParams();
    this.updateFilters({
      sortBy: current.sortBy,
      sortDir: current.sortDir === 'asc' ? 'desc' : 'asc',
    });
  }

  /** Sets the one active rating filter; the other two rating params are cleared. */
  setRatingFilter(type: RatingFilterType, value: number): void {
    this.updateFilters({
      rating: undefined,
      ratingMax: undefined,
      ratingMin: undefined,
      [RATING_PARAM[type]]: value,
    });
  }

  setBooleanFilter(key: BooleanFilterKey, value: boolean): void {
    this.updateFilters({ [key]: value });
  }

  clearRatingFilter(): void {
    this.updateFilters({ rating: undefined, ratingMax: undefined, ratingMin: undefined });
  }

  removeFilter(key: keyof AlbumFilter): void {
    this.updateFilters({ [key]: undefined });
  }

  resetAllFilters(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
    });
  }

  replaceFilters(newFilters: Partial<AlbumFilter>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: newFilters,
      queryParamsHandling: 'replace',
      replaceUrl: false,
    });
  }

  updateFilters(newFilters: Partial<AlbumFilter>): void {
    // Handle Sort Direction if only sortBy is provided
    if (newFilters.sortBy && Object.keys(newFilters).length === 1) {
      const currentFilters = this.parsedQueryParams();
      const isSameSort = currentFilters.sortBy === newFilters.sortBy;
      const isAsc = currentFilters.sortDir === 'asc';
      if (isSameSort) {
        newFilters.sortDir = isAsc ? 'desc' : 'asc';
      } else {
        if (ASCENDING_BY_DEFAULT.has(newFilters.sortBy)) {
          newFilters.sortDir = 'asc';
        } else {
          newFilters.sortDir = 'desc';
        }
      }
    }
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: newFilters,
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  }
}
