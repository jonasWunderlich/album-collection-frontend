export type SortDirection = 'asc' | 'desc';

export enum SortOptions {
  addedDate = 'addedDate',
  rating = 'rating',
  lastPlayedDate = 'lastPlayedDate',
  title = 'title',
  artist = 'artist',
  genre = 'genre',
  style = 'style',
  country = 'country',
  city = 'city',
  publisher = 'publisher',
  releaseYear = 'releaseYear',
  releaseDate = 'releaseDate',
  popularity = 'popularity',
}

export interface Sorting {
  sortBy: SortOptions;
  sortDir: SortDirection;
}

/** Filters that name one thing and get an info box: artist, label, genre, style, place. */
export type CategoryKey =
  'albumArtist' | 'publisher' | 'genre' | 'style' | 'country' | 'city';

/** Yes/no filters from the "Filter" menu. */
export type FlagKey =
  'tino' | 'wire' | 'owned' | 'fan' | 'favorite' | 'wishlist' | 'hasVideo' | 'reissue';

/** The time span shown, stepped with the period chip. Only one of them is set at a time. */
export type PeriodKey = 'releaseYear' | 'decade';

/** Everything a filter link can point to. */
export type LinkFilterKey = CategoryKey | PeriodKey;

export type RatingFilterType = 'min' | 'max' | 'equals';

/** All query params of the album wall, parsed. */
export interface AlbumFilter {
  sortBy?: SortOptions;
  sortDir?: SortDirection;
  addedDateFrom?: string;
  addedDateTo?: string;
  albumArtist?: string;
  artist?: string;
  city?: string;
  country?: string;
  decade?: number;
  fan?: boolean;
  favorite?: boolean;
  genre?: string;
  hasVideo?: boolean;
  owned?: boolean;
  page?: number;
  publisher?: string;
  rating?: number;
  ratingMax?: number;
  ratingMin?: number;
  reissue?: boolean;
  releaseDateFrom?: string;
  releaseDateTo?: string;
  releaseYear?: number;
  search?: string;
  size?: number;
  style?: string;
  tino?: boolean;
  title?: string;
  wire?: boolean;
  wishlist?: boolean;
}

/**
 * One removable part of the filter chip. Categories show their value ("Hip Hop"),
 * flags their label ("Tino" / "no Tino").
 */
export interface FilterSegment {
  kind: 'category' | 'flag';
  key: CategoryKey | FlagKey;
  /** Text on the chip. */
  label: string;
  /** Longer text for the tooltip, e.g. "Genre: Hip Hop". */
  title: string;
  /** The first category: it drives the info box and sits first in the chip. */
  primary: boolean;
  /** "Everything but this", shown red. */
  negated: boolean;
  /** Whether a click on the label may flip `negated`. */
  negatable: boolean;
}
