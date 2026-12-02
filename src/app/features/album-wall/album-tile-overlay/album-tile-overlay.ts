import { Component, input } from '@angular/core';
import { Album } from '../../../backend';
import { AlbumTileFilterLink } from '../../filter/album-tile-filter-link/album-tile-filter-link';

@Component({
  selector: 'app-album-tile-overlay',
  imports: [AlbumTileFilterLink],
  templateUrl: './album-tile-overlay.html',
  styleUrl: './album-tile-overlay.scss',
})
export class AlbumTileOverlay {
  readonly album = input.required<Album>();
}
