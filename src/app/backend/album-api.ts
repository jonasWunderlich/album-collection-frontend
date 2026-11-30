import { httpResource, HttpResourceRef } from '@angular/common/http';
import { Service } from '@angular/core';
import { AlbumQueryParams, PagedResponseAlbum, YearsAndDecadesResponse } from './models';

type QueryParamValue = string | number | boolean;

/** Drops unset params so they don't end up as `?city=undefined` in the URL. */
function definedParams(params: AlbumQueryParams): Record<string, QueryParamValue> {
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
}
