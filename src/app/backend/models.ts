import type { components, paths } from './generated/openapi';

// Friendly names for the types generated from openapi/openapi.json (npm run backend:types).

export type Album = components['schemas']['Album'];
export type PagedResponseAlbum = components['schemas']['PagedResponseAlbum'];
export type YearsAndDecadesResponse = components['schemas']['YearsAndDecadesResponse'];

/** Query params accepted by GET /albums. */
export type AlbumQueryParams = NonNullable<
  paths['/albums']['get']['parameters']['query']
>;
