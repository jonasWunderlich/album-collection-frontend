import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Bandcamp } from '../../api';
import { FloatingPlayer } from './floating-player';

/** What the Bandcamp bar plays: one album (or single track) at a time. */
export interface BandcampMedia {
  /** Album key, for "is this album loaded". */
  albumKey: string;
  title?: string;
  /** Bandcamp's EmbeddedPlayer address, from bandcampEmbedUrl. */
  embedUrl: string;
}

/**
 * Address of Bandcamp's official player as a 42 px bar (play button, title, progress).
 * Built from the numeric id only, never from a link: Bandcamp's own pages can't be shown in
 * an iframe. Album ids win over track ids (a track id is only set for single-track releases).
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
    '/size=small/bgcol=ffffff/linkcol=0687f5/transparent=true/'
  );
}

function isId(value: number | undefined): value is number {
  return Number.isSafeInteger(value) && value! > 0;
}

/**
 * The page's one Bandcamp player (BandcampBar), floating below the video player while an
 * album is loaded, until ×.
 *
 * Bandcamp's player has no API: the page can't pause it and doesn't learn whether it plays.
 * So the two players work together like this:
 * - Bandcamp starts (album loaded or a click into its player) → the YouTube video pauses.
 * - A YouTube video starts → the Bandcamp player is loaded anew, which stops it; the album
 *   stays in the bar, but starts from the beginning again.
 */
@Injectable({ providedIn: 'root' })
export class BandcampDock {
  private readonly video = inject(FloatingPlayer);
  private readonly mediaState = signal<BandcampMedia | undefined>(undefined);
  /** Started or clicked since it was last loaded: it may be playing. */
  private active = false;

  readonly media = this.mediaState.asReadonly();

  constructor() {
    effect(() => {
      if (this.video.playback() === 'playing' && this.video.media()) {
        untracked(() => this.stop());
      }
    });
  }

  /** Whether the bar has this album. */
  isLoaded(albumKey: string | undefined): boolean {
    return !!albumKey && this.mediaState()?.albumKey === albumKey;
  }

  /** Loads an album into the bar (replacing the one before) and pauses the video. */
  play(media: BandcampMedia): void {
    this.mediaState.set({ ...media });
    this.active = true;
    this.video.pause();
  }

  /** A click into the Bandcamp player (play, other track): the video pauses. */
  activated(): void {
    if (!this.mediaState()) return;
    this.active = true;
    this.video.pause();
  }

  /** Stops the music by loading the player anew; the album stays in the bar. */
  stop(): void {
    const media = this.mediaState();
    if (!media || !this.active) return;
    this.active = false;
    this.mediaState.set({ ...media });
  }

  /** × on the bar. */
  close(): void {
    this.active = false;
    this.mediaState.set(undefined);
  }
}
