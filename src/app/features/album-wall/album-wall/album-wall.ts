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
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Album, AlbumsService, PagedResponseAlbum } from '../../../api';
import { CURRENT_YEAR } from '../../../shared/dates';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { ControlsRow } from '../../filter/controls-row/controls-row';
import { Nav } from '../../nav/nav/nav';
import { AlbumArtistSummary } from '../../summary/album-artist-summary/album-artist-summary';
import {
  CategorySummary,
  isCategoryKind,
} from '../../summary/category-summary/category-summary';
import { PeriodSummary } from '../../summary/period-summary/period-summary';
import { PublisherSummary } from '../../summary/publisher-summary/publisher-summary';
import { WorldSummary } from '../../summary/world-summary/world-summary';
import { AlbumListItem } from '../album-list-item/album-list-item';
import { AlbumTile } from '../album-tile/album-tile';
import { ViewControls } from '../view-controls/view-controls';
import { WallView } from '../wall-view';

/** Load the next page when the end of the list is this close (px) below the screen. */
const SCROLL_THRESHOLD = 500;

@Component({
  selector: 'app-album-wall',
  imports: [
    AlbumArtistSummary,
    AlbumTile,
    ControlsRow,
    Nav,
    PeriodSummary,
    PublisherSummary,
    CategorySummary,
    WorldSummary,
    ViewControls,
    AlbumListItem,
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

  /** Index of the page being shown last. Starts at 0 again whenever the filters change. */
  private readonly page = linkedSignal({
    source: this.filterParams,
    computation: () => 0,
  });

  /** The current page, loaded from the backend. Aborts outdated requests by itself. */
  private readonly pageResource = rxResource({
    params: () =>
      this.initialised()
        ? { ...this.filterParams(), page: this.page(), size: this.pageSize }
        : undefined,
    stream: ({ params: p }) =>
      this.albumsService.albumsGet(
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
        p.page,
        p.publisher,
        p.rating,
        p.ratingMax,
        p.ratingMin,
        p.reissue,
        p.releaseDateFrom,
        p.releaseDateTo,
        p.releaseYear,
        p.search,
        p.size,
        p.sortBy,
        p.sortDir,
        p.style,
        p.tino,
        p.title,
        p.wire,
        p.wishlist,
      ),
  });

  /** All albums loaded so far for the current filters (page 0 … page). */
  readonly albums = linkedSignal<
    { page: number; response?: PagedResponseAlbum },
    Album[]
  >({
    source: () => ({
      page: this.page(),
      response: this.pageResource.hasValue() ? this.pageResource.value() : undefined,
    }),
    computation: ({ page, response }, previous) => {
      const loadedBefore = page === 0 ? [] : (previous?.value ?? []);
      if (!response || response === previous?.source.response) {
        return loadedBefore;
      }
      return [...loadedBefore, ...(response.content ?? [])];
    },
  });

  readonly isLoading = this.pageResource.isLoading;

  /**
   * The info box above the tiles: the first filter, a category (artist, label, genre, …) or a
   * year or decade, whichever was set first, or the world map while no filter is set.
   */
  readonly period = this.albumFilterService.primaryPeriod;
  private readonly primaryCategory = computed(() =>
    this.period() ? undefined : this.albumFilterService.primaryCategory(),
  );
  readonly artistBox = computed(() =>
    this.primaryCategory()?.key === 'albumArtist'
      ? this.primaryCategory()!.value
      : undefined,
  );
  readonly publisherBox = computed(() =>
    this.primaryCategory()?.key === 'publisher'
      ? this.primaryCategory()!.value
      : undefined,
  );
  readonly categoryBox = computed(() => {
    const category = this.primaryCategory();
    return category && isCategoryKind(category.key)
      ? { kind: category.key, name: category.value }
      : undefined;
  });
  readonly showWorld = this.albumFilterService.isComplete;

  readonly isLastPage = computed(() => {
    if (!this.pageResource.hasValue()) {
      return false;
    }
    const response = this.pageResource.value();
    const totalPages = response.totalPages ?? 0;
    const currentPage = response.page ?? this.page();
    return totalPages > 0
      ? currentPage >= totalPages - 1
      : (response.content?.length ?? 0) < this.pageSize;
  });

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
      const error = this.pageResource.error();
      if (error) {
        console.error('Error fetching albums:', error);
      }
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
        { rootMargin: `0px 0px ${SCROLL_THRESHOLD}px 0px` },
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
    if (top - window.innerHeight <= SCROLL_THRESHOLD) {
      this.loadMore();
    }
  }

  private loadMore(): void {
    if (this.isLoading() || this.isLastPage()) {
      return;
    }
    if (this.pageResource.status() === 'error') {
      this.pageResource.reload(); // retry the page that failed
    } else if (this.pageResource.hasValue()) {
      this.page.update(page => page + 1);
    }
  }
}
