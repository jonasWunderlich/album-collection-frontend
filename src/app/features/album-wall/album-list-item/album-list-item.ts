import { Component, input } from '@angular/core';
import { Album } from '../../../backend';
import { AlbumTileFilterLink } from '../../filter/album-tile-filter-link/album-tile-filter-link';
import { AlbumTileCover } from '../album-tile-cover/album-tile-cover';

@Component({
  selector: 'app-album-list-item',
  imports: [AlbumTileCover, AlbumTileFilterLink],
  templateUrl: './album-list-item.html',
  styleUrl: './album-list-item.scss',
})
export class AlbumListItem {
  readonly album = input.required<Album>();
  readonly lazy = input(true);
}
