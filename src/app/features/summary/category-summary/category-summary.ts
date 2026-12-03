import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { CityService, CountryService, GenreService, StyleService } from '../../../api';
import { findCountryShape, loadCountryShapes } from '../../../shared/country-shapes';
import { Category, CategoryKind } from '../../../shared/entry-types';
import {
  descriptionTextsOf,
  featuredLinksOf,
  imageUrlOf,
  rankingOf,
  rankingTagsOf,
  taglineOf,
  yearsOf,
} from '../../../shared/info-entry';
import { DescriptionCarousel } from '../../../ui/description-carousel/description-carousel';
import { InfoMap, MapArea, MapBounds, MapMarker } from '../../../ui/info-map/info-map';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { InfoDecades } from '../parts/info-decades/info-decades';
import { InfoLinks } from '../parts/info-links/info-links';
import { InfoRanking } from '../parts/info-ranking/info-ranking';
import { InfoTags } from '../parts/info-tags/info-tags';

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
 * Returns a loader for one genre, style, city or country through the Swagger client. Call it in
 * an injection context (a field initializer); an unknown name ends in an error (404).
 */
export function injectCategoryLoader(): (query: CategoryQuery) => Observable<Category> {
  const genres = inject(GenreService);
  const styles = inject(StyleService);
  const cities = inject(CityService);
  const countries = inject(CountryService);
  return ({ kind, name, key, iso }) => {
    switch (kind) {
      case 'genre':
        return genres.genreGet(key, name) as Observable<Category>;
      case 'style':
        return styles.styleGet(key, name) as Observable<Category>;
      case 'city':
        return cities.cityGet(key, name) as Observable<Category>;
      case 'country':
        return countries.countryGet(iso, key, name) as Observable<Category>;
    }
  };
}

/** Whether a filter key has a category box of its own. */
export function isCategoryKind(key: string): key is CategoryKind {
  return key in KIND_LABELS;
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
 * Loads the entry from GET /genre, /style, /city or /country by name and shows nothing while
 * loading or when the backend doesn't know it. Every part is optional: countries, for example,
 * often come without texts or image.
 */
@Component({
  selector: 'app-category-summary',
  imports: [
    DescriptionCarousel,
    InfoDecades,
    InfoLinks,
    InfoMap,
    InfoRanking,
    InfoTags,
    LoadingBar,
  ],
  templateUrl: './category-summary.html',
  styleUrl: '../info-box/info-box.scss',
})
export class CategorySummary {
  private readonly loadCategory = injectCategoryLoader();
  private readonly albumFilterService = inject(AlbumFilterService);

  readonly kind = input.required<CategoryKind>();
  readonly name = input<string>();

  private readonly categoryResource = rxResource({
    params: (): CategoryQuery | undefined =>
      this.name() ? { kind: this.kind(), name: this.name() } : undefined,
    stream: ({ params }) => this.loadCategory(params),
  });

  readonly category = computed(() =>
    this.categoryResource.hasValue() ? this.categoryResource.value() : undefined,
  );

  /** True while the box's data is on its way, also when it switches to another entry. */
  readonly loading = computed(() => this.categoryResource.isLoading());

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

  readonly genres = computed(() => rankingTagsOf(this.category()?.genres, true));
  readonly styles = computed(() => rankingTagsOf(this.category()?.styles, false));
  readonly relatedStyles = computed(() =>
    rankingTagsOf(this.category()?.relatedStyles, false),
  );
  readonly typicalStyles = computed(() =>
    rankingTagsOf(this.category()?.typicalStyles, false),
  );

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
   * Places for the map: a city itself, otherwise the cities of the genre, style or country that
   * have coordinates (clickable, they switch to that city; cities of other countries included).
   */
  readonly mapMarkers = computed((): MapMarker[] => {
    const category = this.category();
    if (!category) return [];
    const hasCoordinates = (place: { lat?: number | null; lon?: number | null }) =>
      typeof place.lat === 'number' && typeof place.lon === 'number';
    if (this.kind() === 'city') {
      return hasCoordinates(category)
        ? [
            {
              lat: category.lat!,
              lon: category.lon!,
              label: this.title() ?? '',
              main: true,
            },
          ]
        : [];
    }
    return (category.cities ?? []).filter(hasCoordinates).map(city => ({
      lat: city.lat!,
      lon: city.lon!,
      label: city.name ?? city.key ?? '',
      value: city.name,
      count: city.albums,
    }));
  });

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

  /** A city's own area from the backend ([[south, west], [north, east]]), if valid. */
  readonly mapBounds = computed((): MapBounds | undefined => {
    if (this.kind() !== 'city') return undefined;
    const bounds = this.category()?.['bounds'];
    const valid =
      Array.isArray(bounds) &&
      bounds.length === 2 &&
      bounds.every(
        corner =>
          Array.isArray(corner) &&
          corner.length === 2 &&
          corner.every(n => typeof n === 'number'),
      );
    return valid ? (bounds as MapBounds) : undefined;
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
