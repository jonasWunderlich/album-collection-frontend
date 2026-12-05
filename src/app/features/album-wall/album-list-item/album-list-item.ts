import { Component, input } from '@angular/core';
import { Album } from '../../../api';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { AlbumTileCover } from '../album-tile-cover/album-tile-cover';

@Component({
  selector: 'app-album-list-item',
  imports: [AlbumTileCover, FilterLink],
  templateUrl: './album-list-item.html',
  styleUrl: './album-list-item.scss',
})
export class AlbumListItem {
  readonly album = input.required<Album>();
  readonly lowPriority = input(true);
}
