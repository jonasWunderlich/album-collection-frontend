import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { PublisherService } from '../../../api';
import { lookupParams, Publisher } from '../../../shared/entry-types';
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
import { FilterLink } from '../../filter/filter-link/filter-link';
import { InfoTags } from '../parts/info-tags/info-tags';
import { PlaceMap } from '../parts/place-map/place-map';

/**
 * Short summary of a publisher (label), shown above the tiles while the publisher filter is set.
 * Loads the label from GET /publisher (by discogsId if known, otherwise by name) and
 * shows nothing while loading or when the backend doesn't know the label.
 */
@Component({
  selector: 'app-publisher-summary',
  imports: [FilterLink, DescriptionCarousel, InfoTags, PlaceMap],
  templateUrl: './publisher-summary.html',
  styleUrl: '../info-box/info-box.scss',
})
export class PublisherSummary {
  private readonly publisherService = inject(PublisherService);

  readonly name = input<string>();
  readonly discogsId = input<string | number>();

  /** Idle without name and discogsId; an unknown label ends in an error (404). */
  private readonly publisherResource = rxResource({
    params: () => lookupParams(this.name(), this.discogsId()),
    stream: ({ params }) =>
      this.publisherService.publisherGet(
        params.discogsId,
        params.name,
      ) as Observable<Publisher>,
  });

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
