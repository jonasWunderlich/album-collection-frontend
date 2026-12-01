import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { AlbumApi } from '../../backend';
import { descriptionTextsOf, imageUrlOf, namesOf } from '../../shared/description-text';
import { AlbumTileFilterLink } from '../album-tile-filter-link/album-tile-filter-link';
import { DescriptionCarousel } from '../description-carousel/description-carousel';

/**
 * Short summary of a publisher (label), shown above the tiles while the publisher filter is set.
 * Loads the label from GET /publisher (by discogsId if known, otherwise by name) and
 * shows nothing while loading or when the backend doesn't know the label.
 */
@Component({
  selector: 'app-publisher-summary',
  imports: [AlbumTileFilterLink, DescriptionCarousel],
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

  /** e.g. "Germany · since 1992". */
  readonly meta = computed(() => {
    const publisher = this.publisher();
    const since = publisher?.firstYear ? `since ${publisher.firstYear}` : undefined;
    return [publisher?.type, publisher?.country, since].filter(Boolean).join(' · ');
  });

  readonly sublabels = computed(() => namesOf(this.publisher()?.sublabels));

  readonly imageUrl = computed(() => imageUrlOf(this.publisher()));

  /** Hides the image when it can't be loaded; starts over for each new image. */
  readonly imageFailed = linkedSignal({
    source: this.imageUrl,
    computation: () => false,
  });

  readonly descriptions = computed(() => descriptionTextsOf(this.publisher()));

  /** Links from the file; falls back to Discogs when only the id is known. */
  readonly links = computed(() => {
    const publisher = this.publisher();
    const links = (publisher?.links ?? [])
      .filter(link => !!link?.url)
      .map(link => ({ label: link.portal || 'Link', url: link.url! }));
    if (!links.length && publisher?.discogsId) {
      links.push({
        label: 'discogs',
        url: `https://www.discogs.com/label/${publisher.discogsId}`,
      });
    }
    return links;
  });
}
