import { Location } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Album, AlbumApi, PagedResponseAlbum } from '../../../backend';
import { CURRENT_YEAR } from '../../../shared/dates';
import { ScrollTopButton } from '../../../ui/scroll-top-button/scroll-top-button';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { ControlsRow } from '../../filter/controls-row/controls-row';
import { Nav } from '../../nav/nav/nav';
import { AlbumArtistSummary } from '../../summary/album-artist-summary/album-artist-summary';
import { CategorySummary } from '../../summary/category-summary/category-summary';
import { PublisherSummary } from '../../summary/publisher-summary/publisher-summary';
import { WorldSummary } from '../../summary/world-summary/world-summary';
import { AlbumListItem } from '../album-list-item/album-list-item';
import { AlbumTile } from '../album-tile/album-tile';

/** Load the next page when the user is this close (px) to the end of the page. */
const SCROLL_THRESHOLD = 500;

@Component({
  selector: 'app-album-wall',
  imports: [
    AlbumArtistSummary,
    AlbumTile,
    ControlsRow,
    Nav,
    PublisherSummary,
    CategorySummary,
    WorldSummary,
    ScrollTopButton,
    AlbumListItem,
  ],
  templateUrl: './album-wall.html',
  styleUrl: './album-wall.scss',
  host: {
    '(document:keydown)': 'onKeydown($event)',
    '(window:scroll)': 'loadMoreIfNearBottom()',
  },
})
export class AlbumWall {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly albumFilterService = inject(AlbumFilterService);
  private readonly albumApi = inject(AlbumApi);

  readonly pageSize = 40;
  readonly showList = signal(false);
  readonly showInfos = signal(false);

  /** False until the default filters have been put into an empty URL. */
  private readonly initialised = signal(false);
  private readonly filterParams = this.albumFilterService.parsedQueryParams;

  /** Index of the page being shown last. Starts at 0 again whenever the filters change. */
  private readonly page = linkedSignal({
    source: this.filterParams,
    computation: () => 0,
  });

  /** The current page, loaded from the backend. Aborts outdated requests by itself. */
  private readonly pageResource = this.albumApi.albums(() =>
    this.initialised()
      ? { ...this.filterParams(), page: this.page(), size: this.pageSize }
      : undefined,
  );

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

  /** Set while the wall shows one album artist; the summary above the tiles loads its details. */
  readonly albumArtistFilter = computed(() => this.filterParams().albumArtist);

  /** Set while the wall shows one label; the summary above the tiles loads its details. */
  readonly publisherFilter = computed(() => this.filterParams().publisher);

  /** Genre, style, city and country get a summary of their own above the tiles. */
  readonly genreFilter = computed(() => this.filterParams().genre);
  readonly styleFilter = computed(() => this.filterParams().style);
  readonly cityFilter = computed(() => this.filterParams().city);
  readonly countryFilter = computed(() => this.filterParams().country);

  /**
   * The unfiltered wall (titled "Complete" in the nav, same conditions) shows the collection
   * on a globe above the tiles.
   */
  readonly showWorld = computed(() => {
    const filter = this.filterParams();
    return (
      filter.albumArtist === undefined &&
      filter.publisher === undefined &&
      filter.genre === undefined &&
      filter.style === undefined &&
      filter.country === undefined &&
      filter.city === undefined &&
      filter.releaseYear === undefined &&
      filter.decade === undefined &&
      filter.owned === undefined &&
      filter.favorite === undefined &&
      filter.wishlist === undefined
    );
  });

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
    if (Object.keys(this.route.snapshot.queryParams).length === 0) {
      this.router
        .navigate([], {
          relativeTo: this.route,
          queryParams: {
            releaseYear: CURRENT_YEAR,
            sortBy: 'addedDate',
            sortDir: 'desc',
          },
          replaceUrl: true,
        })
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

    // After each render: if the albums don't fill the screen yet, load the next page.
    afterRenderEffect(() => {
      this.albums();
      untracked(() => this.loadMoreIfNearBottom());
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
      this.showInfos.update(show => !show);
    } else if (event.key === 'l' || event.key === 'L') {
      event.preventDefault();
      this.showList.update(show => !show);
    }
  }

  protected loadMoreIfNearBottom(): void {
    const scrollPosition = window.innerHeight + window.scrollY;
    const documentHeight = document.documentElement.scrollHeight;
    if (documentHeight - scrollPosition <= SCROLL_THRESHOLD) {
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
