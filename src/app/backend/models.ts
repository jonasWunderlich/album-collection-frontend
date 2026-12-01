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

/** A longer text about an artist or label as stored in the `about` list. */
export interface AboutText {
  portal?: string;
  lang?: string;
  title?: string;
  url?: string;
  text?: string;
  license?: string;
}

/**
 * An entry of the backend's albumArtists.json. The backend returns it unchanged and only
 * documents it as a plain object, so these are the fields known from the file; all optional.
 */
export interface AlbumArtist {
  name?: string;
  discogsId?: string | number;
  type?: string;
  /** Country code, e.g. "GB". */
  country?: string;
  /** Country or region in words, e.g. "United Kingdom". */
  area?: string;
  foundedIn?: string;
  born?: string;
  died?: string;
  memberOf?: (string | { name?: string })[];
  founded?: string;
  dissolved?: string;
  /** Short description per language, e.g. { "en": "British rock band", "de": "englische Rockband" }. */
  description?: string | Record<string, string>;
  /** Longer texts (Wikipedia, Discogs, …) with their source. */
  about?: AboutText[];
  image?: string;
  imageUrl?: string;
  website?: string;
  bandcamp?: string;
  links?: { portal?: string; url?: string }[];
  communityRating?: number | null;
  communityVotes?: number | null;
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

/** Query params accepted by GET /publisher; `discogsId` wins over `name`. */
export type PublisherQuery = AlbumArtistQuery;

/**
 * An entry of the backend's publisher.json (a label), returned unchanged and only documented
 * as a plain object. Fields as known from the file; all optional, many may be null.
 */
export interface Publisher {
  name?: string;
  discogsId?: string | number;
  type?: string | null;
  country?: string | null;
  description?: string | Record<string, string> | null;
  about?: AboutText[];
  image?: string;
  imageUrl?: string;
  website?: string;
  area?: string | null;
  founded?: string | null;
  dissolved?: string | null;
  labelCode?: string;
  bandcamp?: string;
  parentLabel?: string | null;
  sublabels?: (string | { name?: string })[];
  genres?: string[];
  styles?: string[];
  links?: { portal?: string; url?: string }[];
  firstYear?: string | number | null;
  myRating?: number | null;
  myRatedAlbums?: number | null;
  communityRating?: number | null;
  communityVotes?: number | null;
  [key: string]: unknown;
}
