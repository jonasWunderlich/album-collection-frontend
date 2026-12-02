import { Component, computed, input, linkedSignal } from '@angular/core';
import { Tag } from '../../../../shared/info-entry';
import { AlbumTileFilterLink } from '../../../filter/album-tile-filter-link/album-tile-filter-link';

/** Genre (filled) and style (outlined) pills that set the filter; long lists are cut. */
@Component({
  selector: 'app-info-tags',
  imports: [AlbumTileFilterLink],
  templateUrl: './info-tags.html',
  styleUrl: './info-tags.scss',
})
export class InfoTags {
  readonly tags = input.required<Tag[]>();
  readonly limit = input(14);
  /** Shown in front of the pills, e.g. "Genres". */
  readonly label = input<string>();

  readonly showAll = linkedSignal({ source: this.tags, computation: () => false });

  readonly shown = computed(() =>
    this.showAll() ? this.tags() : this.tags().slice(0, this.limit()),
  );

  readonly hiddenCount = computed(() => this.tags().length - this.shown().length);
}
