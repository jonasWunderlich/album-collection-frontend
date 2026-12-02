import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { AlbumApi } from '../../../backend';
import {
  descriptionTextsOf,
  featuredLinksOf,
  imageUrlOf,
  lifeOf,
  namesOf,
  taglineOf,
  tagsOf,
  yearsOf,
} from '../../../shared/info-entry';
import { DescriptionCarousel } from '../../../ui/description-carousel/description-carousel';
import { AlbumTileFilterLink } from '../../filter/album-tile-filter-link/album-tile-filter-link';
import { InfoTags } from '../parts/info-tags/info-tags';
import { PlaceMap } from '../parts/place-map/place-map';

/**
 * Short summary of an album artist, shown above the tiles while the albumArtist filter is set.
 * Loads the artist from GET /albumArtist (by discogsId if known, otherwise by name) and
 * shows nothing while loading or when the backend doesn't know the artist.
 */
@Component({
  selector: 'app-album-artist-summary',
  imports: [AlbumTileFilterLink, DescriptionCarousel, InfoTags, PlaceMap],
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

  /** e.g. "Group · London, United Kingdom · since 1962" or "Person · Calgary, United States · born 1987". */
  readonly meta = computed(() => {
    const artist = this.artist();
    const place = [artist?.foundedIn, artist?.area || artist?.country]
      .filter(Boolean)
      .join(', ');
    const years =
      lifeOf(artist?.born, artist?.died) ?? yearsOf(artist?.founded, artist?.dissolved);
    return [artist?.type, place, years].filter(Boolean).join(' · ');
  });

  readonly tagline = computed(() => taglineOf(this.artist()?.description));

  readonly imageUrl = computed(() => imageUrlOf(this.artist()));

  /** Hides the image when it can't be loaded; starts over for each new image. */
  readonly imageFailed = linkedSignal({
    source: this.imageUrl,
    computation: () => false,
  });

  readonly links = computed(() => featuredLinksOf(this.artist(), 'artist'));

  readonly tags = computed(() => tagsOf(this.artist()));

  readonly descriptions = computed(() => descriptionTextsOf(this.artist()));

  readonly members = computed(() => namesOf(this.artist()?.members));

  readonly memberOf = computed(() => namesOf(this.artist()?.memberOf));

  /** Ratings per source (older format: { "musicbrainz": { average, votes } }). */
  readonly communityRatings = computed(() =>
    Object.entries(this.artist()?.communityRatings ?? {})
      .filter(([, rating]) => typeof rating?.average === 'number')
      .map(([source, rating]) => ({ source, ...rating })),
  );
}
