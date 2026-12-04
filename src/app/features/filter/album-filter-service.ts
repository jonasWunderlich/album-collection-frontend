import { computed, inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { CURRENT_DECADE, CURRENT_YEAR } from '../../shared/dates';
import { isPeriodFirst, parseFilter, parseSegments, targetParams } from './filter-query';
import { FilterBehavior, LINK_BEHAVIOR, LinkContext } from './link-behavior';
import { SearchSuggestion } from './search-suggestions';
import {
  AlbumFilter,
  CategoryKey,
  FilterSegment,
  FlagKey,
  RatingFilterType,
  SortOptions,
} from './types';

const ASCENDING_BY_DEFAULT = new Set<SortOptions>([
  SortOptions.artist,
  SortOptions.title,
  SortOptions.genre,
  SortOptions.style,
  SortOptions.country,
  SortOptions.city,
  SortOptions.publisher,
]);

const RATING_PARAM: Record<RatingFilterType, 'ratingMin' | 'ratingMax' | 'rating'> = {
  min: 'ratingMin',
  max: 'ratingMax',
  equals: 'rating',
};

const FIRST_YEAR = 1900;

export interface Period {
  key: 'releaseYear' | 'decade';
  value: number;
}

/**
 * The filters of the album wall. The URL query params are the only state; this service
 * reads them as signals and changes them through the router.
 */
@Service()
export class AlbumFilterService {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** The raw query params, in URL order. */
  readonly params = toSignal(this.route.queryParams, {
    initialValue: this.route.snapshot.queryParams,
  });

  /** All filters, typed. */
  readonly filter = computed(() => parseFilter(this.params()));

  /** Category and flag filters as shown in the filter chip, the primary category first. */
  readonly segments = computed<FilterSegment[]>(() => parseSegments(this.params()));

  /** The first category filter; the info box above the wall shows it. */
  readonly primaryCategory = computed(() => {
    const first = this.segments()[0];
    return first?.primary
      ? { key: first.key as CategoryKey, value: first.label }
      : undefined;
  });

  /** The year or decade shown, if any. */
  readonly period = computed<Period | undefined>(() => {
    const { releaseYear, decade } = this.filter();
    if (releaseYear !== undefined) return { key: 'releaseYear', value: releaseYear };
    if (decade !== undefined) return { key: 'decade', value: decade };
    return undefined;
  });

  /**
   * The year or decade when it was set before any category, otherwise undefined. Like the
   * first category it owns the info box; filters added later only narrow the wall.
   */
  readonly primaryPeriod = computed(() =>
    isPeriodFirst(this.params()) ? this.period() : undefined,
  );

  readonly previousPeriod = computed(() => {
    const period = this.period();
    if (!period) return undefined;
    const step = period.key === 'decade' ? 10 : 1;
    return period.value - step >= FIRST_YEAR ? period.value - step : undefined;
  });

  readonly nextPeriod = computed(() => {
    const period = this.period();
    if (!period) return undefined;
    const step = period.key === 'decade' ? 10 : 1;
    const last = period.key === 'decade' ? CURRENT_DECADE : CURRENT_YEAR;
    return period.value + step <= last ? period.value + step : undefined;
  });

  readonly hasRatingFilter = computed(() => {
    const { rating, ratingMin, ratingMax } = this.filter();
    return rating !== undefined || ratingMin !== undefined || ratingMax !== undefined;
  });

  /** True when the URL carries an explicit sortBy (otherwise the default sort applies). */
  readonly hasExplicitSort = computed(() => !!this.params()['sortBy']);

  /** Any filter besides sorting and search. */
  readonly hasFilters = computed(
    () => this.segments().length > 0 || !!this.period() || this.hasRatingFilter(),
  );

  /** The whole collection ("Complete"): no category, flag or period. Shows the world map. */
  readonly isComplete = computed(() => this.segments().length === 0 && !this.period());

  // Links

  /** The query params a link with this behavior leads to. */
  targetParams(behavior: FilterBehavior, params: Partial<AlbumFilter>): Params {
    return targetParams(behavior, params, this.params());
  }

  /** The URL a link with this behavior leads to (for href, middle click, new tab). */
  urlFor(behavior: FilterBehavior, params: Partial<AlbumFilter>): string {
    return this.router.serializeUrl(
      this.router.createUrlTree([], {
        relativeTo: this.route,
        queryParams: this.targetParams(behavior, params),
      }),
    );
  }

  /** Applies filters the way links in `context` do (see LINK_BEHAVIOR). */
  follow(
    context: LinkContext,
    params: Partial<AlbumFilter>,
    options: { replaceUrl?: boolean } = {},
  ): Promise<boolean> {
    return this.apply(LINK_BEHAVIOR[context], params, options);
  }

  apply(
    behavior: FilterBehavior,
    params: Partial<AlbumFilter>,
    options: { replaceUrl?: boolean } = {},
  ): Promise<boolean> {
    return this.navigate(this.targetParams(behavior, params), options.replaceUrl);
  }

  // Filter chip

  addFlag(key: FlagKey): void {
    this.merge({ [key]: true });
  }

  /** Flips a segment between "only" and "everything but", if it can be negated. */
  toggleSegment(segment: FilterSegment): void {
    if (!segment.negatable) return;
    if (segment.kind === 'flag') {
      this.merge({ [segment.key]: segment.negated });
    }
    // Categories: send the negated value here once the backend supports it.
  }

  /** Removes a segment; if it was the primary one, the next category takes over. */
  removeSegment(segment: FilterSegment): void {
    this.merge({ [segment.key]: undefined });
  }

  // Period chip

  stepPeriod(direction: -1 | 1): void {
    const period = this.period();
    const value = direction < 0 ? this.previousPeriod() : this.nextPeriod();
    if (period && value !== undefined) {
      this.merge({ [period.key]: value });
    }
  }

  /** Shows this year or decade instead of the current one; the other filters stay. */
  setPeriod(period: Period): void {
    this.merge({ [period.key]: period.value });
  }

  clearPeriod(): void {
    this.merge({ releaseYear: undefined, decade: undefined });
  }

  // Sort chip

  /** Switches the sort field. Text fields start ascending, everything else descending. */
  setSortBy(sortBy: SortOptions): void {
    if (this.filter().sortBy === sortBy && this.hasExplicitSort()) {
      return;
    }
    this.merge({ sortBy, sortDir: ASCENDING_BY_DEFAULT.has(sortBy) ? 'asc' : 'desc' });
  }

  /** Flips only the sort direction and keeps the sort field. */
  toggleSortDir(): void {
    const { sortBy, sortDir } = this.filter();
    this.merge({ sortBy, sortDir: sortDir === 'asc' ? 'desc' : 'asc' });
  }

  // Rating chip

  /** Sets the one active rating filter; the other two rating params are cleared. */
  setRatingFilter(type: RatingFilterType, value: number): void {
    this.merge({
      rating: undefined,
      ratingMax: undefined,
      ratingMin: undefined,
      [RATING_PARAM[type]]: value,
    });
  }

  clearRatingFilter(): void {
    this.merge({ rating: undefined, ratingMax: undefined, ratingMin: undefined });
  }

  // Search

  setSearch(search: string): void {
    this.merge({ search: search || undefined });
  }

  /** Adds a filter picked under the search field and clears the search text. */
  applySuggestion(suggestion: Pick<SearchSuggestion, 'key' | 'value'>): void {
    this.merge({ [suggestion.key]: suggestion.value, search: undefined });
  }

  /** Keeps only the search term and drops every filter. */
  searchEverywhere(): void {
    this.navigate({ search: this.filter().search });
  }

  // Decades in the info boxes

  toggleDecade(decade: number): void {
    this.apply(
      'add',
      this.filter().decade === decade ? { decade: undefined } : { decade },
    );
  }

  private merge(params: Partial<AlbumFilter>): void {
    this.apply('add', params);
  }

  private navigate(queryParams: Params, replaceUrl = false): Promise<boolean> {
    return this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl });
  }
}
