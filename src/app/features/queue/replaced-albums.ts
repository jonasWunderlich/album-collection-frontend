import { computed, effect, inject, Injectable, untracked } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query';
import { AlbumDetailLoader } from '../../shared/album-detail-query';
import { BandcampDock } from '../player/bandcamp';
import { FloatingPlayer } from '../player/floating-player';
import { AlbumLibrary } from './album-library';
import { albumRefOf } from './queue-model';
import { QueuePlayer } from './queue-player';

/** Set to false to switch the whole thing off. */
const ENABLED = true;

/**
 * An album started in the album details and replaced by another one before its end goes to
 * the end of the queue, so it isn't lost. Not one that ended or was closed with ×, nor one
 * that waits there already. Doesn't start the queue.
 */
@Injectable({ providedIn: 'root' })
export class ReplacedAlbums {
  private readonly library = inject(AlbumLibrary);
  private readonly queue = inject(QueuePlayer);
  private readonly loader = inject(AlbumDetailLoader);
  private readonly queryClient = inject(QueryClient, { optional: true });
  private readonly video = inject(FloatingPlayer);
  private readonly bandcamp = inject(BandcampDock);

  /** The album a player of the details plays; Bandcamp only tells that it was clicked. */
  private readonly playing = computed(
    () =>
      this.bandcamp.active()?.albumKey ??
      (this.video.playback() === 'playing' ? this.video.media()?.albumKey : undefined),
  );
  /** Started and not finished yet. */
  private open?: { key: string; bandcamp: boolean };
  private done = untracked(this.video.done);

  constructor() {
    if (!ENABLED) return;
    effect(() => {
      const key = this.playing();
      const bandcamp = !!this.bandcamp.active();
      const done = this.video.done();
      const queuePlays = !!this.library.current();

      if (done !== this.done) {
        this.done = done;
        if (!this.open?.bandcamp) this.open = undefined;
      }
      if (!key) {
        // Bandcamp is gone: made room for the queue, or was closed. A video may just pause.
        if (!this.open?.bandcamp) return;
        if (queuePlays) this.requeue(this.open.key);
        this.open = undefined;
        return;
      }
      if (this.open && this.open.key !== key) this.requeue(this.open.key);
      this.open = { key, bandcamp };
    });
  }

  private requeue(key: string): void {
    if (untracked(() => this.library.isQueued(key) || this.isCurrent(key))) return;
    const { queryKey, queryFn } = this.loader.options(key);
    this.queryClient?.fetchQuery({ queryKey, queryFn }).then(
      detail => {
        const album = albumRefOf(detail);
        if (album && !this.library.isQueued(key) && !this.isCurrent(key)) {
          this.queue.enqueue(album);
        }
      },
      () => undefined, // not reachable: nothing to add
    );
  }

  private isCurrent(key: string): boolean {
    return this.library.current()?.album.key === key;
  }
}
