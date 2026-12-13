import { Component, computed, inject, signal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { WorldService } from '../../../api';
import { readCookie, writeCookie } from '../../../shared/cookie';
import {
  countryAreas,
  countryNames,
  injectCountryShapes,
} from '../../../shared/country-areas';
import {
  rankingOf,
  SKIPPED_ARTISTS,
  SKIPPED_LABELS,
  taglineOf,
} from '../../../shared/info-entry';
import { loadState, request } from '../../../shared/query';
import { InfoMap, MapMarker } from '../../../ui/info-map/info-map';
import { hasCoordinates } from '../../../ui/info-map/map-geometry';
import { LoadError } from '../../../ui/load-error/load-error';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { InfoDecades } from '../parts/info-decades/info-decades';
import { InfoList } from '../parts/info-list/info-list';

type Projection = 'globe' | 'mercator';

/** Remembers whether the world is shown as a globe or a flat map. */
const PROJECTION_COOKIE = 'world_projection';

function readProjection(): Projection {
  return readCookie(PROJECTION_COOKIE) === 'mercator' ? 'mercator' : 'globe';
}

function storeProjection(projection: Projection): void {
  writeCookie(PROJECTION_COOKIE, projection);
}

/**
 * Overview above the unfiltered wall: the collection's totals, a globe with every country
 * (shaded by albums) and city (sized by albums), albums per decade, the biggest genres and
 * styles and the top artists, labels, countries and cities. Every part filters the wall.
 * Cities sit at their real place; their `country` is where the artists come from.
 */
@Component({
  selector: 'app-world-summary',
  imports: [InfoDecades, InfoMap, InfoList, LoadingBar, LoadError],
  templateUrl: './world-summary.html',
  styleUrls: ['../info-box/info-box.scss', './world-summary.scss'],
})
export class WorldSummary {
  private readonly worldService = inject(WorldService);
  private readonly albumFilterService = inject(AlbumFilterService);

  private readonly worldQuery = injectQuery(() => ({
    queryKey: ['world'],
    queryFn: ({ signal }) => request(this.worldService.worldGet(), signal),
  }));

  /** Globe or flat world map, kept in a cookie. */
  readonly projection = signal<Projection>(readProjection());

  readonly world = this.worldQuery.data;

  /**
   * Loading bar while the box's data is on its way (also when it switches to another entry),
   * the load error with "Nochmal versuchen" when the request failed.
   */
  readonly load = loadState(this.worldQuery);

  private readonly shapes = injectCountryShapes();

  readonly totals = computed(() => this.world()?.totals);

  readonly years = computed(() => {
    const { firstYear, lastYear } = this.totals() ?? {};
    return firstYear && lastYear ? `${firstYear}–${lastYear}` : undefined;
  });

  readonly genres = computed(() => rankingOf(this.world()?.genres));
  readonly styles = computed(() => rankingOf(this.world()?.styles));
  readonly topArtists = computed(() => rankingOf(this.world()?.artists, SKIPPED_ARTISTS));
  readonly topLabels = computed(() => rankingOf(this.world()?.labels, SKIPPED_LABELS));
  /** Countries by their filter value (`code`); `name` is per language there. */
  readonly topCountries = computed(() =>
    rankingOf(
      (this.world()?.countries ?? []).map(({ code, albums }) => ({ code, albums })),
    ),
  );
  readonly topCities = computed(() => rankingOf(this.world()?.cities));

  readonly cities = computed((): MapMarker[] =>
    (this.world()?.cities ?? []).filter(hasCoordinates).map(city => ({
      lat: city.lat,
      lon: city.lon,
      label: city.key ?? city.name ?? '',
      value: city.name,
      count: city.albums,
    })),
  );

  /** Countries with an outline, shaded by albums, labelled with their English name. */
  readonly countries = computed(() =>
    countryAreas(this.world()?.countries, this.shapes(), {
      namesOf: country => countryNames(country.name),
      labelOf: country => taglineOf(country.name) ?? country.code ?? '',
    }),
  );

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
