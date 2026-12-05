import { Component, computed, input, signal } from '@angular/core';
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
    '[style.background-color]': 'preview()?.color ?? null',
    '[style.background-image]': 'preview() ? "url(" + preview()!.url + ")" : null',
  },
})
export class AlbumTile {
  readonly album = input.required<Album>();
  readonly lowPriority = input(true);
  readonly showInfos = input(true);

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

  toggleDetails(): void {
    this.showDetails.update(visible => !visible);
  }

  onMouseEnter(): void {
    this.showDetails.set(true);
  }

  onMouseLeave(): void {
    this.showDetails.set(false);
  }
}
