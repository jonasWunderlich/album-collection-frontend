import type { components, paths } from './generated/openapi';

// Friendly names for the types generated from openapi/openapi.json (npm run backend:types).

export type Album = components['schemas']['Album'];
export type PagedResponseAlbum = components['schemas']['PagedResponseAlbum'];
export type YearsAndDecadesResponse = components['schemas']['YearsAndDecadesResponse'];

/** Query params accepted by GET /albums. */
export type AlbumQueryParams = NonNullable<
  paths['/albums']['get']['parameters']['query']
>;

/** Query params accepted by GET /albumArtist; `discogsId` wins over `name`. */
export interface AlbumArtistQuery {
  name?: string;
  discogsId?: string | number;
}

/**
 * An entry of the backend's albumArtists.json. The backend returns it unchanged and only
 * documents it as a plain object, so these are the fields known from the file; all optional.
 */
export interface AlbumArtist {
  name?: string;
  discogsId?: string | number;
  type?: string;
  country?: string;
  /** Free text, or texts per source/language. */
  description?: string | Record<string, unknown>;
  members?: (string | { name?: string })[];
  genres?: string[];
  styles?: string[];
  myRating?: number;
  myRatedAlbums?: number;
  albums?: number;
  communityRatings?: Record<
    string,
    { average?: number; votes?: number; albums?: number }
  >;
  [key: string]: unknown;
}
