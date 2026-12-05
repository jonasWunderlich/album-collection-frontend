import { Component, input, signal } from '@angular/core';
import { Album } from '../../../api';
import { ratingLabel } from '../../../shared/rating-label';
import { AlbumTileCover } from '../album-tile-cover/album-tile-cover';
import { AlbumTileOverlay } from '../album-tile-overlay/album-tile-overlay';

@Component({
  selector: 'app-album-tile',
  templateUrl: './album-tile.html',
  styleUrl: './album-tile.scss',
  imports: [AlbumTileCover, AlbumTileOverlay],
})
export class AlbumTile {
  readonly album = input.required<Album>();
  readonly lowPriority = input(true);
  readonly showInfos = input(true);

  readonly showDetails = signal(false);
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
