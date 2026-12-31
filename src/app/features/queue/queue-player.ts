import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { QueryClient } from '@tanstack/angular-query';
import { AlbumDetailLoader } from '../../shared/album-detail-query';
import { BandcampDock } from '../player/bandcamp';
import { FloatingPlayer } from '../player/floating-player';
import { AlbumLibrary } from './album-library';
import { albumMediaOf } from './album-media';
import { AlbumRef, expandItem, pendingItem, QueueItem } from './queue-model';

/** Bandcamp loads each track on its own; a little longer than the sum of the tracks. */
export const BANDCAMP_EXTRA_S = 8;
/** How long a message ("nothing to play") stays. */
const NOTICE_MS = 8000;

/**
 * What the queue's player does. 'unknown': someone clicked into Bandcamp's player, which
 * reports nothing, so it may play, be paused or be at another track.
 */
export type QueuePlayback = 'loading' | 'playing' | 'paused' | 'unknown';

/** What the queue can tell its player (MediaPlayer). */
export interface PlayerControls {
  play(): void;
  pause(): void;
}

/**
 * Plays the queue in its own player (MediaPlayer in the queue window), one video or Bandcamp
 * release at a time. The next entry starts when a video ends (YouTube reports it) or when a
 * Bandcamp release should be over (its length; Bandcamp reports nothing, so a click into its
 * player switches that off).
 *
 * The queue never starts by itself: someone presses play or picks an entry. Stopped, what
 * played goes back to the front. An album whose last entry is done moves to the played ones.
 *
 * Only one thing plays on the page: the queue pauses the players of the album details when
 * it starts, and pauses when one of those starts.
 */
@Injectable({ providedIn: 'root' })
export class QueuePlayer {
  private readonly library = inject(AlbumLibrary);
  private readonly loader = inject(AlbumDetailLoader);
  // Optional: tiles also render in tests without a query cache.
  private readonly queryClient = inject(QueryClient, { optional: true });
  private readonly detailsVideo = inject(FloatingPlayer);
  private readonly detailsBandcamp = inject(BandcampDock);

  /** Each start or stop gets a number, so a slow answer of the backend can't start an old one. */
  private turn = 0;
  private noticeTimer?: ReturnType<typeof setTimeout>;
  private controls?: PlayerControls;

  private readonly noticeState = signal<string | undefined>(undefined);
  /** What went wrong last, e.g. an album without videos. */
  readonly notice = this.noticeState.asReadonly();
  private readonly startingState = signal(false);
  /** Looks up the media of the next album. */
  readonly starting = this.startingState.asReadonly();
  private readonly playbackState = signal<QueuePlayback>('loading');
  readonly playback = this.playbackState.asReadonly();

  private readonly media = computed(() => this.library.current()?.media);
  /** Only YouTube can be paused from outside. */
  readonly canPause = computed(() => this.media()?.kind === 'youtube');
  /** Bandcamp plays and the queue doesn't know when it ends: go on by hand. */
  readonly manual = computed(() => {
    const media = this.media();
    return (
      media?.kind === 'bandcamp' &&
      (!media.duration || this.playbackState() === 'unknown')
    );
  });

  constructor() {
    // A player of the album details starts: the queue makes room
    effect(() => {
      const video =
        !!this.detailsVideo.media() && this.detailsVideo.playback() === 'playing';
      const bandcamp = !!this.detailsBandcamp.active();
      if (video || bandcamp) untracked(() => this.makeRoom());
    });

    // Bandcamp: go on when its time is over, unless someone clicked into the player
    effect(onCleanup => {
      const media = this.media();
      if (media?.kind !== 'bandcamp' || !media.duration) return;
      if (this.playbackState() !== 'playing') return;
      const timer = setTimeout(
        () => void this.next(),
        (media.duration + BANDCAMP_EXTRA_S) * 1000,
      );
      onCleanup(() => clearTimeout(timer));
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.noticeTimer));
  }

  /** The MediaPlayer takes orders from here on. */
  connect(controls: PlayerControls): void {
    this.controls = controls;
  }

  /** Puts the album at the end of the queue and looks up its media in the background. */
  enqueue(album: AlbumRef): void {
    const item = pendingItem(album);
    this.library.update(queue => [...queue, item]);
    void this.resolve(item).catch(() => undefined); // asked again when its turn comes
  }

  /**
   * Starts these entries of the queue right away and goes on after them. Within the album
   * that plays it skips what lies between; else what played comes after them.
   */
  playItems(ids: string[]): Promise<void> {
    const queue = this.library.queue();
    const picked = queue.filter(item => ids.includes(item.id));
    if (!picked.length) return Promise.resolve();
    const current = this.library.current();
    if (picked[0].batch === current?.batch) {
      const from = queue.indexOf(picked[0]);
      this.library.update(items =>
        items.filter((item, index) => index >= from || item.batch !== current.batch),
      );
    } else {
      this.release();
      this.library.update(items => [
        ...picked,
        ...items.filter(item => !ids.includes(item.id)),
      ]);
    }
    return this.next();
  }

  /** Starts the queue, or goes on to its next entry that can be played. */
  async next(failed = false): Promise<void> {
    const turn = ++this.turn;
    this.notify(undefined);
    this.startingState.set(true);
    // The player stays until the next one is known: it can load it itself (MediaPlayer)
    for (let item = this.library.queue()[0]; item; item = this.library.queue()[0]) {
      if (item.media) {
        this.leave(failed);
        this.start(item);
        return;
      }
      try {
        await this.resolve(item);
      } catch {
        if (turn !== this.turn) return;
        this.leave(failed);
        this.startingState.set(false);
        this.notify(`Konnte nicht geladen werden: ${item.album.title}`);
        return;
      }
      if (turn !== this.turn) return;
    }
    this.leave(failed);
    this.startingState.set(false);
  }

  togglePause(): void {
    if (this.playbackState() === 'paused') {
      this.quietDetails();
      this.controls?.play();
    } else {
      this.controls?.pause();
    }
  }

  /** × on the player: what played goes back to the front of the queue. */
  stop(): void {
    this.turn++;
    this.startingState.set(false);
    this.release();
  }

  /** Reported by the MediaPlayer. */
  setPlayback(playback: QueuePlayback): void {
    this.playbackState.set(playback);
  }

  /** Reported by the MediaPlayer: the video is over. */
  ended(): void {
    void this.next();
  }

  /** Reported by the MediaPlayer: the video is gone or may not be embedded. */
  failed(): void {
    const current = this.library.current();
    if (!current) return;
    void this.next(true);
    this.notify(
      `Übersprungen, nicht abspielbar: ${current.media?.title ?? current.album.title}`,
    );
  }

  private start(item: QueueItem): void {
    this.startingState.set(false);
    this.playbackState.set('loading');
    this.quietDetails();
    this.library.setCurrent(item, queue => queue.filter(entry => entry.id !== item.id));
  }

  private quietDetails(): void {
    this.detailsVideo.pause();
    this.detailsBandcamp.stopActive();
  }

  /** Bandcamp can't be paused from outside, only stopped. */
  private makeRoom(): void {
    if (!this.library.current()) return;
    if (this.canPause()) this.controls?.pause();
    else this.stop();
  }

  /** The current entry is done; with the last one of its album, the album was played. */
  private leave(failed: boolean): void {
    const current = this.library.current();
    if (!current) return;
    this.library.setCurrent(undefined);
    const more = this.library.queue().some(item => item.batch === current.batch);
    if (!more && !(failed && current.total === 1)) this.library.addPlayed(current.album);
  }

  private release(): void {
    const current = this.library.current();
    if (current) this.library.setCurrent(undefined, queue => [current, ...queue]);
  }

  /** Puts the album's media in place of its waiting entry; without any the entry goes. */
  private async resolve(item: QueueItem): Promise<void> {
    if (!this.queryClient) return;
    const { queryKey, queryFn } = this.loader.options(item.album.key);
    const detail = await this.queryClient.fetchQuery({ queryKey, queryFn });
    const items = expandItem(item, albumMediaOf(detail));
    if (!items.length) this.notify(`Nichts zum Abspielen: ${item.album.title}`);
    this.library.fill(item.id, items);
  }

  private notify(text: string | undefined): void {
    clearTimeout(this.noticeTimer);
    this.noticeState.set(text);
    if (text) this.noticeTimer = setTimeout(() => this.notify(undefined), NOTICE_MS);
  }
}
