import { Component, computed, inject, resource, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { WorldService } from '../../../api';
import { findCountryShape, loadCountryShapes } from '../../../shared/country-shapes';
import { World } from '../../../shared/entry-types';
import { rankingOf, rankingTagsOf, taglineOf } from '../../../shared/info-entry';
import { InfoMap, MapArea, MapMarker } from '../../../ui/info-map/info-map';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { InfoDecades } from '../parts/info-decades/info-decades';
import { InfoRanking } from '../parts/info-ranking/info-ranking';
import { InfoTags } from '../parts/info-tags/info-tags';

type Projection = 'globe' | 'mercator';

/** Remembers whether the world is shown as a globe or a flat map. */
const PROJECTION_COOKIE = 'world_projection';

function readProjection(): Projection {
  const match = document.cookie.match(new RegExp(`(?:^|; )${PROJECTION_COOKIE}=([^;]*)`));
  return match?.[1] === 'mercator' ? 'mercator' : 'globe';
}

function storeProjection(projection: Projection): void {
  const expires = new Date();
  expires.setFullYear(expires.getFullYear() + 1);
  document.cookie = `${PROJECTION_COOKIE}=${projection}; expires=${expires.toUTCString()}; path=/; SameSite=Strict`;
}

/**
 * Overview above the unfiltered wall: the collection's totals, a globe with every country
 * (shaded by albums) and city (sized by albums), albums per decade, the biggest genres and
 * styles and the top artists, labels, countries and cities. Every part filters the wall.
 * Cities sit at their real place; their `country` is where the artists come from.
 */
@Component({
  selector: 'app-world-summary',
  imports: [InfoDecades, InfoMap, InfoRanking, InfoTags, LoadingBar],
  templateUrl: './world-summary.html',
  styleUrls: ['../info-box/info-box.scss', './world-summary.scss'],
})
export class WorldSummary {
  private readonly worldService = inject(WorldService);
  private readonly albumFilterService = inject(AlbumFilterService);

  private readonly worldResource = rxResource({
    stream: () => this.worldService.worldGet() as Observable<World>,
  });

  /** Globe or flat world map, kept in a cookie. */
  readonly projection = signal<Projection>(readProjection());

  readonly world = computed(() =>
    this.worldResource.hasValue() ? this.worldResource.value() : undefined,
  );

  /** True while the box's data is on its way, also when it switches to another entry. */
  readonly loading = computed(() => this.worldResource.isLoading());

  private readonly shapes = resource({ loader: () => loadCountryShapes() });

  readonly totals = computed(() => this.world()?.totals);

  readonly years = computed(() => {
    const { firstYear, lastYear } = this.totals() ?? {};
    return firstYear && lastYear ? `${firstYear}–${lastYear}` : undefined;
  });

  readonly genres = computed(() => rankingTagsOf(this.world()?.genres, true));
  readonly styles = computed(() => rankingTagsOf(this.world()?.styles, false));
  readonly topArtists = computed(() =>
    rankingOf(this.world()?.artists, ['Various', 'Various Artists']),
  );
  readonly topLabels = computed(() => rankingOf(this.world()?.labels, ['Not On Label']));
  /** Countries by their filter value (`code`); `name` is per language there. */
  readonly topCountries = computed(() =>
    rankingOf(
      (this.world()?.countries ?? []).map(({ code, albums }) => ({ code, albums })),
    ),
  );
  readonly topCities = computed(() => rankingOf(this.world()?.cities));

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

  setProjection(projection: Projection): void {
    this.projection.set(projection);
    storeProjection(projection);
  }

  /** Map clicks add the place to the filters (see LINK_BEHAVIOR.map). */
  showCity(city: string): void {
    this.albumFilterService.follow('map', { city });
  }

  showCountry(country: string): void {
    this.albumFilterService.follow('map', { country });
  }
}
