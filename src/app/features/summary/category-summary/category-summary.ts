import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { Observable } from 'rxjs';
import { CityService, CountryService, GenreService, StyleService } from '../../../api';
import { findCountryShape, loadCountryShapes } from '../../../shared/country-shapes';
import { Category, CategoryKind, Venue } from '../../../shared/entry-types';
import {
  descriptionTextsOf,
  featuredLinksOf,
  imageUrlOf,
  rankingOf,
  taglineOf,
  yearsOf,
} from '../../../shared/info-entry';
import { loadState, request } from '../../../shared/query';
import { DescriptionCarousel } from '../../../ui/description-carousel/description-carousel';
import { InfoMap, MapArea, MapBounds, MapMarker } from '../../../ui/info-map/info-map';
import { LoadError } from '../../../ui/load-error/load-error';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { InfoDecades } from '../parts/info-decades/info-decades';
import { InfoLinks } from '../parts/info-links/info-links';
import { InfoList } from '../parts/info-list/info-list';

/** What GET /genre, /style, /city and /country look an entry up by (all exact, case-insensitive). */
export interface CategoryQuery {
  kind: CategoryKind;
  name?: string;
  /** City or country key, e.g. "Osaka, Japan". */
  key?: string;
  /** Country only, e.g. "JP". */
  iso?: string;
}

/**
 * One genre, style, city or country through the Swagger client, from the shared query cache (so
 * a city box and an artist's map share one request). Idle while `query` returns undefined; an
 * unknown name ends in an error (404). Call it in an injection context (a field initializer).
 */
export function injectCategoryQuery(query: () => CategoryQuery | undefined) {
  const load = injectCategoryLoader();
  return injectQuery(() => {
    const params = query();
    return {
      queryKey: ['category', params] as const,
      enabled: !!params,
      queryFn: ({ signal }: { signal: AbortSignal }) => request(load(params!), signal),
    };
  });
}

function injectCategoryLoader(): (query: CategoryQuery) => Observable<Category> {
  const genres = inject(GenreService);
  const styles = inject(StyleService);
  const cities = inject(CityService);
  const countries = inject(CountryService);
  return ({ kind, name, key, iso }) => {
    switch (kind) {
      case 'genre':
        return genres.genreGet({ key, name }) as Observable<Category>;
      case 'style':
        return styles.styleGet({ key, name }) as Observable<Category>;
      case 'city':
        return cities.cityGet({ key, name }) as Observable<Category>;
      case 'country':
        return countries.countryGet({ iso, key, name }) as Observable<Category>;
    }
  };
}

const KIND_LABELS: Record<CategoryKind, string> = {
  genre: 'Genre',
  style: 'Style',
  city: 'City',
  country: 'Country',
};

/** Placeholder names in the rankings that aren't worth a filter link. */
const SKIPPED_ARTISTS = ['Various', 'Various Artists'];
const SKIPPED_LABELS = ['Not On Label'];

/**
 * Summary of a genre, style, city or country, shown above the tiles while that filter is set.
 * Loads the entry from GET /genre, /style, /city or /country by name and shows only a loading
 * bar while loading, nothing when the backend doesn't know it (404) and the load error when the
 * request failed. Every part is optional: countries, for example,
 * often come without texts or image.
 */
@Component({
  selector: 'app-category-summary',
  imports: [
    DescriptionCarousel,
    InfoDecades,
    InfoLinks,
    InfoMap,
    InfoList,
    LoadingBar,
    LoadError,
  ],
  templateUrl: './category-summary.html',
  styleUrl: '../info-box/info-box.scss',
})
export class CategorySummary {
  private readonly albumFilterService = inject(AlbumFilterService);

  readonly kind = input.required<CategoryKind>();
  readonly name = input<string>();

  private readonly categoryQuery = injectCategoryQuery(() =>
    this.name() ? { kind: this.kind(), name: this.name() } : undefined,
  );

  readonly category = this.categoryQuery.data;

  /**
   * Loading bar while the box's data is on its way (also when it switches to another entry),
   * the load error with "Nochmal versuchen" when the request failed.
   */
  readonly load = loadState(this.categoryQuery);

  readonly kindLabel = computed(() => KIND_LABELS[this.kind()]);

  /** Countries carry their name per language ({ "en": "Germany" }). */
  readonly title = computed(() => taglineOf(this.category()?.name) ?? this.name());

  readonly tagline = computed(() => taglineOf(this.category()?.description));

  /**
   * Genre/style: "Genre · since 1948 in GB, US"; city: "City · Osaka Prefecture, Japan";
   * country: "Country · DE".
   */
  readonly meta = computed(() => {
    const category = this.category();
    const origin = category?.origin;
    const originYear = origin?.year ? `since ${origin.year}` : undefined;
    const originCountries = origin?.countries?.length
      ? `in ${origin.countries.join(', ')}`
      : undefined;
    const place = [taglineOf(category?.region), category?.country]
      .filter(Boolean)
      .join(', ');
    return [
      [category?.flag, this.kindLabel()].filter(Boolean).join(' '),
      [originYear, originCountries].filter(Boolean).join(' '),
      place,
      category?.iso,
    ]
      .filter(Boolean)
      .join(' · ');
  });

  readonly imageUrl = computed(() => imageUrlOf(this.category()));

  /** Hides the image when it can't be loaded; starts over for each new image. */
  readonly imageFailed = linkedSignal({
    source: this.imageUrl,
    computation: () => false,
  });

  /** Wikipedia, Discogs, MusicBrainz … plus a map link for places with coordinates. */
  readonly links = computed(() => {
    const category = this.category();
    const links = featuredLinksOf(category);
    const { lat, lon } = category ?? {};
    if (typeof lat === 'number' && typeof lon === 'number') {
      links.push({
        label: 'Karte',
        url: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=11/${lat}/${lon}`,
      });
    }
    return links;
  });

  readonly years = computed(() => {
    const category = this.category();
    const from = category?.firstYear;
    const to = category?.lastYear;
    if (from && to) return from === to ? `${from}` : `${from}–${to}`;
    return yearsOf(from, to);
  });

  readonly descriptions = computed(() => descriptionTextsOf(this.category()));

  readonly genres = computed(() => rankingOf(this.category()?.genres));
  readonly styles = computed(() => rankingOf(this.category()?.styles));
  readonly relatedStyles = computed(() => rankingOf(this.category()?.relatedStyles));
  readonly typicalStyles = computed(() => rankingOf(this.category()?.typicalStyles));

  readonly parentGenres = computed(() => rankingOf(this.category()?.parentGenres));
  readonly subgenres = computed(() => rankingOf(this.category()?.subgenres));

  readonly topArtists = computed(() =>
    rankingOf(this.category()?.topArtists, SKIPPED_ARTISTS),
  );
  readonly topLabels = computed(() =>
    rankingOf(this.category()?.topLabels, SKIPPED_LABELS),
  );
  readonly countries = computed(() => rankingOf(this.category()?.countries));
  readonly cities = computed(() => rankingOf(this.category()?.cities));

  readonly sceneArtists = computed(() => rankingOf(this.category()?.scene?.artists));
  readonly sceneLabels = computed(() => rankingOf(this.category()?.scene?.labels));

  /**
   * Places for the map: a city's venues (name, type and years on hover or tap), otherwise the
   * cities of the genre, style or country that have coordinates (clickable, they switch to that
   * city; cities of other countries included).
   */
  readonly mapMarkers = computed((): MapMarker[] => {
    const category = this.category();
    if (!category) return [];
    if (this.kind() === 'city') return this.venues();
    return (category.cities ?? []).filter(hasCoordinates).map(city => ({
      lat: city.lat!,
      lon: city.lon!,
      label: city.name ?? city.key ?? '',
      value: city.name,
      count: city.albums,
    }));
  });

  /** A city's venues with coordinates, closed ones paler. */
  private readonly venues = computed((): MapMarker[] =>
    (this.category()?.venues ?? []).filter(hasCoordinates).map(venue => {
      const years = venueYears(venue);
      const type = venue.type && venue.type !== 'Venue' ? venue.type : '';
      return {
        lat: venue.lat!,
        lon: venue.lon!,
        label: venue.name || venue.nameDe || '',
        detail: [type, years].filter(Boolean).join(' · '),
        faded: !!venue.historic || !!venue.closed,
      };
    }),
  );

  /** Country outlines, only loaded for a country box. */
  private readonly shapes = resource({
    params: () => (this.kind() === 'country' ? true : undefined),
    loader: () => loadCountryShapes(),
  });

  /**
   * A country's own outline, which also frames its map: the backend's country `bounds` are
   * derived from its cities and can point anywhere, so they are not used.
   */
  readonly mapAreas = computed((): MapArea[] => {
    const category = this.category();
    const shapes = this.shapes.hasValue() ? this.shapes.value() : undefined;
    if (!category || !shapes) return [];
    const names =
      typeof category.name === 'object' && category.name
        ? Object.values(category.name)
        : [category.name];
    const shape = findCountryShape(shapes, [
      category.code,
      category.iso,
      ...names,
      this.name(),
    ]);
    return shape ? [{ shape, label: this.title() ?? '', main: true }] : [];
  });

  /**
   * What a city's map is framed on: its venues, or the city's own area from the backend
   * ([[south, west], [north, east]]) when it has none. Venues far outside the city's area
   * (wrong geocodes) don't widen the frame.
   */
  readonly mapBounds = computed((): MapBounds | undefined => {
    if (this.kind() !== 'city') return undefined;
    const bounds = this.category()?.bounds;
    const valid =
      Array.isArray(bounds) &&
      bounds.length === 2 &&
      bounds.every(
        corner =>
          Array.isArray(corner) &&
          corner.length === 2 &&
          corner.every(n => typeof n === 'number'),
      );
    const city = valid ? (bounds as MapBounds) : undefined;
    const venues = this.venues().filter(venue => !city || isNear(venue, city));
    if (!venues.length) return city;
    const lats = venues.map(venue => venue.lat);
    const lons = venues.map(venue => venue.lon);
    return [
      [Math.min(...lats), Math.min(...lons)],
      [Math.max(...lats), Math.max(...lons)],
    ];
  });

  /** Closest zoom when centering: a city up close, a country or the cities of a genre wider. */
  readonly mapMaxZoom = computed(
    () => ({ city: 11, country: 6, genre: 5, style: 5 })[this.kind()],
  );

  /** A click on a city on the map adds that city to the filters (see LINK_BEHAVIOR.map). */
  showCity(city: string): void {
    this.albumFilterService.follow('map', { city });
  }
}

function hasCoordinates(place: { lat?: number | null; lon?: number | null }): boolean {
  return typeof place.lat === 'number' && typeof place.lon === 'number';
}

/** "1973–2006", "since 2008", "until 2016" or "" (the backend sends years as text). */
function venueYears(venue: Venue): string {
  const opened = venue.opened?.trim();
  const closed = venue.closed?.trim();
  if (opened && closed) return `${opened}–${closed}`;
  if (opened) return `since ${opened}`;
  if (closed) return `until ${closed}`;
  return '';
}

/** Within the area or no further from it than half its size. */
function isNear(
  point: { lat: number; lon: number },
  [[s, w], [n, e]]: MapBounds,
): boolean {
  const lat = (n - s) / 2;
  const lon = (e - w) / 2;
  return (
    point.lat >= s - lat &&
    point.lat <= n + lat &&
    point.lon >= w - lon &&
    point.lon <= e + lon
  );
}
