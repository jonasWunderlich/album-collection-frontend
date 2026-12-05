// Types for the entries the backend passes through from its JSON files. The Swagger client
// in src/app/api (npm run api:generate) only knows them as `object`, so their fields are
// written down here.

/**
 * Params for GET /albumArtist and /publisher, which look an entry up by `discogsId` if given,
 * otherwise by `name`. `undefined` (no request) while neither is set.
 */
export function lookupParams(
  name: string | undefined,
  discogsId: string | number | undefined,
): { name?: string; discogsId?: string } | undefined {
  if (!name && !discogsId) return undefined;
  return {
    name: name || undefined,
    discogsId: discogsId ? String(discogsId) : undefined,
  };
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

/** Which kind of category GET /genre, /style, /city and /country describe. */
export type CategoryKind = 'genre' | 'style' | 'city' | 'country';

/** An entry of a ranking in a category, e.g. a top artist with its share of the albums. */
export interface CategoryCount {
  name?: string;
  /** Country lists use `code` instead of `name` ("US", "Germany", …). */
  code?: string;
  key?: string;
  albums?: number;
  share?: number;
  /** How much more often a style turns up here than in the whole collection (typicalStyles). */
  lift?: number;
  lat?: number | null;
  lon?: number | null;
}

/** A person, band or label of a city's music scene (from Wikidata). */
/** A music venue of a city (GET /city `venues`). */
export interface Venue {
  name?: string;
  nameDe?: string;
  lat?: number | null;
  lon?: number | null;
  /** Years as text, empty when unknown. */
  opened?: string;
  closed?: string;
  /** Closed or no longer used as a venue. */
  historic?: boolean;
  /** "Venue", "Club", "Theatre", "Concert hall" … */
  type?: string;
  wikidata?: string;
}

export interface SceneEntry {
  name?: string;
  nameDe?: string;
  wikidata?: string;
}

/**
 * A genre, style, city or country as returned by GET /genre, /style, /city and /country. The
 * entries are passed through from the data pipeline, so every field is optional (and often
 * empty); all four share most of them (texts, links, image, album statistics and rankings).
 */
export interface Category {
  /** Plain name, or per language for countries ({ "en": "Germany" }). */
  name?: string | Record<string, string>;
  description?: string | Record<string, string> | null;
  about?: AboutText[];
  links?: { portal?: string; url?: string }[];
  image?: string;
  imageUrl?: string;
  /** Genre/style: where and when it came up. */
  origin?: { year?: string | number | null; countries?: string[] } | null;
  parentGenres?: string[];
  subgenres?: string[];
  discogsReleases?: number | null;
  lastfmReach?: number | null;
  albums?: number;
  artists?: number;
  firstYear?: string | number | null;
  lastYear?: string | number | null;
  /** Albums per decade, e.g. { "1990s": 26 }. */
  decades?: Record<string, number>;
  myRating?: number | null;
  popularity?: number | null;
  topArtists?: CategoryCount[];
  topLabels?: CategoryCount[];
  genres?: CategoryCount[];
  styles?: CategoryCount[];
  relatedStyles?: CategoryCount[];
  typicalStyles?: CategoryCount[];
  countries?: CategoryCount[];
  cities?: CategoryCount[];
  /** City and country. */
  key?: string;
  code?: string;
  iso?: string;
  flag?: string;
  country?: string;
  countryIso?: string;
  region?: string | Record<string, string> | null;
  lat?: number | null;
  lon?: number | null;
  scene?: {
    artists?: SceneEntry[];
    labels?: SceneEntry[];
    genres?: SceneEntry[];
    venues?: SceneEntry[];
  };
  /** City: its music venues with coordinates. */
  venues?: Venue[];
  [key: string]: unknown;
}

/** Overall numbers of the collection (GET /world). */
export interface WorldTotals {
  albums?: number;
  artists?: number;
  labels?: number;
  countries?: number;
  cities?: number;
  firstYear?: string | number | null;
  lastYear?: string | number | null;
  myRating?: number | null;
  popularity?: number | null;
  decades?: Record<string, number>;
}

/** A country in GET /world: `code` is the filter value, `name` per language. */
export interface WorldCountry extends Omit<CategoryCount, 'name'> {
  iso?: string;
  name?: string | Record<string, string>;
  artists?: number;
  cities?: number;
  bounds?: [[number, number], [number, number]] | null;
}

/** A city in GET /world: `country` is where its artists come from, not where it lies. */
export interface WorldCity extends CategoryCount {
  country?: string;
}

/** Everything for the world view of the unfiltered wall (GET /world, world.json unchanged). */
export interface World {
  totals?: WorldTotals;
  countries?: WorldCountry[];
  cities?: WorldCity[];
  genres?: CategoryCount[];
  styles?: CategoryCount[];
  labels?: CategoryCount[];
  artists?: CategoryCount[];
  [key: string]: unknown;
}

/** A notable album of a year or decade. */
export interface PeriodHighlight {
  artist?: string;
  title?: string;
  releaseYear?: number;
  myRating?: number | null;
  popularity?: number | null;
}

/** A year or decade as returned by GET /year and /decade (year.json / decade.json unchanged). */
export interface PeriodEntry {
  year?: string | number;
  decade?: string | number;
  totals?: WorldTotals & { share?: number };
  genres?: CategoryCount[];
  styles?: CategoryCount[];
  typicalStyles?: CategoryCount[];
  countries?: CategoryCount[];
  /** Cities by key only ("New York, US"), without coordinates. */
  cities?: CategoryCount[];
  labels?: CategoryCount[];
  artists?: CategoryCount[];
  highlights?: PeriodHighlight[];
  /** A written summary per language, e.g. { "de": "…" }. */
  text?: string | Record<string, string> | null;
  /** Where `text` comes from, e.g. { type: "ai", model: "…", generatedAt: "2026-12-03" }. */
  textSource?: { type?: string; model?: string; generatedAt?: string } | null;
  /** Decade only: albums per year. */
  years?: { year?: number | string; albums?: number; share?: number }[];
  [key: string]: unknown;
}
