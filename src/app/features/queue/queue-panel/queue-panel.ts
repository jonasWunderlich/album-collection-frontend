import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { formatDate, formatVideoLength } from '../../../shared/format';
import { AlbumLibrary } from '../album-library';
import { MediaPlayer } from '../media-player/media-player';
import { AlbumRef, QueueItem } from '../queue-model';
import { QueuePlayer } from '../queue-player';
import { ReplacedAlbums } from '../replaced-albums';

/** One line of the queue: a whole album or a single video. */
interface QueueRow {
  ids: string[];
  album: AlbumRef;
  title: string;
  detail: string;
}

/**
 * Queue, saved and played albums in one window at the bottom left: its own player
 * with a small bar below, or opened with the lists. Stays away while there is nothing to show.
 */
@Component({
  selector: 'app-queue-panel',
  imports: [MediaPlayer],
  templateUrl: './queue-panel.html',
  styleUrl: './queue-panel.scss',
  host: {
    '[class.open]': 'open()',
    '[class.playing]': '!!current()',
    '(keydown.escape)': 'close($event)',
  },
})
export class QueuePanel {
  protected readonly library = inject(AlbumLibrary);
  protected readonly player = inject(QueuePlayer);

  constructor() {
    // Only has to be there: watches the players of the album details
    inject(ReplacedAlbums);
  }

  protected readonly open = signal(false);
  protected readonly current = this.library.current;
  protected readonly visible = computed(
    () =>
      this.open() ||
      !!this.current() ||
      !!this.player.notice() ||
      this.library.queue().length > 0 ||
      this.library.saved().length > 0 ||
      this.library.played().length > 0,
  );
  /** Opens with the list that has something in it. */
  protected readonly tab = linkedSignal<boolean, 'queue' | 'saved' | 'played'>({
    source: this.open,
    computation: () =>
      this.current() || this.library.queue().length || !this.library.saved().length
        ? 'queue'
        : 'saved',
  });

  protected readonly rows = computed((): QueueRow[] =>
    this.library.byAlbum()
      ? this.library.groups().map(({ album, items }) => ({
          ids: items.map(item => item.id),
          album,
          title: album.title,
          detail: joined(album.artist, countOf(items, this.current())),
        }))
      : this.library.queue().map(item => ({
          ids: [item.id],
          album: item.album,
          title: item.media?.title ?? item.album.title,
          detail: [
            item.album.artist,
            item.media?.title && item.media.title !== item.album.title
              ? item.album.title
              : undefined,
            formatVideoLength(item.media?.duration),
          ]
            .filter(Boolean)
            .join(' · '),
        })),
  );
  /** Rows of the current view, for the count on the tab and the small bar. */
  protected readonly count = computed(() => this.rows().length);

  /** "Lexicon Devil · 2 / 8" under the album that plays. */
  protected readonly currentDetail = computed(() => {
    const item = this.current();
    if (!item) return '';
    return [
      item.media?.title && item.media.title !== item.album.title
        ? item.media.title
        : item.album.artist,
      item.total > 1 ? `${item.index + 1} / ${item.total}` : undefined,
    ]
      .filter(Boolean)
      .join(' · ');
  });

  protected close(event?: Event): void {
    if (!this.open()) return;
    // Escape would close the album details as well
    event?.stopPropagation();
    this.open.set(false);
  }

  /** Saved or played albums: the same rows, but for what × does. */
  protected readonly albums = computed(() =>
    this.tab() === 'played'
      ? this.library.played().map(album => ({
          album,
          detail: joined(
            album.artist,
            formatDate(new Date(album.playedAt).toISOString()),
          ),
        }))
      : this.library.saved().map(album => ({
          album,
          detail: joined(
            album.artist,
            album.year,
            this.library.isPlayed(album.key) ? 'gespielt' : undefined,
          ),
        })),
  );

  protected drop(album: AlbumRef): void {
    if (this.tab() === 'played') this.library.removePlayed(album.key);
    else this.library.toggleSaved(album);
  }

  protected play(row: QueueRow): void {
    void this.player.playItems(row.ids);
  }
}

function countOf(items: QueueItem[], current?: QueueItem): string | undefined {
  if (items.some(item => !item.media)) return undefined;
  if (items[0].media?.kind === 'bandcamp') return 'Bandcamp';
  const count = items.length === 1 ? '1 Video' : `${items.length} Videos`;
  return items[0].batch === current?.batch ? `noch ${count}` : count;
}

function joined(...parts: (string | number | undefined)[]): string {
  return parts.filter(Boolean).join(' · ');
}
