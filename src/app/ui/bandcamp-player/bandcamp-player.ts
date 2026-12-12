import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Bandcamp } from '../../api';

/**
 * Embed address of Bandcamp's official player. Built from the numeric id only, never from a
 * link: Bandcamp's own album pages can't be shown in an iframe. Album ids win over track ids
 * (a track id is only set for single-track releases).
 */
export function bandcampEmbedUrl(bandcamp: Bandcamp | undefined): string | undefined {
  const albumId = bandcamp?.albumId;
  const trackId = bandcamp?.trackId;
  const item = isId(albumId)
    ? `album=${albumId}`
    : isId(trackId)
      ? `track=${trackId}`
      : '';
  if (!item) return undefined;
  return (
    `https://bandcamp.com/EmbeddedPlayer/${item}` +
    '/size=large/bgcol=ffffff/linkcol=0687f5/artwork=small/tracklist=false/transparent=true/'
  );
}

function isId(value: number | undefined): value is number {
  return Number.isSafeInteger(value) && value! > 0;
}

/**
 * Bandcamp player for one album: cover, play button and a track picker in a 120 px bar.
 * Shows nothing when the album has no Bandcamp id. It sits in the detail sections, away
 * from the video player, so the two never share a slot.
 */
@Component({
  selector: 'app-bandcamp-player',
  template: `
    @if (src(); as src) {
      <iframe
        [src]="src"
        [title]="'Bandcamp: ' + title()"
        loading="lazy"
        seamless
      ></iframe>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    iframe {
      display: block;
      width: 100%;
      height: 120px;
      border: 0;
    }
  `,
})
export class BandcampPlayer {
  private readonly sanitizer = inject(DomSanitizer);

  readonly bandcamp = input<Bandcamp | undefined>();
  readonly title = input('');

  protected readonly src = computed<SafeResourceUrl | undefined>(() => {
    const url = bandcampEmbedUrl(this.bandcamp());
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : undefined;
  });
}
