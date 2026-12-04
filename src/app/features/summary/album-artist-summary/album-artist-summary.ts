import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { AlbumArtistService } from '../../../api';
import { AlbumArtist, lookupParams } from '../../../shared/entry-types';
import {
  descriptionTextsOf,
  featuredLinksOf,
  genresAndStylesOf,
  imageUrlOf,
  lifeOf,
  namesOf,
  taglineOf,
  yearsOf,
} from '../../../shared/info-entry';
import { COMPACT_QUERY, mediaQuery } from '../../../shared/media-query';
import { DescriptionCarousel } from '../../../ui/description-carousel/description-carousel';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { InfoLinks } from '../parts/info-links/info-links';
import { InfoList } from '../parts/info-list/info-list';
import { PlaceMap } from '../parts/place-map/place-map';

/**
 * Short summary of an album artist, shown above the tiles while the albumArtist filter is set.
 * Loads the artist from GET /albumArtist (by discogsId if known, otherwise by name) and
 * shows nothing while loading or when the backend doesn't know the artist.
 */
@Component({
  selector: 'app-album-artist-summary',
  imports: [FilterLink, DescriptionCarousel, InfoList, PlaceMap, LoadingBar, InfoLinks],
  templateUrl: './album-artist-summary.html',
  styleUrl: '../info-box/info-box.scss',
})
export class AlbumArtistSummary {
  private readonly albumArtistService = inject(AlbumArtistService);

  readonly name = input<string>();
  readonly discogsId = input<string | number>();

  /** Narrow screens: fewer links before "+N mehr", shorter text preview. */
  readonly compact = mediaQuery(COMPACT_QUERY);

  /** Idle without name and discogsId; an unknown artist ends in an error (404). */
  private readonly artistResource = rxResource({
    params: () => lookupParams(this.name(), this.discogsId()),
    stream: ({ params }) =>
      this.albumArtistService.albumArtistGet(
        params.discogsId,
        params.name,
      ) as Observable<AlbumArtist>,
  });

  readonly artist = computed(() =>
    this.artistResource.hasValue() ? this.artistResource.value() : undefined,
  );

  /** True while the box's data is on its way, also when it switches to another entry. */
  readonly loading = computed(() => this.artistResource.isLoading());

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

  private readonly genresAndStyles = computed(() => genresAndStylesOf(this.artist()));
  readonly genres = computed(() => this.genresAndStyles().genres);
  readonly styles = computed(() => this.genresAndStyles().styles);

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
