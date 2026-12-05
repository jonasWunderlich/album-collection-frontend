import { computed, inject, Service, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { injectQuery, keepPreviousData } from '@tanstack/angular-query';
import { debounceTime, distinctUntilChanged, map, Observable } from 'rxjs';
import { Album, AlbumsService } from '../../api';
import { request } from '../../shared/query';
import { AlbumFilterService } from './album-filter-service';
import { CATEGORY_KEYS } from './filter-definitions';
import { AlbumFilter } from './types';

/** Albums fetched per search for the suggestions. */
const SEARCH_SIZE = 60;
/** Wait this long after the last key before searching for suggestions. */
const DEBOUNCE_MS = 250;
/**
 * Albums for the search suggestions besides the loaded wall: a search that ignores the
 * category filters, so a set artist (or genre, label, …) can be replaced by another one.
 * It loads only once the search field is used.
 */
@Service()
export class SuggestionData {
  private readonly albumsService = inject(AlbumsService);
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

  /** Cached per search and filters, so typing a search again costs no request. */
  private readonly searchQuery = injectQuery(() => {
    const query = this.query();
    return {
      queryKey: ['suggestions', query] as const,
      enabled: this.wanted() && !!query && query.search.length >= 2,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        request(this.search(query!.search, query!.filter), signal),
      // The last result stays while the next one loads.
      placeholderData: keepPreviousData,
    };
  });

  /** Albums of the last suggestion search; kept while the next one loads. */
  readonly albums = computed<Album[]>(() =>
    this.searchQuery.isEnabled() ? (this.searchQuery.data() ?? []) : [],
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
