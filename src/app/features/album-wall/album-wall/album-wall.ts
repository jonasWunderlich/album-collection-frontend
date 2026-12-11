import { Location } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { injectInfiniteQuery } from '@tanstack/angular-query';
import { Observable } from 'rxjs';
import { Album, AlbumsService, PagedResponseAlbum } from '../../../api';
import { CURRENT_YEAR } from '../../../shared/dates';
import { loadState, request } from '../../../shared/query';
import { LoadError } from '../../../ui/load-error/load-error';
import { SmoothHeight } from '../../../ui/smooth-height/smooth-height';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { ControlsRow } from '../../filter/controls-row/controls-row';
import { AlbumFilter } from '../../filter/types';
import { Nav } from '../../nav/nav/nav';
import { CategorySummary } from '../../summary/category-summary/category-summary';
import { EntitySummary } from '../../summary/entity-summary/entity-summary';
import { PeriodSummary } from '../../summary/period-summary/period-summary';
import { isCategoryKind, isEntityKind } from '../../summary/summary-kind';
import { WorldSummary } from '../../summary/world-summary/world-summary';
import { AlbumDetails } from '../album-details/album-details';
import { AlbumListItem } from '../album-list-item/album-list-item';
import { AlbumTile } from '../album-tile/album-tile';
import { columnCount, neighbourIndex, wallCells } from '../details-row';
import { ViewControls } from '../view-controls/view-controls';
import { WallView } from '../wall-view';

/**
 * Load the next page while the end of the list is still this many screen heights below the
 * screen, so a page is there before scrolling reaches it (no pause at the end of the list).
 */
const SCREENS_AHEAD = 3;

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

@Component({
  selector: 'app-album-wall',
  imports: [
    EntitySummary,
    AlbumTile,
    AlbumDetails,
    ControlsRow,
    Nav,
    PeriodSummary,
    CategorySummary,
    WorldSummary,
    ViewControls,
    AlbumListItem,
    LoadError,
    SmoothHeight,
  ],
  templateUrl: './album-wall.html',
  styleUrl: './album-wall.scss',
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class AlbumWall {
  private readonly location = inject(Location);
  private readonly albumFilterService = inject(AlbumFilterService);
  private readonly albumsService = inject(AlbumsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSize = 40;
  readonly view = inject(WallView);

  /** Empty element after the last tile; reaching it loads the next page. */
  private readonly endOfList = viewChild.required<ElementRef<HTMLElement>>('endOfList');

  /** False until the default filters have been put into an empty URL. */
  private readonly initialised = signal(false);
  private readonly filterParams = this.albumFilterService.filter;

  /**
   * The pages loaded so far for the current filters, cached per filter combination. Coming
   * back to filters seen before (browser "back") shows all their pages at once, without a
   * request, so the router can restore the scroll position.
   */
  private readonly albumsQuery = injectInfiniteQuery(() => ({
    queryKey: ['albums', this.filterParams()] as const,
    enabled: this.initialised(),
    initialPageParam: 0,
    queryFn: ({ queryKey: [, filter], pageParam, signal }) =>
      request(this.loadPage(filter, pageParam), signal),
    getNextPageParam: (last: PagedResponseAlbum, _all: unknown, lastPage: number) =>
      isLastPage(last, lastPage, this.pageSize) ? undefined : lastPage + 1,
  }));

  /** All albums loaded so far for the current filters. */
  readonly albums = computed(
    () => this.albumsQuery.data()?.pages.flatMap(page => page.content ?? []) ?? [],
  );

  /** All pages of the current filters are loaded. */
  readonly isLastPage = computed(
    () => this.albumsQuery.isSuccess() && !this.albumsQuery.hasNextPage(),
  );

  /** The first page failed (backend down, timeout, 5xx) or the next one did; not for a 404. */
  readonly failed = loadState(this.albumsQuery).failed;

  /**
   * The first page or the next one is on its way, also again after "Nochmal versuchen" (not a
   * quiet refresh of cached pages).
   */
  readonly isLoading = computed(
    () =>
      this.albumsQuery.isLoading() ||
      this.albumsQuery.isFetchingNextPage() ||
      (this.albumsQuery.isError() && this.albumsQuery.isFetching()),
  );

  /**
   * The info box above the tiles: the first filter, a category (artist, label, genre, …) or a
   * year or decade, whichever was set first, or the world map while no filter is set.
   */
  readonly period = this.albumFilterService.primaryPeriod;
  private readonly primaryCategory = computed(() =>
    this.period() ? undefined : this.albumFilterService.primaryCategory(),
  );
  readonly entityBox = computed(() => {
    const category = this.primaryCategory();
    return category && isEntityKind(category.key)
      ? { kind: category.key, name: category.value }
      : undefined;
  });
  readonly categoryBox = computed(() => {
    const category = this.primaryCategory();
    return category && isCategoryKind(category.key)
      ? { kind: category.key, name: category.value }
      : undefined;
  });
  /** Not before an empty URL got its default filters, which would load the world for nothing. */
  readonly showWorld = computed(
    () => this.initialised() && this.albumFilterService.isComplete(),
  );

  /**
   * The album whose details are open below its row (Cmd/Ctrl-click on a tile, hidden for now),
   * by its cover, which also identifies the tiles. Only in the tile view.
   */
  private readonly openCover = signal<string | undefined>(undefined);
  /** Measured columns of the grid, to find the end of the open tile's row. */
  private readonly columns = signal(1);
  private readonly grid = viewChild<ElementRef<HTMLElement>>('grid');

  readonly openIndex = computed(() => {
    const cover = this.openCover();
    return cover === undefined || this.view.list()
      ? -1
      : this.albums().findIndex(album => album.urlCover === cover);
  });

  /** The tiles, with the open details after the last tile of the open album's row. */
  readonly cells = computed(() =>
    wallCells(
      this.albums(),
      this.openIndex(),
      this.columns(),
      this.showBackButton() ? 1 : 0,
    ),
  );

  readonly showBackButton = computed(
    () =>
      window.history.length > 1 &&
      !this.filterParams().releaseYear &&
      !this.filterParams().decade &&
      this.albums().length > 0,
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
      const error = this.albumsQuery.error();
      if (error) {
        console.error('Error fetching albums:', error);
      }
    });

    // Other filters, other albums: the details close.
    effect(() => {
      this.filterParams();
      untracked(() => this.closeAlbumDetails());
    });

    // Columns of the tile grid, measured whenever its width changes.
    effect(onCleanup => {
      const grid = this.grid()?.nativeElement;
      if (!grid || typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() =>
        this.columns.set(columnCount(getComputedStyle(grid).gridTemplateColumns)),
      );
      observer.observe(grid);
      onCleanup(() => observer.disconnect());
    });

    // Scrolling: the browser reports when the end of the list comes near the screen,
    // instead of measuring the page on every scroll event.
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        return;
      }
      const observer = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            this.loadMore();
          }
        },
        { rootMargin: `0px 0px ${SCREENS_AHEAD * 100}% 0px` },
      );
      observer.observe(this.endOfList().nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });

    // After a page has been rendered: the observer only reports changes, so if the end of
    // the list is still near the screen (the albums don't fill it yet), load the next page.
    afterRenderEffect(() => {
      this.albums();
      untracked(() => this.loadMoreIfEndInView());
    });
  }

  toggleAlbumDetails(album: Album): void {
    this.openCover.update(cover =>
      cover === album.urlCover ? undefined : album.urlCover,
    );
  }

  closeAlbumDetails(): void {
    this.openCover.set(undefined);
  }

  /** "Nochmal versuchen": asks again for the page that failed, the first or the next one. */
  retry(): void {
    const query = this.albumsQuery;
    if (query.isFetchNextPageError()) {
      query.fetchNextPage();
    } else {
      query.refetch();
    }
  }

  goBack(): void {
    this.location.back();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable
    ) {
      return;
    }
    if (this.openIndex() >= 0 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closeAlbumDetails();
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const albums = this.albums();
        const next = neighbourIndex(
          this.openIndex(),
          albums.length,
          event.key === 'ArrowRight' ? 1 : -1,
        );
        if (next >= 0) {
          event.preventDefault();
          this.openCover.set(albums[next].urlCover);
        }
        return;
      }
    }
    if (event.key === 'i' || event.key === 'I') {
      event.preventDefault();
      this.view.toggleInfos();
    } else if (event.key === 'l' || event.key === 'L') {
      event.preventDefault();
      this.view.toggleList();
    } else if (event.key === 'b' || event.key === 'B') {
      event.preventDefault();
      this.view.toggleBoxes();
    }
  }

  private loadMoreIfEndInView(): void {
    const top = this.endOfList().nativeElement.getBoundingClientRect().top;
    if (top <= (SCREENS_AHEAD + 1) * window.innerHeight) {
      this.loadMore();
    }
  }

  private loadMore(): void {
    const query = this.albumsQuery;
    // After a failed page only "Nochmal versuchen" asks again: scrolling must not keep
    // hammering a backend that is down.
    if (query.isFetching() || !query.isSuccess() || this.isLastPage()) {
      return;
    }
    query.fetchNextPage();
  }

  private loadPage(p: AlbumFilter, page: number): Observable<PagedResponseAlbum> {
    return this.albumsService.albumsGet(
      p.addedDateFrom,
      p.addedDateTo,
      p.albumArtist,
      p.artist,
      p.city,
      p.country,
      p.decade,
      p.fan,
      p.favorite,
      p.genre,
      p.hasVideo,
      undefined, // lastPlayedDateFrom
      undefined, // lastPlayedDateTo
      p.owned,
      page,
      p.publisher,
      p.rating,
      p.ratingMax,
      p.ratingMin,
      p.reissue,
      p.releaseDateFrom,
      p.releaseDateTo,
      p.releaseYear,
      p.search,
      this.pageSize,
      p.sortBy,
      p.sortDir,
      p.style,
      p.tino,
      p.title,
      p.wire,
      p.wishlist,
    );
  }
}
