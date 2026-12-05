import { Component, computed, input, resource } from '@angular/core';
import { findCountryShape, loadCountryShapes } from '../../../../shared/country-shapes';
import { InfoMap, MapArea, MapMarker } from '../../../../ui/info-map/info-map';
import { injectCategoryQuery } from '../../category-summary/category-summary';

/**
 * Map of where an artist or label comes from. Looks the place up in GET /city (by name) and
 * shows it as a marker; when the city is unknown or has no coordinates it falls back to the
 * country's outline (GET /country by ISO code like "GB" or a name gives the names to find it).
 * The map leaves itself out when neither can be drawn.
 */
@Component({
  selector: 'app-place-map',
  imports: [InfoMap],
  template: `
    <app-info-map
      [markers]="marker() ? [marker()!] : []"
      [areas]="marker() ? [] : countryArea()"
      [maxZoom]="marker() ? 9 : 5"
    />
  `,
  // Passes the height of the info box column on to the map
  styles: ':host { display: flex; flex-direction: column; } app-info-map { flex: 1; }',
})
export class PlaceMap {
  /** City name, e.g. "London". */
  readonly city = input<string | null>();
  /** Country as ISO code ("GB") or name ("United Kingdom"). */
  readonly country = input<string | null>();

  private readonly cityQuery = injectCategoryQuery(() => {
    const name = this.city()?.trim();
    return name ? { kind: 'city', name } : undefined;
  });

  readonly marker = computed((): MapMarker | undefined => {
    const city = this.cityQuery.data();
    if (typeof city?.lat !== 'number' || typeof city?.lon !== 'number') return undefined;
    const name = typeof city.name === 'string' ? city.name : (this.city() ?? '');
    return { lat: city.lat, lon: city.lon, label: name, main: true };
  });

  /** Only asked for once the city can't be placed, so the usual case costs one request. */
  private readonly countryQuery = injectCategoryQuery(() => {
    const country = this.country()?.trim();
    const cityDone =
      !this.city()?.trim() ||
      this.cityQuery.isError() ||
      (this.cityQuery.isSuccess() && !this.marker());
    if (!country || !cityDone) return undefined;
    return /^[A-Za-z]{2}$/.test(country)
      ? { kind: 'country', iso: country }
      : { kind: 'country', name: country };
  });

  /** Country outlines, only loaded once a country is needed. */
  private readonly shapes = resource({
    params: () => (this.countryQuery.data() ? true : undefined),
    loader: () => loadCountryShapes(),
  });

  /**
   * The country's outline, which also frames the map. The backend's country `bounds` come from
   * its cities and can point anywhere, so they are not used.
   */
  readonly countryArea = computed((): MapArea[] => {
    const country = this.countryQuery.data();
    const shapes = this.shapes.hasValue() ? this.shapes.value() : undefined;
    if (!country || !shapes) return [];
    const names =
      typeof country['name'] === 'object' && country['name']
        ? Object.values(country['name'] as Record<string, string>)
        : [country['name'] as string | undefined];
    const shape = findCountryShape(shapes, [
      country['code'] as string | undefined,
      country['iso'] as string | undefined,
      ...names,
      this.country(),
    ]);
    const label = names.find(Boolean) ?? this.country() ?? '';
    return shape ? [{ shape, label, main: true }] : [];
  });
}
