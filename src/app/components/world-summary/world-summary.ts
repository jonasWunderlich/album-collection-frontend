import { Component, computed, inject, resource } from '@angular/core';
import { AlbumApi } from '../../backend';
import { AlbumFilterService } from '../../services/album-filter-service';
import { findCountryShape, loadCountryShapes } from '../../shared/country-shapes';
import { taglineOf } from '../../shared/info-entry';
import { InfoMap, MapArea, MapMarker } from '../info-map/info-map';
import { SortOptions } from '../types';

/**
 * Overview above the unfiltered wall: the collection's totals and a globe with every country
 * (shaded by albums) and city (sized by albums). A click on either filters the wall.
 * Cities sit at their real place; their `country` is where the artists come from.
 */
@Component({
  selector: 'app-world-summary',
  imports: [InfoMap],
  templateUrl: './world-summary.html',
  styleUrls: ['../info-box/info-box.scss', './world-summary.scss'],
})
export class WorldSummary {
  private readonly albumApi = inject(AlbumApi);
  private readonly albumFilterService = inject(AlbumFilterService);

  private readonly worldResource = this.albumApi.world();

  readonly world = computed(() =>
    this.worldResource.hasValue() ? this.worldResource.value() : undefined,
  );

  private readonly shapes = resource({ loader: () => loadCountryShapes() });

  readonly totals = computed(() => this.world()?.totals);

  readonly years = computed(() => {
    const { firstYear, lastYear } = this.totals() ?? {};
    return firstYear && lastYear ? `${firstYear}–${lastYear}` : undefined;
  });

  readonly cities = computed((): MapMarker[] =>
    (this.world()?.cities ?? [])
      .filter(city => typeof city.lat === 'number' && typeof city.lon === 'number')
      .map(city => ({
        lat: city.lat!,
        lon: city.lon!,
        label: city.key ?? city.name ?? '',
        value: city.name,
        count: city.albums,
      })),
  );

  /**
   * Countries with an outline. Spellings that share one outline ("Germany", "germany") are
   * added up and filter by the biggest one; countries without an outline are left out.
   */
  readonly countries = computed((): MapArea[] => {
    const shapes = this.shapes.hasValue() ? this.shapes.value() : undefined;
    if (!shapes) return [];
    const byShape = new Map<object, MapArea & { best: number }>();
    for (const country of this.world()?.countries ?? []) {
      const names =
        typeof country.name === 'object' && country.name
          ? Object.values(country.name)
          : [country.name];
      const shape = findCountryShape(shapes, [country.code, ...names]);
      if (!shape || !country.code) continue;
      const albums = country.albums ?? 0;
      const area = byShape.get(shape);
      if (!area) {
        const label = taglineOf(country.name) ?? country.code;
        byShape.set(shape, {
          shape,
          label,
          value: country.code,
          count: albums,
          best: albums,
        });
      } else {
        area.count = (area.count ?? 0) + albums;
        if (albums > area.best) {
          area.best = albums;
          area.value = country.code;
          area.label = taglineOf(country.name) ?? country.code;
        }
      }
    }
    return [...byShape.values()];
  });

  showCity(city: string): void {
    this.albumFilterService.replaceFilters({
      city,
      sortBy: SortOptions.releaseYear,
      sortDir: 'desc',
    });
  }

  showCountry(country: string): void {
    this.albumFilterService.replaceFilters({
      country,
      sortBy: SortOptions.releaseYear,
      sortDir: 'desc',
    });
  }
}
