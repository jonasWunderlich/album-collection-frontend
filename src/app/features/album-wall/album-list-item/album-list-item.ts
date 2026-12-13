import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { Album } from '../../../api';
import { AlbumDetailLoader, PREFETCH_DELAY_MS } from '../../../shared/album-detail-query';
import { artistsOf } from '../../../shared/album-links';
import { ratingLabel } from '../../../shared/rating-label';
import { FilterLinkList } from '../../filter/filter-link-list/filter-link-list';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { AlbumTileCover } from '../album-tile-cover/album-tile-cover';

/**
 * One album as a compact row of the list. A click on the row (not on a link inside) opens
 * or closes its details right below, like a click on a tile.
 */
@Component({
  selector: 'app-album-list-item',
  imports: [AlbumTileCover, FilterLink, FilterLinkList],
  templateUrl: './album-list-item.html',
  styleUrl: './album-list-item.scss',
  host: {
    '[class.details-open]': 'detailsOpen()',
  },
})
export class AlbumListItem {
  private readonly detailLoader = inject(AlbumDetailLoader);
  private prefetchTimer?: ReturnType<typeof setTimeout>;
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly album = input.required<Album>();
  readonly lowPriority = input(true);
  /** Its details are open right below. */
  readonly detailsOpen = input(false);
  readonly toggleAlbumDetails = output<void>();

  /** The album artists, or the artist when there are none. */
  protected readonly artists = computed(() => artistsOf(this.album()));
  protected readonly ratingLabel = ratingLabel;
  /**
   * Album, EP, Live, … Only the details have it so far; shown as soon as the list's albums
   * bring it too (backend).
   */
  protected readonly type = computed(
    () => (this.album() as Album & { type?: string }).type,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.prefetchTimer));
  }

  onClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a')) return;
    this.toggleAlbumDetails.emit();
  }

  onPointerEnter(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(this.prefetchTimer);
    const key = this.album().key;
    this.prefetchTimer = setTimeout(
      () => this.detailLoader.prefetch(key),
      PREFETCH_DELAY_MS,
    );
  }

  onPointerLeave(): void {
    clearTimeout(this.prefetchTimer);
  }
}
