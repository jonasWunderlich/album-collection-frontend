import { Component, computed, input, linkedSignal } from '@angular/core';
import { Album } from '../../../backend';

@Component({
  selector: 'app-album-tile-cover',
  imports: [],
  templateUrl: './album-tile-cover.html',
  styleUrl: './album-tile-cover.scss',
})
export class AlbumTileCover {
  readonly album = input.required<Album>();
  readonly lazy = input(true);

  /** Set when the cover fails to load; starts over for a different album. */
  readonly imageError = linkedSignal({ source: this.album, computation: () => false });

  readonly hasValidCover = computed(() => !!this.album().urlCover && !this.imageError());

  readonly googleImageSearchUrl = computed(() => {
    const album = this.album();
    const artists = album.albumArtist?.map(a => a.trim()).join(', ') ?? '';
    const searchQuery = `${artists} - ${album.title}`;
    return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(searchQuery)}`;
  });
}
