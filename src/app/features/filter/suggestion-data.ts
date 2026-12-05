import { computed, inject, linkedSignal, Service, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, map, Observable, of, switchMap } from 'rxjs';
import { Album, AlbumsService, WorldService } from '../../api';
import { CategoryCount, World } from '../../shared/entry-types';
import { AlbumFilterService } from './album-filter-service';
import { CATEGORY_KEYS } from './filter-definitions';
import { CatalogEntry } from './search-suggestions';
import { AlbumFilter, CategoryKey } from './types';

/** Albums fetched per search for the suggestions. */
const SEARCH_SIZE = 60;
/** Wait this long after the last key before searching for suggestions. */
const DEBOUNCE_MS = 250;
/** Letters searched for when the whole text finds nothing (probably a typo). */
const FALLBACK_LENGTH = 3;

function name(entry: CategoryCount): string | undefined {
  return typeof entry.name === 'string' ? entry.name : undefined;
}

/** Turns the lists of GET /world into catalog entries for the suggestions. */
export function catalogOf(world: World | undefined): CatalogEntry[] {
  if (!world) return [];
  const entries: CatalogEntry[] = [];
  const add = (key: CategoryKey, list: CategoryCount[] | undefined) => {
    for (const entry of list ?? []) {
      const value = name(entry);
      if (value) entries.push({ key, value, albums: entry.albums });
    }
  };
  add('genre', world.genres);
  add('style', world.styles);
  add('publisher', world.labels);
  add('albumArtist', world.artists);
  add('city', world.cities);
  for (const country of world.countries ?? []) {
    if (!country.code) continue;
    const label =
      typeof country.name === 'object' && country.name
        ? (country.name['de'] ?? country.name['en'] ?? Object.values(country.name)[0])
        : country.name;
    entries.push({
      key: 'country',
      value: country.code,
      label: label || country.code,
      albums: country.albums,
    });
  }
  return entries;
}

/**
 * Data the search suggestions need besides the loaded wall: a search of the whole collection
 * that ignores the category filters (so a set artist can be replaced by another one), and the
 * collection's known genres, styles, places, top labels and artists from GET /world (so typos
 * still find them). Both load only once the search field is used.
 */
@Service()
export class SuggestionData {
  private readonly albumsService = inject(AlbumsService);
  private readonly worldService = inject(WorldService);
  private readonly filters = inject(AlbumFilterService);

  /** Set on the first focus of the search field; nothing loads before. */
  private readonly wanted = signal(false);

  private readonly query = toSignal(
    toObservable(
      computed(() => {
        const { search, ...filter } = this.filters.filter();
        for (const key of CATEGORY_KEYS) delete filter[key];
        return { search: search?.trim() ?? '', filter };
      }),
    ).pipe(
      debounceTime(DEBOUNCE_MS),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    ),
  );

  private readonly searchResource = rxResource({
    params: () => {
      const query = this.query();
      return this.wanted() && query && query.search.length >= 2 ? query : undefined;
    },
    stream: ({ params }) =>
      this.search(params.search, params.filter).pipe(
        switchMap(albums =>
          albums.length === 0 && params.search.length > FALLBACK_LENGTH
            ? this.search(params.search.slice(0, FALLBACK_LENGTH), params.filter)
            : of(albums),
        ),
      ),
  });

  private readonly worldResource = rxResource({
    params: () => (this.wanted() ? true : undefined),
    stream: () => this.worldService.worldGet() as Observable<World>,
  });

  /** Albums of the last suggestion search; kept while the next one loads. */
  readonly albums = linkedSignal<{ albums?: Album[]; loading: boolean }, Album[]>({
    source: () => ({
      albums: this.searchResource.hasValue() ? this.searchResource.value() : undefined,
      loading: this.searchResource.isLoading(),
    }),
    computation: ({ albums, loading }, previous) =>
      albums ?? (loading && previous ? previous.value : []),
  });

  readonly catalog = computed(() =>
    catalogOf(this.worldResource.hasValue() ? this.worldResource.value() : undefined),
  );

  load(): void {
    this.wanted.set(true);
  }

  private search(search: string, f: Omit<AlbumFilter, 'search'>): Observable<Album[]> {
    return this.albumsService
      .albumsGet(
        f.addedDateFrom,
        f.addedDateTo,
        undefined, // albumArtist
        f.artist,
        undefined, // city
        undefined, // country
        f.decade,
        f.fan,
        f.favorite,
        undefined, // genre
        f.hasVideo,
        undefined, // lastPlayedDateFrom
        undefined, // lastPlayedDateTo
        f.owned,
        0,
        undefined, // publisher
        f.rating,
        f.ratingMax,
        f.ratingMin,
        f.reissue,
        f.releaseDateFrom,
        f.releaseDateTo,
        f.releaseYear,
        search,
        SEARCH_SIZE,
        'popularity',
        'desc',
        undefined, // style
        f.tino,
        f.title,
        f.wire,
        f.wishlist,
      )
      .pipe(map(response => response.content ?? []));
  }
}
