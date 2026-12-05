import { CategoryKind } from '../../shared/entry-types';

/**
 * Which info box a filter gets. Kept apart from the box components, so the album wall can pick
 * a box without loading the boxes themselves (they are deferred). There are three box types:
 * - entity box (EntitySummary): albumArtist, publisher (label)
 * - category box (CategorySummary): genre, style, city, country
 * - period box (PeriodSummary): releaseYear, decade, picked via AlbumFilterService.primaryPeriod
 */

/** The filters with an entity box: an album artist (GET /albumArtist) or a label (GET /publisher). */
export type EntityKind = 'albumArtist' | 'publisher';

const CATEGORY_KINDS: readonly string[] = [
  'genre',
  'style',
  'city',
  'country',
] satisfies CategoryKind[];

/** Whether a filter key has an entity box of its own. */
export function isEntityKind(key: string): key is EntityKind {
  return key === 'albumArtist' || key === 'publisher';
}

/** Whether a filter key has a category box of its own. */
export function isCategoryKind(key: string): key is CategoryKind {
  return CATEGORY_KINDS.includes(key);
}
