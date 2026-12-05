import { Album } from '../../api';
import { decodeEntities } from '../../shared/info-entry';
import { CATEGORY_FILTERS, categoryDefinition, FLAG_FILTERS } from './filter-definitions';
import { AlbumFilter, CategoryKey, FlagKey, PeriodKey } from './types';

/** A filter offered under the search field ("Genre: Hip Hop"). */
export interface SearchSuggestion {
  key: CategoryKey | FlagKey | PeriodKey;
  /** The filter value as sent to the backend (raw data, e.g. "Rock &amp; Roll"). */
  value: string | number | boolean;
  /** Kind of filter, shown before the value. */
  kind: string;
  /** The value as shown. */
  label: string;
}

/** Where the category suggestions come from. */
export interface SuggestionSources {
  /** Albums found for the search text (loaded wall pages and the extra search). */
  albums: Album[];
  /** Release years and decades that exist. */
  years?: number[];
  decades?: number[];
}

/** At most this many suggestions are shown, and at most this many of one kind. */
export const MAX_SUGGESTIONS = 8;
const MAX_PER_KIND = 3;

/** Shorter search texts would match almost every value. */
const MIN_TERM_LENGTH = 2;

/** Where the album keeps the values of a category filter. */
function categoryValues(album: Album, key: CategoryKey): string[] {
  switch (key) {
    case 'albumArtist':
      return album.albumArtist?.length
        ? album.albumArtist
        : album.artist
          ? [album.artist]
          : [];
    case 'publisher':
      return album.publisher ?? [];
    case 'genre':
      return album.genre ?? [];
    case 'style':
      return album.style ?? [];
    case 'country':
      return album.country ? [album.country] : [];
    case 'city':
      return album.city ? [album.city] : [];
  }
}

/** Lower case and decoded ("Rock &amp; Roll" → "rock & roll"). */
export function normalize(text: string): string {
  return decodeEntities(text).toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * How well a value fits the search text, 0 = not at all: exact beats start beats word start
 * beats somewhere inside.
 */
export function matchScore(value: string, term: string): number {
  const text = normalize(value);
  if (!text) return 0;
  if (text === term) return 10;
  if (text.startsWith(term)) return 8;
  if (text.includes(` ${term}`)) return 7;
  return text.includes(term) ? 6 : 0;
}

interface Candidate extends SearchSuggestion {
  score: number;
  /** Albums among the hits with this value; only used for ordering. */
  albums: number;
}

/** The value set for this kind right now, normalized, to leave it out. */
function currentValue(filter: AlbumFilter, key: CategoryKey): string | undefined {
  const value = filter[key];
  return value === undefined ? undefined : normalize(String(value));
}

/**
 * Category values that match the search text, from the hits. A kind that is
 * already filtered is offered too (picking replaces it), but never the value that is set.
 */
function categorySuggestions(
  term: string,
  sources: SuggestionSources,
  filter: AlbumFilter,
): Candidate[] {
  const found = new Map<string, Candidate>();
  const offer = (key: CategoryKey, value: string, label: string, albums: number) => {
    const id = `${key}:${normalize(value)}`;
    const known = found.get(id);
    if (known) {
      known.albums = Math.max(known.albums, albums);
      return;
    }
    if (normalize(value) === currentValue(filter, key)) return;
    const score = matchScore(value, term);
    if (score > 0) {
      const kind = categoryDefinition(key)?.label ?? key;
      found.set(id, { key, value, kind, label, score, albums });
    }
  };

  // Values from the hits: count how many of the loaded albums have each.
  const counts = new Map<string, { key: CategoryKey; value: string; albums: number }>();
  for (const album of sources.albums) {
    for (const category of CATEGORY_FILTERS) {
      const seenInAlbum = new Set<string>();
      for (const value of categoryValues(album, category.key)) {
        const id = `${category.key}:${normalize(value)}`;
        if (!normalize(value) || seenInAlbum.has(id)) continue;
        seenInAlbum.add(id);
        const count = counts.get(id);
        if (count) count.albums++;
        else counts.set(id, { key: category.key, value, albums: 1 });
      }
    }
  }
  for (const { key, value, albums } of counts.values()) {
    offer(key, value, decodeEntities(value), albums);
  }

  const result: Candidate[] = [];
  for (const category of CATEGORY_FILTERS) {
    result.push(
      ...[...found.values()]
        .filter(candidate => candidate.key === category.key)
        .sort(byRelevance)
        .slice(0, MAX_PER_KIND),
    );
  }
  return result;
}

/** Yes/no filters whose name fits the text ("tin" → Tino), unless already set to "only". */
function flagSuggestions(term: string, filter: AlbumFilter): Candidate[] {
  return FLAG_FILTERS.filter(flag => filter[flag.key] !== true).flatMap(flag => {
    const score = matchScore(flag.label, term);
    return score > 0
      ? [
          {
            key: flag.key,
            value: true,
            kind: 'Filter',
            label: flag.label,
            score,
            albums: 0,
          },
        ]
      : [];
  });
}

/**
 * "1994" → year 1994 and the 1990s; "199" → the 1990s; "90er", "90s", "1990er",
 * "1990s" → the 1990s. Two-digit decades below 30 are read as 2000s ("20er" → 2020s).
 * Only years and decades that exist in the collection are offered, and not the one set now.
 * Picking one replaces the year or decade.
 */
function periodSuggestions(
  term: string,
  filter: AlbumFilter,
  sources: SuggestionSources,
): Candidate[] {
  const years = sources.years ?? [];
  const decades = sources.decades ?? [];
  const result: Candidate[] = [];
  const addYear = (year: number) => {
    if (years.includes(year) && filter.releaseYear !== year) {
      result.push({
        key: 'releaseYear',
        value: year,
        kind: 'Jahr',
        label: String(year),
        score: 10,
        albums: 0,
      });
    }
  };
  const addDecade = (decade: number, score: number) => {
    if (decades.includes(decade) && filter.decade !== decade) {
      result.push({
        key: 'decade',
        value: decade,
        kind: 'Dekade',
        label: `${decade}s`,
        score,
        albums: 0,
      });
    }
  };

  let match: RegExpMatchArray | null;
  if ((match = term.match(/^(\d{4})$/))) {
    const year = Number(match[1]);
    addYear(year);
    addDecade(Math.floor(year / 10) * 10, 6);
  } else if ((match = term.match(/^(\d{3})$/))) {
    addDecade(Number(match[1]) * 10, 8);
  } else if ((match = term.match(/^(\d{3}0)(?:er|s|'s)?$/))) {
    addDecade(Number(match[1]), 10);
  } else if ((match = term.match(/^'?(\d0)(?:er|s|'s)$/))) {
    const short = Number(match[1]);
    addDecade(short < 30 ? 2000 + short : 1900 + short, 10);
  }
  return result;
}

function byRelevance(a: Candidate, b: Candidate): number {
  return b.score - a.score || b.albums - a.albums || a.label.localeCompare(b.label);
}

/**
 * Filters to offer under the search field for `search`. Categories come from the albums found
 * for the text (the loaded wall and a search without category filters);
 * years, decades and yes/no filters are recognised from the text itself.
 */
export function searchSuggestions(
  search: string | undefined,
  sources: SuggestionSources,
  filter: AlbumFilter,
): SearchSuggestion[] {
  const term = normalize(search ?? '');
  if (term.length < MIN_TERM_LENGTH) return [];
  return [
    ...periodSuggestions(term, filter, sources),
    ...flagSuggestions(term, filter),
    ...categorySuggestions(term, sources, filter),
  ]
    .sort(byRelevance)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ key, value, kind, label }) => ({ key, value, kind, label }));
}
