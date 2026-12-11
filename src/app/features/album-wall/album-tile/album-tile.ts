import { Component, computed, input, output, signal } from '@angular/core';
import { Album } from '../../../api';
import { ratingLabel } from '../../../shared/rating-label';
import { thumbHashPreview } from '../../../shared/thumbhash';
import { AlbumTileCover } from '../album-tile-cover/album-tile-cover';
import { AlbumTileOverlay } from '../album-tile-overlay/album-tile-overlay';

@Component({
  selector: 'app-album-tile',
  templateUrl: './album-tile.html',
  styleUrl: './album-tile.scss',
  imports: [AlbumTileCover, AlbumTileOverlay],
  host: {
    '[class.details-open]': 'detailsOpen()',
    '[style.background-color]': 'preview()?.color ?? null',
    '[style.background-image]': 'preview() ? "url(" + preview()!.url + ")" : null',
  },
})
export class AlbumTile {
  readonly album = input.required<Album>();
  readonly lowPriority = input(true);
  readonly showInfos = input(true);
  /** Its details are open below the row. */
  readonly detailsOpen = input(false);
  /** Click on the tile: open or close the album details below its row. */
  readonly toggleAlbumDetails = output<void>();

  readonly showDetails = signal(false);

  /**
   * The ThumbHash preview also sits on the tile itself: off screen the tile skips painting its
   * content (content-visibility), and phones scroll it in before the content is painted. The
   * tile's own background is painted right away, so it shows the preview instead of the green.
   */
  protected readonly preview = computed(() =>
    this.album().urlCover ? thumbHashPreview(this.album()) : undefined,
  );
  protected readonly ratingLabel = ratingLabel;

  /** A click on the tile (not on a link inside) opens or closes the album details. */
  onClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a')) return;
    this.toggleAlbumDetails.emit();
  }

  onMouseEnter(): void {
    this.showDetails.set(true);
  }

  onMouseLeave(): void {
    this.showDetails.set(false);
  }
}
