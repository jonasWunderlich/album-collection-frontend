import { Component, computed, inject, input } from '@angular/core';
import { AlbumApi, AlbumArtist } from '../../backend';
import { AlbumTileFilterLink } from '../album-tile-filter-link/album-tile-filter-link';

/** Picks a readable text out of the artist's description (plain text or texts per source). */
function descriptionText(description: AlbumArtist['description']): string | undefined {
  if (typeof description === 'string') {
    return description.trim() || undefined;
  }
  if (description && typeof description === 'object') {
    const text = Object.values(description).find(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    );
    return text?.trim();
  }
  return undefined;
}

/**
 * Short summary of an album artist, shown above the tiles while the albumArtist filter is set.
 * Loads the artist from GET /albumArtist (by discogsId if known, otherwise by name) and
 * shows nothing while loading or when the backend doesn't know the artist.
 */
@Component({
  selector: 'app-album-artist-summary',
  imports: [AlbumTileFilterLink],
  templateUrl: './album-artist-summary.html',
  styleUrl: './album-artist-summary.scss',
})
export class AlbumArtistSummary {
  private readonly albumApi = inject(AlbumApi);

  readonly name = input<string>();
  readonly discogsId = input<string | number>();

  private readonly artistResource = this.albumApi.albumArtist(() => ({
    name: this.name(),
    discogsId: this.discogsId(),
  }));

  readonly artist = computed(() =>
    this.artistResource.hasValue() ? this.artistResource.value() : undefined,
  );

  /** e.g. "Group · Germany". */
  readonly meta = computed(() => {
    const artist = this.artist();
    return [artist?.type, artist?.country].filter(Boolean).join(' · ');
  });

  readonly description = computed(() => descriptionText(this.artist()?.description));

  readonly members = computed(() =>
    (this.artist()?.members ?? [])
      .map(member => (typeof member === 'string' ? member : member?.name))
      .filter((name): name is string => !!name?.trim()),
  );

  readonly communityRatings = computed(() =>
    Object.entries(this.artist()?.communityRatings ?? {})
      .filter(([, rating]) => typeof rating?.average === 'number')
      .map(([source, rating]) => ({ source, ...rating })),
  );

  readonly discogsUrl = computed(() => {
    const id = this.artist()?.discogsId;
    return id ? `https://www.discogs.com/artist/${id}` : undefined;
  });
}
