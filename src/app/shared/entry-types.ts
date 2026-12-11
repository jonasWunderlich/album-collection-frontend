// Types for the info boxes. The fields come from the generated API client in src/app/api
// (npm run api:generate, from the backend's OpenAPI spec, contract version 2); this file only
// adds the few combinations the views need.
import { City, Country, Genre, Style } from '../api';

export type {
  AboutText,
  AlbumArtist,
  CategoryCount,
  PeriodSummary as PeriodEntry,
  PeriodHighlight,
  Publisher,
  SceneEntry,
  Venue,
  World,
  WorldCountry,
  WorldTotals,
} from '../api';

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

/** Which kind of category GET /genre, /style, /city and /country describe. */
export type CategoryKind = 'genre' | 'style' | 'city' | 'country';

/**
 * A genre, style, city or country as returned by GET /genre, /style, /city and /country. One
 * box shows all four, so the type has the fields of all of them; every field is optional and
 * only set for the kinds that have it. `name` is plain text, for countries per language
 * ({ "en": "Germany" }).
 */
export type Category = Genre & Style & Country & City;
