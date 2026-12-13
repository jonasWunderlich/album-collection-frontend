import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { injectInfiniteQuery } from '@tanstack/angular-query';
import { AlbumsService, PagedResponseAlbum } from '../../api';
import { CURRENT_YEAR } from '../../shared/dates';
import { loadState, request } from '../../shared/query';
import { AlbumFilterService } from '../filter/album-filter-service';

function isLastPage(
  response: PagedResponseAlbum,
  page: number,
  pageSize: number,
): boolean {
  const totalPages = response.totalPages ?? 0;
  const currentPage = response.page ?? page;
  return totalPages > 0
    ? currentPage >= totalPages - 1
    : (response.content?.length ?? 0) < pageSize;
}

/**
 * The albums of the wall for the current filters, page by page: what the wall shows and how
 * it asks for more. Provided by AlbumWall, so it lives as long as the wall.
 *
 * The pages are cached per filter combination. Coming back to filters seen before (browser
 * "back") shows all their pages at once, without a request, so the router can restore the
 * scroll position.
 */
@Injectable()
export class AlbumWallStore {
  private readonly albumFilterService = inject(AlbumFilterService);
  private readonly albumsService = inject(AlbumsService);

  readonly pageSize = 40;

  /** False until the default filters have been put into an empty URL. */
  private readonly initialised = signal(false);
  readonly ready = this.initialised.asReadonly();

  private readonly query = injectInfiniteQuery(() => ({
    queryKey: ['albums', this.albumFilterService.filter()] as const,
    enabled: this.initialised(),
    initialPageParam: 0,
    queryFn: ({ queryKey: [, filter], pageParam, signal }) =>
      request(
        this.albumsService.albumsGet({ ...filter, page: pageParam, size: this.pageSize }),
        signal,
      ),
    getNextPageParam: (last: PagedResponseAlbum, _all: unknown, lastPage: number) =>
      isLastPage(last, lastPage, this.pageSize) ? undefined : lastPage + 1,
  }));

  /** All albums loaded so far for the current filters. */
  readonly albums = computed(
    () => this.query.data()?.pages.flatMap(page => page.content ?? []) ?? [],
  );

  /** All pages of the current filters are loaded. */
  readonly isLastPage = computed(
    () => this.query.isSuccess() && !this.query.hasNextPage(),
  );

  /** The first page failed (backend down, timeout, 5xx) or the next one did; not for a 404. */
  readonly failed = loadState(this.query).failed;

  /**
   * The first page or the next one is on its way, also again after "Nochmal versuchen" (not a
   * quiet refresh of cached pages).
   */
  readonly isLoading = computed(
    () =>
      this.query.isLoading() ||
      this.query.isFetchingNextPage() ||
      (this.query.isError() && this.query.isFetching()),
  );

  constructor() {
    // An empty URL opens "home": the current year, last played first.
    if (Object.keys(this.albumFilterService.params()).length === 0) {
      this.albumFilterService
        .follow('home', { releaseYear: CURRENT_YEAR }, { replaceUrl: true })
        .then(() => this.initialised.set(true));
    } else {
      this.initialised.set(true);
    }

    effect(() => {
      const error = this.query.error();
      if (error) {
        console.error('Error fetching albums:', error);
      }
    });
  }

  /** "Nochmal versuchen": asks again for the page that failed, the first or the next one. */
  retry(): void {
    if (this.query.isFetchNextPageError()) {
      this.query.fetchNextPage();
    } else {
      this.query.refetch();
    }
  }

  /** The next page, unless one is on its way, all are there or the last request failed. */
  loadMore(): void {
    // After a failed page only "Nochmal versuchen" asks again: scrolling must not keep
    // hammering a backend that is down.
    if (this.query.isFetching() || !this.query.isSuccess() || this.isLastPage()) {
      return;
    }
    this.query.fetchNextPage();
  }
}
