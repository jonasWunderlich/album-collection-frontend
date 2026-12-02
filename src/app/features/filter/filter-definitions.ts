import { CategoryKey, FlagKey } from './types';

export interface CategoryDefinition {
  key: CategoryKey;
  /** Kind of thing, for tooltips ("Genre: Jazz"). */
  label: string;
  /**
   * Whether a click on the chip may switch it to "everything but this".
   * The backend can't exclude a category yet. To add it: set this to true and
   * send the negated value in `AlbumFilterService.toggleSegment` / `parseSegments`.
   */
  negatable: boolean;
}

export interface FlagDefinition {
  key: FlagKey;
  label: string;
}

/** Category filters. Their order here is only used where all of them are listed. */
export const CATEGORY_FILTERS: CategoryDefinition[] = [
  { key: 'albumArtist', label: 'Artist', negatable: false },
  { key: 'publisher', label: 'Label', negatable: false },
  { key: 'genre', label: 'Genre', negatable: false },
  { key: 'style', label: 'Style', negatable: false },
  { key: 'country', label: 'Land', negatable: false },
  { key: 'city', label: 'Stadt', negatable: false },
];

/** Yes/no filters, in the order the "Filter" menu lists them. Each can be negated. */
export const FLAG_FILTERS: FlagDefinition[] = [
  { key: 'tino', label: 'Tino' },
  { key: 'wire', label: 'Wire' },
  { key: 'owned', label: 'Owned' },
  { key: 'fan', label: 'Fan' },
  { key: 'favorite', label: 'Favorite' },
  { key: 'wishlist', label: 'Wishlist' },
  { key: 'hasVideo', label: 'Video' },
  { key: 'reissue', label: 'Archival' },
];

export const CATEGORY_KEYS = CATEGORY_FILTERS.map(f => f.key);
export const FLAG_KEYS = FLAG_FILTERS.map(f => f.key);

const CATEGORY_BY_KEY = new Map(CATEGORY_FILTERS.map(f => [f.key as string, f]));
const FLAG_BY_KEY = new Map(FLAG_FILTERS.map(f => [f.key as string, f]));

export function categoryDefinition(key: string): CategoryDefinition | undefined {
  return CATEGORY_BY_KEY.get(key);
}

export function flagDefinition(key: string): FlagDefinition | undefined {
  return FLAG_BY_KEY.get(key);
}
