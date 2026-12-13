import { Component, computed, input } from '@angular/core';
import { Album } from '../../../api';
import { artistsOf } from '../../../shared/album-links';
import { FilterLinkList } from '../../filter/filter-link-list/filter-link-list';
import { FilterLink } from '../../filter/filter-link/filter-link';

@Component({
  selector: 'app-album-tile-overlay',
  imports: [FilterLink, FilterLinkList],
  templateUrl: './album-tile-overlay.html',
  styleUrl: './album-tile-overlay.scss',
})
export class AlbumTileOverlay {
  readonly album = input.required<Album>();
  /** The album artists, or the artist when there are none. */
  protected readonly artists = computed(() => artistsOf(this.album()));
}
