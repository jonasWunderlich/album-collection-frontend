import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { Album } from '../../../api';
import { copyToClipboard } from '../../../shared/clipboard';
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

  /**
   * The cover's address. Load state hangs on it, not on the album object: the same tile can get
   * a new object for the same album (a refreshed page, or another album with the same cover),
   * and then the image loads no second time, so a reset would hide it behind the preview.
   */
  private readonly src = computed(() => this.album().urlCover);

  /** Set when the cover fails to load; starts over for a different cover. */
  readonly imageError = linkedSignal({ source: this.src, computation: () => false });

  /** Set once the cover is there; until then the ThumbHash preview shows through. */
  readonly loaded = linkedSignal({ source: this.src, computation: () => false });

  private readonly image = viewChild<ElementRef<HTMLImageElement>>('cover');

  constructor() {
    // Safety net: an image that is already complete (from the browser cache) counts as loaded,
    // even if its load event was missed.
    afterRenderEffect(() => {
      const image = this.image()?.nativeElement;
      if (!this.loaded() && image?.complete && image.naturalWidth > 0) {
        this.loaded.set(true);
      }
    });
  }

  readonly hasValidCover = computed(() => !!this.album().urlCover && !this.imageError());

  /** Blurred preview from the album's ThumbHash, behind the cover while it loads. */
  readonly preview = computed(() =>
    this.hasValidCover() ? thumbHashPreview(this.album()) : undefined,
  );

  /** "<Interpret> - <Albumname>", the image search query and what lands on the clipboard. */
  readonly searchText = computed(() => {
    const album = this.album();
    const artists = album.albumArtist?.map(a => a.trim()).join(', ') ?? '';
    return `${artists} - ${album.title}`;
  });

  readonly googleImageSearchUrl = computed(
    () =>
      `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(this.searchText())}`,
  );

  /** Opening the image search also copies the query, ready to paste where the cover goes. */
  copySearchText(): void {
    copyToClipboard(this.searchText());
  }
}
