import { Location } from '@angular/common';
import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Album } from '../../../api';
import { prefersReducedMotion } from '../../../shared/media-query';
import { InfiniteScroll } from '../../../ui/infinite-scroll/infinite-scroll';
import { LoadError } from '../../../ui/load-error/load-error';
import { SmoothHeight } from '../../../ui/smooth-height/smooth-height';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { ControlsRow } from '../../filter/controls-row/controls-row';
import { Nav } from '../../nav/nav/nav';
import { CategorySummary } from '../../summary/category-summary/category-summary';
import { EntitySummary } from '../../summary/entity-summary/entity-summary';
import { PeriodSummary } from '../../summary/period-summary/period-summary';
import { isCategoryKind, isEntityKind } from '../../summary/summary-kind';
import { WorldSummary } from '../../summary/world-summary/world-summary';
import { AlbumDetails } from '../album-details/album-details';
import { AlbumListItem } from '../album-list-item/album-list-item';
import { AlbumTile } from '../album-tile/album-tile';
import { AlbumWallStore } from '../album-wall-store';
import { columnCount, neighbourIndex, wallCells } from '../details-row';
import { ViewControls } from '../view-controls/view-controls';
import { WallView } from '../wall-view';

/**
 * The album wall: info box, filter bar and the albums as tiles or list, loaded page by page
 * (AlbumWallStore) while scrolling. A click on a tile opens its details below its row.
 */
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
    InfiniteScroll,
  ],
  providers: [AlbumWallStore],
  templateUrl: './album-wall.html',
  styleUrl: './album-wall.scss',
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class AlbumWall {
  private readonly location = inject(Location);
  private readonly albumFilterService = inject(AlbumFilterService);
  private readonly store = inject(AlbumWallStore);

  readonly pageSize = this.store.pageSize;
  readonly view = inject(WallView);

  private readonly filterParams = this.albumFilterService.filter;

  readonly albums = this.store.albums;
  readonly failed = this.store.failed;
  readonly isLoading = this.store.isLoading;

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
    () => this.store.ready() && this.albumFilterService.isComplete(),
  );

  /**
   * The album whose details are open below its row (a click on its tile),
   * by its cover, which also identifies the tiles. Only in the tile view.
   */
  private readonly openCover = signal<string | undefined>(undefined);
  /** Measured columns of the grid, to find the end of the open tile's row. */
  private readonly columns = signal(1);
  private readonly grid = viewChild<ElementRef<HTMLElement>>('grid');
  private readonly listItems = viewChildren(AlbumListItem);

  readonly openIndex = computed(() => {
    const cover = this.openCover();
    return cover === undefined
      ? -1
      : this.albums().findIndex(album => album.urlCover === cover);
  });

  /** The tiles, with the open details after the last tile of the open album's row. */
  readonly cells = computed(() =>
    wallCells(
      this.albums(),
      this.view.list() ? -1 : this.openIndex(),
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
  }

  toggleAlbumDetails(album: Album): void {
    if (this.openCover() === album.urlCover) {
      this.closeAlbumDetails();
    } else {
      this.openAlbumDetails(album);
    }
  }

  private openAlbumDetails(album: Album): void {
    if (this.view.list()) this.scrollRowToTop(album);
    this.openCover.set(album.urlCover);
  }

  /**
   * List: the clicked row goes to the top of the window, its details fold out below it. Details
   * still open above it fold in at the same time, so the row ends up higher by their height.
   */
  private scrollRowToTop(album: Album): void {
    const row = this.listItems().find(item => item.album().urlCover === album.urlCover);
    const rowEl = row?.element.nativeElement;
    if (!rowEl || typeof window === 'undefined') return;
    const rowTop = rowEl.getBoundingClientRect().top;
    const open = rowEl.parentElement?.querySelector('app-album-details');
    const openRect = open?.getBoundingClientRect();
    const shift = openRect && openRect.top < rowTop ? openRect.height + 6 : 0;
    const gap = 12;
    window.scrollTo({
      top: window.scrollY + rowTop - shift - gap,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  closeAlbumDetails(): void {
    this.openCover.set(undefined);
  }

  /** "Nochmal versuchen": asks again for the page that failed, the first or the next one. */
  retry(): void {
    this.store.retry();
  }

  /** The end of the list comes near: the next page. */
  loadMore(): void {
    this.store.loadMore();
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
          this.openAlbumDetails(albums[next]);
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
}
