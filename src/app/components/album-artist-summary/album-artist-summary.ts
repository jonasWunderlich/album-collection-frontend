import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { AlbumApi } from '../../backend';
import { descriptionTextsOf, imageUrlOf, namesOf } from '../../shared/description-text';
import { AlbumTileFilterLink } from '../album-tile-filter-link/album-tile-filter-link';
import { DescriptionCarousel } from '../description-carousel/description-carousel';

/**
 * Short summary of an album artist, shown above the tiles while the albumArtist filter is set.
 * Loads the artist from GET /albumArtist (by discogsId if known, otherwise by name) and
 * shows nothing while loading or when the backend doesn't know the artist.
 */
@Component({
  selector: 'app-album-artist-summary',
  imports: [AlbumTileFilterLink, DescriptionCarousel],
  templateUrl: './album-artist-summary.html',
  styleUrl: '../info-box/info-box.scss',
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

  readonly imageUrl = computed(() => imageUrlOf(this.artist()));

  /** Hides the image when it can't be loaded; starts over for each new image. */
  readonly imageFailed = linkedSignal({
    source: this.imageUrl,
    computation: () => false,
  });

  readonly descriptions = computed(() => descriptionTextsOf(this.artist()));

  readonly members = computed(() => namesOf(this.artist()?.members));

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
