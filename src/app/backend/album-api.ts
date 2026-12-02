import { httpResource, HttpResourceRef } from '@angular/common/http';
import { Service } from '@angular/core';
import {
  AlbumArtist,
  AlbumArtistQuery,
  AlbumQueryParams,
  Category,
  CategoryKind,
  CategoryQuery,
  PagedResponseAlbum,
  Publisher,
  PublisherQuery,
  World,
  YearsAndDecadesResponse,
} from './models';

type QueryParamValue = string | number | boolean;

/** Drops unset params so they don't end up as `?city=undefined` in the URL. */
function definedParams(
  params: AlbumQueryParams | AlbumArtistQuery | CategoryQuery,
): Record<string, QueryParamValue> {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  ) as Record<string, QueryParamValue>;
}

/**
 * Typed access to the Quarkus REST API.
 *
 * URLs are relative; `apiBaseUrlInterceptor` prefixes them with the configured backend URL.
 * The methods return `httpResource`s, so they have to be called in an injection context
 * (e.g. a field initializer of a component or service).
 */
@Service()
export class AlbumApi {
  /** One page of albums. The request is idle while `params` returns `undefined`. */
  albums(
    params: () => AlbumQueryParams | undefined,
  ): HttpResourceRef<PagedResponseAlbum | undefined> {
    return httpResource<PagedResponseAlbum>(() => {
      const p = params();
      return p ? { url: '/albums', params: definedParams(p) } : undefined;
    });
  }

  yearsAndDecades(): HttpResourceRef<YearsAndDecadesResponse> {
    return httpResource<YearsAndDecadesResponse>(() => '/yearsAndDecades', {
      defaultValue: { releaseYears: [], decades: [] },
    });
  }

  /**
   * Details of one album artist (GET /albumArtist). The backend looks the artist up by
   * `discogsId` if given, otherwise by `name`. Idle while `query` returns `undefined`;
   * an unknown artist ends in an error (404).
   */
  albumArtist(
    query: () => AlbumArtistQuery | undefined,
  ): HttpResourceRef<AlbumArtist | undefined> {
    return httpResource<AlbumArtist>(() => {
      const q = query();
      return q?.discogsId || q?.name
        ? { url: '/albumArtist', params: definedParams(q) }
        : undefined;
    });
  }

  /**
   * Details of one publisher/label (GET /publisher), looked up by `discogsId` if given,
   * otherwise by `name`. Idle while `query` returns `undefined`; unknown labels end in a 404.
   */
  publisher(
    query: () => PublisherQuery | undefined,
  ): HttpResourceRef<Publisher | undefined> {
    return httpResource<Publisher>(() => {
      const q = query();
      return q?.discogsId || q?.name
        ? { url: '/publisher', params: definedParams(q) }
        : undefined;
    });
  }

  /**
   * Details of one genre, style, city or country (GET /genre, /style, /city or /country),
   * looked up by `name` (or a city/country `key`, a country `iso`). Idle while `query` returns
   * `undefined`; unknown names end in a 404.
   */
  category(
    query: () => (CategoryQuery & { kind: CategoryKind }) | undefined,
  ): HttpResourceRef<Category | undefined> {
    return httpResource<Category>(() => {
      const q = query();
      if (!q?.name && !q?.key && !q?.iso) return undefined;
      const { kind, ...params } = q;
      return { url: `/${kind}`, params: definedParams(params) };
    });
  }

  /** Overview of the whole collection for the unfiltered wall (GET /world). */
  world(): HttpResourceRef<World | undefined> {
    return httpResource<World>(() => '/world');
  }
}
