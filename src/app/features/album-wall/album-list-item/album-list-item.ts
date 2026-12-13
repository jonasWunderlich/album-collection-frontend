import { Component, computed, input } from '@angular/core';
import { Album } from '../../../api';
import { artistsOf } from '../../../shared/album-links';
import { FilterLinkList } from '../../filter/filter-link-list/filter-link-list';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { AlbumTileCover } from '../album-tile-cover/album-tile-cover';

@Component({
  selector: 'app-album-list-item',
  imports: [AlbumTileCover, FilterLink, FilterLinkList],
  templateUrl: './album-list-item.html',
  styleUrl: './album-list-item.scss',
})
export class AlbumListItem {
  readonly album = input.required<Album>();
  /** The album artists, or the artist when there are none. */
  protected readonly artists = computed(() => artistsOf(this.album()));
  readonly lowPriority = input(true);
}
