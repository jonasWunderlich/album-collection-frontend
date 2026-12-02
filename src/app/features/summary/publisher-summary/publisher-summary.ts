import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { AlbumApi } from '../../../backend';
import {
  descriptionTextsOf,
  featuredLinksOf,
  imageUrlOf,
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
 * Short summary of a publisher (label), shown above the tiles while the publisher filter is set.
 * Loads the label from GET /publisher (by discogsId if known, otherwise by name) and
 * shows nothing while loading or when the backend doesn't know the label.
 */
@Component({
  selector: 'app-publisher-summary',
  imports: [AlbumTileFilterLink, DescriptionCarousel, InfoTags, PlaceMap],
  templateUrl: './publisher-summary.html',
  styleUrl: '../info-box/info-box.scss',
})
export class PublisherSummary {
  private readonly albumApi = inject(AlbumApi);

  readonly name = input<string>();
  readonly discogsId = input<string | number>();

  private readonly publisherResource = this.albumApi.publisher(() => ({
    name: this.name(),
    discogsId: this.discogsId(),
  }));

  readonly publisher = computed(() =>
    this.publisherResource.hasValue() ? this.publisherResource.value() : undefined,
  );

  /** e.g. "Original Production · Wandsworth · since 1980 · LC 05807". */
  readonly meta = computed(() => {
    const publisher = this.publisher();
    return [
      publisher?.type,
      publisher?.area || publisher?.country,
      yearsOf(publisher?.founded ?? publisher?.firstYear, publisher?.dissolved),
      publisher?.labelCode,
    ]
      .filter(Boolean)
      .join(' · ');
  });

  readonly tagline = computed(() => taglineOf(this.publisher()?.description));

  readonly imageUrl = computed(() => imageUrlOf(this.publisher()));

  /** Hides the image when it can't be loaded; starts over for each new image. */
  readonly imageFailed = linkedSignal({
    source: this.imageUrl,
    computation: () => false,
  });

  readonly links = computed(() => featuredLinksOf(this.publisher(), 'label'));

  readonly tags = computed(() => tagsOf(this.publisher()));

  readonly sublabels = computed(() => namesOf(this.publisher()?.sublabels));

  readonly descriptions = computed(() => descriptionTextsOf(this.publisher()));
}
