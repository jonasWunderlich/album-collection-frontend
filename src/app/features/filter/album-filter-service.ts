import { computed, inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Params, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { CURRENT_DECADE, CURRENT_YEAR } from '../../shared/dates';
import { parseFilter, parseSegments, reorderContent, targetParams } from './filter-query';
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

  /**
   * The raw query params, in URL order. Read from the URL after every navigation, because
   * `ActivatedRoute.queryParams` skips a change that only reorders the params (and the order
   * decides which filter owns the info box).
   */
  readonly params = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(() => this.urlParams()),
    ),
    { initialValue: this.urlParams() },
  );

  /** All filters, typed. */
  readonly filter = computed(() => parseFilter(this.params()));

  /** All filter segments as the filter bar shows them: content filters first, then flags. */
  readonly segments = computed<FilterSegment[]>(() => parseSegments(this.params()));

  /** Year/decade and categories in their order; the first one owns the info box. */
  readonly contentSegments = computed(() =>
    this.segments().filter(s => s.kind !== 'flag'),
  );

  /** Yes/no filters; they always sit at the end of the bar. */
  readonly flagSegments = computed(() => this.segments().filter(s => s.kind === 'flag'));

  /** The first content filter when it is a category; the info box above the wall shows it. */
  readonly primaryCategory = computed(() => {
    const first = this.contentSegments()[0];
    return first?.kind === 'category'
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
   * The year or decade when it is the first content filter, otherwise undefined. Like the
   * first category it owns the info box; the filters after it only narrow the wall.
   */
  readonly primaryPeriod = computed(() =>
    this.contentSegments()[0]?.kind === 'period' ? this.period() : undefined,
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
    () => this.segments().length > 0 || this.hasRatingFilter(),
  );

  /** The whole collection ("Complete"): no category, flag or period. Shows the world map. */
  readonly isComplete = computed(() => this.segments().length === 0);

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

  // Filter bar

  /** Puts the content filters (year/decade, categories) in this order; the first one leads. */
  reorderContent(keys: string[]): Promise<boolean> {
    return this.navigate(reorderContent(this.params(), keys));
  }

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

  /** Removes a segment; if it was the primary one, the next content filter takes over. */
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

  private urlParams(): Params {
    return this.router.parseUrl(this.router.url).queryParams;
  }

  private navigate(queryParams: Params, replaceUrl = false): Promise<boolean> {
    return this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl });
  }
}
