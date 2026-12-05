import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { Observable } from 'rxjs';
import { AlbumArtistService, PublisherService } from '../../../api';
import { AlbumArtist, lookupParams, Publisher } from '../../../shared/entry-types';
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
import { request } from '../../../shared/query';
import { DescriptionCarousel } from '../../../ui/description-carousel/description-carousel';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { InfoLinks } from '../parts/info-links/info-links';
import { InfoList } from '../parts/info-list/info-list';
import { PlaceMap } from '../parts/place-map/place-map';

/** The filters with an entity box: an album artist (GET /albumArtist) or a label (GET /publisher). */
export type EntityKind = 'albumArtist' | 'publisher';

/** Whether a filter key has an entity box of its own. */
export function isEntityKind(key: string): key is EntityKind {
  return key === 'albumArtist' || key === 'publisher';
}

type Entity = AlbumArtist & Publisher;

/** What differs between the artist and the label box; the template is the same for both. */
interface EntityConfig {
  ariaLabel: string;
  discogsPath: 'artist' | 'label';
  /** e.g. "Group · London, United Kingdom · since 1962" or "Original Production · Wandsworth · since 1980 · LC 05807". */
  meta: (entry: Entity) => unknown[];
  /** Where the map looks the entry up. */
  place: (entry: Entity) => { city?: string | null; country?: string | null };
  /** The artist box always keeps its stats row; the label box only with a rating. */
  alwaysStats: boolean;
}

const CONFIG: Record<EntityKind, EntityConfig> = {
  albumArtist: {
    ariaLabel: 'Album artist',
    discogsPath: 'artist',
    meta: artist => [
      artist.type,
      [artist.foundedIn, artist.area || artist.country].filter(Boolean).join(', '),
      lifeOf(artist.born, artist.died) ?? yearsOf(artist.founded, artist.dissolved),
    ],
    place: artist => ({ city: artist.foundedIn, country: artist.country || artist.area }),
    alwaysStats: true,
  },
  publisher: {
    ariaLabel: 'Label',
    discogsPath: 'label',
    meta: label => [
      label.type,
      label.area || label.country,
      yearsOf(label.founded ?? label.firstYear, label.dissolved),
      label.labelCode,
    ],
    place: label => ({ city: label.area, country: label.country }),
    alwaysStats: false,
  },
};

/**
 * Short summary of an album artist or a label, shown above the tiles while that filter comes
 * first. Loads the entry from GET /albumArtist or /publisher (by discogsId if known, otherwise
 * by name) and shows nothing while loading or when the backend doesn't know it.
 */
@Component({
  selector: 'app-entity-summary',
  imports: [FilterLink, DescriptionCarousel, InfoList, PlaceMap, LoadingBar, InfoLinks],
  templateUrl: './entity-summary.html',
  styleUrl: '../info-box/info-box.scss',
})
export class EntitySummary {
  private readonly albumArtistService = inject(AlbumArtistService);
  private readonly publisherService = inject(PublisherService);

  readonly kind = input.required<EntityKind>();
  readonly name = input<string>();
  readonly discogsId = input<string | number>();

  readonly config = computed(() => CONFIG[this.kind()]);

  /** Narrow screens: fewer links before "+N mehr", shorter text preview. */
  readonly compact = mediaQuery(COMPACT_QUERY);

  /** Idle without name and discogsId; an unknown entry ends in an error (404). */
  private readonly entityQuery = injectQuery(() => {
    const lookup = lookupParams(this.name(), this.discogsId());
    return {
      queryKey: [this.kind(), lookup] as const,
      enabled: !!lookup,
      queryFn: ({ queryKey: [kind, params], signal }) =>
        request(
          (kind === 'albumArtist'
            ? this.albumArtistService.albumArtistGet(params?.discogsId, params?.name)
            : this.publisherService.publisherGet(
                params?.discogsId,
                params?.name,
              )) as Observable<Entity>,
          signal,
        ),
    };
  });

  readonly entity = this.entityQuery.data;

  /** True while the box's data is on its way, also when it switches to another entry. */
  readonly loading = this.entityQuery.isLoading;

  readonly meta = computed(() => {
    const entity = this.entity();
    return entity ? this.config().meta(entity).filter(Boolean).join(' · ') : '';
  });

  readonly place = computed(() => {
    const entity = this.entity();
    return entity ? this.config().place(entity) : {};
  });

  readonly tagline = computed(() => taglineOf(this.entity()?.description));

  readonly imageUrl = computed(() => imageUrlOf(this.entity()));

  /** Hides the image when it can't be loaded; starts over for each new image. */
  readonly imageFailed = linkedSignal({
    source: this.imageUrl,
    computation: () => false,
  });

  readonly links = computed(() =>
    featuredLinksOf(this.entity(), this.config().discogsPath),
  );

  private readonly genresAndStyles = computed(() => genresAndStylesOf(this.entity()));
  readonly genres = computed(() => this.genresAndStyles().genres);
  readonly styles = computed(() => this.genresAndStyles().styles);

  readonly descriptions = computed(() => descriptionTextsOf(this.entity()));

  /** Ratings per source (older artist format: { "musicbrainz": { average, votes } }). */
  readonly communityRatings = computed(() =>
    Object.entries(this.entity()?.communityRatings ?? {})
      .filter(([, rating]) => typeof rating?.average === 'number')
      .map(([source, rating]) => ({ source, ...rating })),
  );

  readonly showStats = computed(() => {
    const entity = this.entity();
    return (
      this.config().alwaysStats ||
      typeof entity?.myRating === 'number' ||
      typeof entity?.communityRating === 'number'
    );
  });

  readonly members = computed(() => namesOf(this.entity()?.members));

  readonly memberOf = computed(() => namesOf(this.entity()?.memberOf));

  readonly sublabels = computed(() =>
    namesOf(this.entity()?.sublabels).map(name => ({ value: name, label: name })),
  );
}
