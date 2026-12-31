import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Album } from '../../../api';
import { AlbumDetailLoader, PREFETCH_DELAY_MS } from '../../../shared/album-detail-query';
import { ratingLabel } from '../../../shared/rating-label';
import { thumbHashPreview } from '../../../shared/thumbhash';
import { AlbumActions } from '../../queue/album-actions/album-actions';
import { AlbumLibrary } from '../../queue/album-library';
import { AlbumTileCover } from '../album-tile-cover/album-tile-cover';
import { AlbumTileOverlay } from '../album-tile-overlay/album-tile-overlay';

@Component({
  selector: 'app-album-tile',
  templateUrl: './album-tile.html',
  styleUrl: './album-tile.scss',
  imports: [AlbumActions, AlbumTileCover, AlbumTileOverlay],
  host: {
    '[class.details-open]': 'detailsOpen()',
    '[style.background-color]': 'preview()?.color ?? null',
    '[style.background-image]': 'preview() ? "url(" + preview()!.url + ")" : null',
  },
})
export class AlbumTile {
  private readonly detailLoader = inject(AlbumDetailLoader);
  private prefetchTimer?: ReturnType<typeof setTimeout>;
  private readonly library = inject(AlbumLibrary);
  readonly album = input.required<Album>();
  readonly lowPriority = input(true);
  readonly showInfos = input(true);
  /** Its details are open below the row. */
  readonly detailsOpen = input(false);
  /** Click on the tile: open or close the album details below its row. */
  readonly toggleAlbumDetails = output<void>();

  /**
   * The ThumbHash preview also sits on the tile itself: off screen the tile skips painting its
   * content (content-visibility), and phones scroll it in before the content is painted. The
   * tile's own background is painted right away, so it shows the preview instead of the green.
   */
  protected readonly preview = computed(() =>
    this.album().urlCover ? thumbHashPreview(this.album()) : undefined,
  );
  protected readonly ratingLabel = ratingLabel;
  /** The mouse is on the tile: the buttons for queue and saving show (only built then). */
  protected readonly hovered = signal(false);
  protected readonly saved = computed(() => this.library.isSaved(this.album().key));

  /** A click on the tile (not on a link inside) opens or closes the album details. */
  onClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    this.toggleAlbumDetails.emit();
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.prefetchTimer));
  }

  /**
   * A mouse resting on the tile loads the album's details in advance, so they are often
   * there by the time of the click. Not for touch: scrolling would load every tile.
   */
  onPointerEnter(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    this.hovered.set(true);
    clearTimeout(this.prefetchTimer);
    const key = this.album().key;
    this.prefetchTimer = setTimeout(
      () => this.detailLoader.prefetch(key),
      PREFETCH_DELAY_MS,
    );
  }

  onPointerLeave(): void {
    this.hovered.set(false);
    clearTimeout(this.prefetchTimer);
  }
}
