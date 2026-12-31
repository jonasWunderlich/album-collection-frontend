import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { LibraryStorage } from './library-storage';
import { AlbumRef, groupItems, QueueItem } from './queue-model';

/** The list of played albums keeps this many, the oldest go. */
const PLAYED_LIMIT = 200;

/**
 * The saved albums, the queue and the played albums: only the lists, kept in the browser (LibraryStorage).
 * What plays and what comes next is QueuePlayer's part.
 */
@Injectable({ providedIn: 'root' })
export class AlbumLibrary {
  private readonly storage = inject(LibraryStorage);
  private readonly stored = this.storage.read();

  private readonly savedState = signal(this.stored.saved);
  private readonly queueState = signal(this.stored.queue);
  private readonly playedState = signal(this.stored.played);
  private readonly currentState = signal<QueueItem | undefined>(undefined);
  private readonly byAlbumState = signal(this.stored.byAlbum);

  /** Saved albums, the newest first. */
  readonly saved = this.savedState.asReadonly();
  /** What still waits, without the one that plays. */
  readonly queue = this.queueState.asReadonly();
  /** What the queue plays right now. */
  readonly current = this.currentState.asReadonly();
  /** Albums the queue has played, the last one first. */
  readonly played = this.playedState.asReadonly();
  readonly byAlbum = this.byAlbumState.asReadonly();

  readonly groups = computed(() => groupItems(this.queueState()));
  private readonly savedKeys = computed(
    () => new Set(this.savedState().map(album => album.key)),
  );
  private readonly playedKeys = computed(
    () => new Set(this.playedState().map(album => album.key)),
  );
  private readonly queuedKeys = computed(
    () => new Set(this.queueState().map(item => item.album.key)),
  );

  constructor() {
    const stop = this.storage.watch(library => {
      this.savedState.set(library.saved);
      this.playedState.set(library.played);
      this.byAlbumState.set(library.byAlbum);
      const playing = this.currentState()?.id;
      this.queueState.set(library.queue.filter(item => item.id !== playing));
    });
    inject(DestroyRef).onDestroy(stop);
  }

  isSaved(key: string | undefined): boolean {
    return !!key && this.savedKeys().has(key);
  }

  isQueued(key: string | undefined): boolean {
    return !!key && this.queuedKeys().has(key);
  }

  isPlayed(key: string | undefined): boolean {
    return !!key && this.playedKeys().has(key);
  }

  addPlayed(album: AlbumRef): void {
    this.playedState.update(played =>
      [
        { ...album, playedAt: Date.now() },
        ...played.filter(entry => entry.key !== album.key),
      ].slice(0, PLAYED_LIMIT),
    );
    this.save();
  }

  removePlayed(key: string): void {
    this.playedState.update(played => played.filter(entry => entry.key !== key));
    this.save();
  }

  clearPlayed(): void {
    this.playedState.set([]);
    this.save();
  }

  toggleSaved(album: AlbumRef): void {
    this.savedState.update(saved =>
      saved.some(entry => entry.key === album.key)
        ? saved.filter(entry => entry.key !== album.key)
        : [album, ...saved],
    );
    this.save();
  }

  update(change: (queue: QueueItem[]) => QueueItem[]): void {
    this.queueState.update(change);
    this.save();
  }

  /** Sets what plays (undefined: nothing) and changes the queue in one step. */
  setCurrent(
    item: QueueItem | undefined,
    change: (queue: QueueItem[]) => QueueItem[] = queue => queue,
  ): void {
    this.currentState.set(item);
    this.update(change);
  }

  /** Puts an album's media in place of its waiting entry; none removes it. */
  fill(id: string, items: QueueItem[]): void {
    this.update(queue =>
      queue.flatMap(item => (item.id === id && !item.media ? items : [item])),
    );
  }

  /** Takes entries out; the ones that play go on. */
  remove(ids: string[]): void {
    this.update(queue => queue.filter(item => !ids.includes(item.id)));
  }

  removeAlbum(key: string): void {
    this.update(queue => queue.filter(item => item.album.key !== key));
  }

  clear(): void {
    this.update(() => []);
  }

  /**
   * Moves a row one place up or down: a whole album past the next album, or in the video view
   * one video past the next.
   */
  move(ids: string[], delta: -1 | 1): void {
    this.update(queue => {
      const rows = this.byAlbumState()
        ? groupItems(queue).map(group => group.items)
        : queue.map(item => [item]);
      const from = rows.findIndex(row => row[0].id === ids[0]);
      const to = from + delta;
      if (from < 0 || to < 0 || to >= rows.length) return queue;
      [rows[from], rows[to]] = [rows[to], rows[from]];
      return rows.flat();
    });
  }

  setByAlbum(byAlbum: boolean): void {
    this.byAlbumState.set(byAlbum);
    this.save();
  }

  private save(): void {
    // What plays waits at the front again after a reload
    const current = this.currentState();
    this.storage.write({
      saved: this.savedState(),
      queue: current ? [current, ...this.queueState()] : this.queueState(),
      played: this.playedState(),
      byAlbum: this.byAlbumState(),
    });
  }
}
