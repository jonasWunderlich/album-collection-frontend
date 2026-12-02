import { Component, input } from '@angular/core';
import { Album } from '../../../backend';
import { FilterLink } from '../../filter/filter-link/filter-link';

@Component({
  selector: 'app-album-tile-overlay',
  imports: [FilterLink],
  templateUrl: './album-tile-overlay.html',
  styleUrl: './album-tile-overlay.scss',
})
export class AlbumTileOverlay {
  readonly album = input.required<Album>();
}
