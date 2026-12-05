import { CategoryKind } from '../../shared/entry-types';

/**
 * Which filters have an info box of their own. Kept apart from the box components, so the
 * album wall can pick a box without loading the boxes themselves (they are deferred).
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
