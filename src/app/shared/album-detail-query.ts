import { inject, Injectable, Injector } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query';
import { AlbumDetail, AlbumsService } from '../api';
import { request } from './query';

/** How long the pointer rests on a tile before its details are loaded in advance. */
export const PREFETCH_DELAY_MS = 200;

/** "1979/germs--gi" → { year: "1979", stem: "germs--gi" }; undefined without a valid key. */
export function splitAlbumKey(
  key: string | undefined,
): { year: string; stem: string } | undefined {
  const slash = key?.indexOf('/') ?? -1;
  if (!key || slash <= 0 || slash === key.length - 1) return undefined;
  return { year: key.slice(0, slash), stem: key.slice(slash + 1) };
}

/**
 * Loads one album with all its details (GET /albums/{year}/{stem}) through the query cache,
 * so the details panel and the prefetch on hover share one request per album.
 */
@Injectable({ providedIn: 'root' })
export class AlbumDetailLoader {
  // Resolved on first use: tiles also render in tests without an HTTP client.
  private readonly injector = inject(Injector);
  // Optional: tiles also render in tests without a query cache.
  private readonly queryClient = inject(QueryClient, { optional: true });

  /** Query options for the album with this key; disabled without a valid key. */
  options(key: string | undefined) {
    const parts = splitAlbumKey(key);
    return {
      queryKey: ['albumDetail', key ?? ''] as const,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        request<AlbumDetail>(
          this.injector.get(AlbumsService).albumsYearStemGet(parts!.stem, parts!.year),
          signal,
        ),
      enabled: !!parts,
    };
  }

  /** Loads the details in the background, unless they are in the cache already. */
  prefetch(key: string | undefined): void {
    if (!this.queryClient || !splitAlbumKey(key)) return;
    const { queryKey, queryFn } = this.options(key);
    void this.queryClient.prefetchQuery({ queryKey, queryFn });
  }
}
