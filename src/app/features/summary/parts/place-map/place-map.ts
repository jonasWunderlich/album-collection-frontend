import { Component, computed, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { InfoMap, MapBounds, MapMarker } from '../../../../ui/info-map/info-map';
import {
  CategoryQuery,
  injectCategoryLoader,
} from '../../category-summary/category-summary';

/**
 * Map of where an artist or label comes from. Looks the place up in GET /city (by name) and
 * shows it as a marker; without a known city it falls back to the country's area from
 * GET /country (an ISO code like "GB" or a name). Shows nothing when neither is known.
 */
@Component({
  selector: 'app-place-map',
  imports: [InfoMap],
  template: `
    @if (marker() || countryBounds()) {
      <app-info-map
        [markers]="marker() ? [marker()!] : []"
        [bounds]="marker() ? undefined : countryBounds()"
        [maxZoom]="marker() ? 9 : 5"
      />
    }
  `,
  // Passes the height of the info box column on to the map
  styles: ':host { display: flex; flex-direction: column; } app-info-map { flex: 1; }',
})
export class PlaceMap {
  private readonly loadCategory = injectCategoryLoader();

  /** City name, e.g. "London". */
  readonly city = input<string | null>();
  /** Country as ISO code ("GB") or name ("United Kingdom"). */
  readonly country = input<string | null>();

  private readonly cityResource = rxResource({
    params: (): CategoryQuery | undefined => {
      const name = this.city()?.trim();
      return name ? { kind: 'city', name } : undefined;
    },
    stream: ({ params }) => this.loadCategory(params),
  });

  readonly marker = computed((): MapMarker | undefined => {
    const city = this.cityResource.hasValue() ? this.cityResource.value() : undefined;
    if (typeof city?.lat !== 'number' || typeof city?.lon !== 'number') return undefined;
    const name = typeof city.name === 'string' ? city.name : (this.city() ?? '');
    return { lat: city.lat, lon: city.lon, label: name, main: true };
  });

  /** Only asked for once the city is unknown, so the usual case costs one request. */
  private readonly countryResource = rxResource({
    params: (): CategoryQuery | undefined => {
      const country = this.country()?.trim();
      const cityDone = !this.city()?.trim() || this.cityResource.status() === 'error';
      if (!country || !cityDone) return undefined;
      return /^[A-Za-z]{2}$/.test(country)
        ? { kind: 'country', iso: country }
        : { kind: 'country', name: country };
    },
    stream: ({ params }) => this.loadCategory(params),
  });

  readonly countryBounds = computed((): MapBounds | undefined => {
    const bounds = this.countryResource.hasValue()
      ? this.countryResource.value()?.['bounds']
      : undefined;
    return Array.isArray(bounds) &&
      bounds.length === 2 &&
      bounds.flat().length === 4 &&
      bounds.flat().every(n => typeof n === 'number')
      ? (bounds as MapBounds)
      : undefined;
  });
}
