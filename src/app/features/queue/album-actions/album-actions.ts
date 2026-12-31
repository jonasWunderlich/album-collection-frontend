import { booleanAttribute, Component, computed, inject, input } from '@angular/core';
import { Album, AlbumDetail } from '../../../api';
import { AlbumLibrary } from '../album-library';
import { albumRefOf } from '../queue-model';
import { QueuePlayer } from '../queue-player';

/**
 * Put an album in the queue or save it for later. With
 * labels in the album details, as small round buttons (`compact`) on a tile.
 */
@Component({
  selector: 'app-album-actions',
  templateUrl: './album-actions.html',
  styleUrl: './album-actions.scss',
  host: {
    '[class.compact]': 'compact()',
    // The tile around it opens its details on Enter and Space
    '(keydown)': '$event.stopPropagation()',
  },
})
export class AlbumActions {
  private readonly library = inject(AlbumLibrary);
  private readonly player = inject(QueuePlayer);

  readonly album = input.required<Album | AlbumDetail>();
  readonly compact = input(false, { transform: booleanAttribute });

  protected readonly ref = computed(() => albumRefOf(this.album()));
  protected readonly saved = computed(() => this.library.isSaved(this.album().key));
  protected readonly queued = computed(() => this.library.isQueued(this.album().key));

  protected toggleQueued(): void {
    const ref = this.ref()!;
    if (this.queued()) this.library.removeAlbum(ref.key);
    else this.player.enqueue(ref);
  }

  protected toggleSaved(): void {
    this.library.toggleSaved(this.ref()!);
  }
}
