import { computed, Injectable, signal } from '@angular/core';
import { SlotTracker } from './slot-tracker';

/**
 * What the video player plays: a YouTube video. Bandcamp has its own players (BandcampDock,
 * bandcamp.ts), since its embed reports nothing and can only be stopped by reloading it.
 */
export interface PlayerMedia {
  kind: 'youtube';
  /** youtube-nocookie.com embed address, built from the video id (album-links.ts). */
  embedUrl: string;
  /** The album the video belongs to; its details dock the player again. */
  albumKey: string;
  title?: string;
}

export type Playback = 'loading' | 'playing' | 'paused' | 'ended';

/**
 * Where the player is: over the video slot of the album details ('docked'), small in the
 * bottom right corner ('floating'), or gone ('hidden').
 */
export type PlayerMode = 'docked' | 'floating' | 'hidden';

/**
 * The one video player of the page. It lives outside the album details (PlayerHost), so a
 * running video survives scrolling, closing the details and opening other albums: the
 * iframe never moves in the DOM (moving it would reload it), only its position changes.
 *
 * Rules:
 * - Docked while its slot (the video place in the details) is at least half in view.
 * - Floats only while playing: when its slot scrolls away or goes (details closed, other
 *   album). A video that never played or is paused just scrolls away with its slot.
 * - Once floating, a pause keeps it there until × or until its slot is back in view.
 * - Ends while away from its slot: it closes. Ends in its slot: the end screen stays.
 * - Starting another video replaces it.
 */
@Injectable({ providedIn: 'root' })
export class FloatingPlayer {
  private readonly mediaState = signal<PlayerMedia | undefined>(undefined);
  private readonly playbackState = signal<Playback>('loading');
  private readonly tracker = new SlotTracker(() => this.update());
  /** Played while away from its slot: floats until ×, its slot or its end. */
  private readonly pinned = signal(false);
  private readonly pauseRequestState = signal(0);

  private readonly doneState = signal(0);
  /** Counts up when a video ended or was closed with ×: nobody wants the rest of it. */
  readonly done = this.doneState.asReadonly();

  readonly media = this.mediaState.asReadonly();
  readonly playback = this.playbackState.asReadonly();
  readonly slot = this.tracker.slot;
  /** Counts up on each pause(); the PlayerHost pauses the video then. */
  readonly pauseRequest = this.pauseRequestState.asReadonly();

  readonly mode = computed<PlayerMode>(() => {
    if (!this.mediaState()) return 'hidden';
    const slot = this.tracker.slot();
    if (slot && this.tracker.visible()) return 'docked';
    if (this.pinned()) return 'floating';
    // Not playing: stays in its place and scrolls away with it
    return slot ? 'docked' : 'hidden';
  });

  /** Whether the player shows this video of this album. */
  isPlaying(albumKey: string | undefined, embedUrl: string | undefined): boolean {
    const media = this.mediaState();
    return !!media && media.albumKey === albumKey && media.embedUrl === embedUrl;
  }

  /** Starts a video in the given slot; replaces whatever played before. */
  play(media: PlayerMedia, slot: HTMLElement): void {
    this.mediaState.set({ ...media });
    this.playbackState.set('loading');
    this.pinned.set(false);
    this.attach(slot);
  }

  /** The details show the player's video: dock it into their slot. */
  attach(slot: HTMLElement): void {
    if (this.tracker.slot() === slot) return;
    this.tracker.track(slot);
    this.update();
  }

  /** The slot is gone (details closed, other album or video). */
  detach(slot: HTMLElement): void {
    if (this.tracker.slot() !== slot) return;
    this.tracker.release();
    this.update();
  }

  /** Reported by the player (YouTube IFrame API). */
  setPlayback(playback: Playback): void {
    this.playbackState.set(playback);
    if (playback === 'ended') this.doneState.update(count => count + 1);
    this.update();
  }

  /** Asks the video to pause (the Bandcamp player started); nothing when none plays. */
  pause(): void {
    if (this.mediaState() && this.playbackState() !== 'paused') {
      this.pauseRequestState.update(count => count + 1);
    }
  }

  /** × on the floating player. */
  dismiss(): void {
    this.doneState.update(count => count + 1);
    this.close();
  }

  /** Stops and removes the video. */
  close(): void {
    this.tracker.release();
    this.mediaState.set(undefined);
    this.pinned.set(false);
    this.playbackState.set('loading');
  }

  private update(): void {
    if (!this.mediaState()) return;
    const away = !this.tracker.slot() || !this.tracker.visible();
    const playback = this.playbackState();
    if (!away) this.pinned.set(false);
    else if (playback === 'playing') this.pinned.set(true);

    if (away && playback === 'ended') this.close();
    else if (!this.tracker.slot() && !this.pinned()) this.close();
  }
}
