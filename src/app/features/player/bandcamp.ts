import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Bandcamp } from '../../api';
import { FloatingPlayer } from './floating-player';

/**
 * One Bandcamp player. Each object gets its own iframe (BandcampBar); a new object for the
 * same album loads the player anew, which is the only way to stop it.
 */
export interface BandcampMedia {
  /** Album key, for "is this album loaded". */
  albumKey: string;
  title?: string;
  /** Bandcamp's EmbeddedPlayer address, from bandcampEmbedUrl. */
  embedUrl: string;
}

/**
 * Address of Bandcamp's official player as a 120 px bar (small cover, titles, play, previous/next, progress).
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
    '/size=large/bgcol=ffffff/linkcol=0687f5/artwork=small/tracklist=false/transparent=true/'
  );
}

function isId(value: number | undefined): value is number {
  return Number.isSafeInteger(value) && value! > 0;
}

export type BandcampMode = 'docked' | 'floating';

/** Share of the slot that must be in view to keep the player docked. */
const VISIBLE_RATIO = 0.5;

/**
 * The Bandcamp players of the page, kept outside the album details (BandcampBar) like the
 * video player, so one that plays survives scrolling, closing the details and other albums.
 * An iframe never moves in the DOM (that would reload it), only its position changes.
 *
 * - The open details show their album's player in their slot above the tracklist ('docked').
 * - A click into a player counts as "it plays" (Bandcamp reports nothing; BandcampBar sees the
 *   page lose the focus to the iframe). That player becomes the active one and replaces the
 *   one active before; the video pauses.
 * - The active player floats below the video while its slot is out of view or gone, until ×.
 * - A video starts → the active player stops: loaded anew if it sits in its slot, closed when
 *   it floats.
 */
@Injectable({ providedIn: 'root' })
export class BandcampDock {
  private readonly video = inject(FloatingPlayer);
  private readonly dockedState = signal<
    { media: BandcampMedia; slot: HTMLElement } | undefined
  >(undefined);
  private readonly slotVisible = signal(false);
  private readonly activeState = signal<BandcampMedia | undefined>(undefined);
  private observer?: IntersectionObserver;

  /** The player of the open details and its slot. */
  readonly docked = this.dockedState.asReadonly();
  /** The player last clicked into (may be playing). */
  readonly active = this.activeState.asReadonly();

  /** All players to show, each with its own iframe: the active one first. */
  readonly players = computed(() => {
    const active = this.activeState();
    const docked = this.dockedState()?.media;
    const players: BandcampMedia[] = [];
    if (active) players.push(active);
    if (docked && docked !== active) players.push(docked);
    return players;
  });

  /** A player floats in the corner (the video moves up above it). */
  readonly floating = computed(() =>
    this.players().some(media => this.modeOf(media) === 'floating'),
  );

  constructor() {
    effect(() => {
      if (this.video.playback() === 'playing' && this.video.media()) {
        untracked(() => this.stopActive());
      }
    });
  }

  modeOf(media: BandcampMedia): BandcampMode {
    const docked = this.dockedState();
    if (docked?.media === media && (this.slotVisible() || this.activeState() !== media)) {
      return 'docked';
    }
    return 'floating';
  }

  /**
   * The details show this album's player in `slot`. The active player of the same album
   * docks back; otherwise the slot gets a player of its own.
   */
  attach(media: BandcampMedia, slot: HTMLElement): void {
    const active = this.activeState();
    const same =
      active?.albumKey === media.albumKey && active.embedUrl === media.embedUrl;
    const current = this.dockedState();
    if (current?.slot === slot && (same ? current.media === active : true)) return;
    this.observer?.disconnect();
    this.dockedState.set({ media: same ? active! : { ...media }, slot });
    this.slotVisible.set(this.inView(slot));
    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        entries => {
          const entry = entries[entries.length - 1];
          this.slotVisible.set(
            entry.isIntersecting && entry.intersectionRatio >= VISIBLE_RATIO,
          );
        },
        { threshold: [0, VISIBLE_RATIO, 1] },
      );
      this.observer.observe(slot);
    }
  }

  /** The slot is gone (details closed, other album). An active player floats on. */
  detach(slot: HTMLElement): void {
    if (this.dockedState()?.slot !== slot) return;
    this.observer?.disconnect();
    this.observer = undefined;
    this.dockedState.set(undefined);
    this.slotVisible.set(false);
  }

  /** A click into this player: it becomes the active one, the video pauses. */
  activated(media: BandcampMedia): void {
    if (!this.players().includes(media)) return;
    this.activeState.set(media);
    this.video.pause();
  }

  /**
   * Stops the active player (× or a video started): one in its slot is loaded anew and stays
   * there; a floating one is closed.
   */
  stopActive(): void {
    const active = this.activeState();
    if (!active) return;
    this.activeState.set(undefined);
    const docked = this.dockedState();
    if (docked?.media === active)
      this.dockedState.set({ ...docked, media: { ...active } });
  }

  /** First guess until the observer reports. */
  private inView(slot: HTMLElement): boolean {
    if (
      typeof window === 'undefined' ||
      typeof slot.getBoundingClientRect !== 'function'
    ) {
      return false;
    }
    const rect = slot.getBoundingClientRect();
    if (!rect.height) return false;
    const visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
    return visible / rect.height >= VISIBLE_RATIO;
  }
}
