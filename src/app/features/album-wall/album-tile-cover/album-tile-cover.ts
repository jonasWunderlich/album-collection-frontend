import { Component, computed, input, linkedSignal } from '@angular/core';
import { Album } from '../../../api';
import { thumbHashPreview } from '../../../shared/thumbhash';

@Component({
  selector: 'app-album-tile-cover',
  imports: [],
  templateUrl: './album-tile-cover.html',
  styleUrl: './album-tile-cover.scss',
  host: {
    '[class.has-preview]': '!!preview()',
    '[style.background-image]': 'preview() ? "url(" + preview()!.url + ")" : null',
    '[style.background-color]': 'preview()?.color ?? null',
  },
})
export class AlbumTileCover {
  readonly album = input.required<Album>();
  /**
   * Not among the first covers on screen: it still loads right away (the wall only renders a
   * few screens ahead), but after the visible ones.
   */
  readonly lowPriority = input(true);

  /** Set when the cover fails to load; starts over for a different album. */
  readonly imageError = linkedSignal({ source: this.album, computation: () => false });

  /** Set once the cover is there; until then the ThumbHash preview shows through. */
  readonly loaded = linkedSignal({ source: this.album, computation: () => false });

  readonly hasValidCover = computed(() => !!this.album().urlCover && !this.imageError());

  /** Blurred preview from the album's ThumbHash, behind the cover while it loads. */
  readonly preview = computed(() =>
    this.hasValidCover() ? thumbHashPreview(this.album()) : undefined,
  );

  readonly googleImageSearchUrl = computed(() => {
    const album = this.album();
    const artists = album.albumArtist?.map(a => a.trim()).join(', ') ?? '';
    const searchQuery = `${artists} - ${album.title}`;
    return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(searchQuery)}`;
  });
}
