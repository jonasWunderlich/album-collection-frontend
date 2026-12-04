import { Album } from '../../api';
import { decodeEntities } from '../../shared/info-entry';
import { CATEGORY_FILTERS, FLAG_FILTERS } from './filter-definitions';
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

/** At most this many suggestions are shown, and at most this many of one kind. */
export const MAX_SUGGESTIONS = 8;
const MAX_PER_KIND = 3;

/** Shorter words would match almost every value. */
const MIN_WORD_LENGTH = 2;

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

function normalize(text: string): string {
  return decodeEntities(text).trim().toLowerCase();
}

function wordsOf(term: string): string[] {
  return normalize(term)
    .split(/\s+/)
    .filter(word => word.length >= MIN_WORD_LENGTH);
}

/**
 * How well a value fits the search: 3 = it is the whole term, 2 = it starts with the term,
 * 1 = it contains the term, 0.5 = it contains one of its words, 0 = no match.
 */
function matchScore(value: string, term: string, words: string[]): number {
  const text = normalize(value);
  if (text === term) return 3;
  if (text.startsWith(term)) return 2;
  if (text.includes(term)) return 1;
  return words.some(word => text.includes(word)) ? 0.5 : 0;
}

interface Candidate extends SearchSuggestion {
  score: number;
  /** Albums among the loaded hits that have this value; only used for ordering. */
  hits: number;
}

/**
 * Category filters found in the albums loaded for the current search. Only values that
 * contain the search term (or one of its words) are offered, best match first, then the
 * values most of the loaded albums share. Kinds that are already filtered are skipped,
 * because the backend takes one value per kind and the current filters should stay.
 */
function categorySuggestions(
  term: string,
  albums: Album[],
  filter: AlbumFilter,
): Candidate[] {
  const words = wordsOf(term);
  const result: Candidate[] = [];
  for (const category of CATEGORY_FILTERS) {
    if (filter[category.key] !== undefined) continue;
    const found = new Map<string, Candidate>();
    for (const album of albums) {
      const seenInAlbum = new Set<string>();
      for (const value of categoryValues(album, category.key)) {
        const id = normalize(value);
        if (!id || seenInAlbum.has(id)) continue;
        seenInAlbum.add(id);
        const known = found.get(id);
        if (known) {
          known.hits++;
          continue;
        }
        const score = matchScore(value, term, words);
        if (score > 0) {
          found.set(id, {
            key: category.key,
            value,
            kind: category.label,
            label: decodeEntities(value),
            score,
            hits: 1,
          });
        }
      }
    }
    result.push(...[...found.values()].sort(byRelevance).slice(0, MAX_PER_KIND));
  }
  return result;
}

/** Yes/no filters whose name starts with the term ("tin" → Tino). Set ones are skipped. */
function flagSuggestions(term: string, filter: AlbumFilter): Candidate[] {
  return FLAG_FILTERS.filter(
    flag => filter[flag.key] === undefined && flag.label.toLowerCase().startsWith(term),
  ).map(flag => ({
    key: flag.key,
    value: true,
    kind: 'Filter',
    label: flag.label,
    score: flag.label.toLowerCase() === term ? 3 : 2,
    hits: 0,
  }));
}

/**
 * "1994" → year 1994 and the 1990s; "199" → the 1990s; "90er", "90s", "1990er",
 * "1990s" → the 1990s. Two-digit decades below 30 are read as 2000s ("20er" → 2020s).
 * Only years and decades that exist in the collection are offered. While a decade is set,
 * only years inside it are offered (they narrow it); while a year is set, nothing.
 */
function periodSuggestions(
  term: string,
  filter: AlbumFilter,
  years: number[],
  decades: number[],
): Candidate[] {
  if (filter.releaseYear !== undefined) return [];
  const result: Candidate[] = [];
  const addYear = (year: number) => {
    const insideDecade =
      filter.decade === undefined || Math.floor(year / 10) * 10 === filter.decade;
    if (years.includes(year) && insideDecade) {
      result.push({
        key: 'releaseYear',
        value: year,
        kind: 'Jahr',
        label: String(year),
        score: 3,
        hits: 0,
      });
    }
  };
  const addDecade = (decade: number, score: number) => {
    if (filter.decade === undefined && decades.includes(decade)) {
      result.push({
        key: 'decade',
        value: decade,
        kind: 'Dekade',
        label: `${decade}s`,
        score,
        hits: 0,
      });
    }
  };

  let match: RegExpMatchArray | null;
  if ((match = term.match(/^(\d{4})$/))) {
    const year = Number(match[1]);
    addYear(year);
    addDecade(Math.floor(year / 10) * 10, 1);
  } else if ((match = term.match(/^(\d{3})$/))) {
    addDecade(Number(match[1]) * 10, 2);
  } else if ((match = term.match(/^(\d{3}0)(?:er|s|'s)?$/))) {
    addDecade(Number(match[1]), 3);
  } else if ((match = term.match(/^'?(\d0)(?:er|s|'s)$/))) {
    const short = Number(match[1]);
    addDecade(short < 30 ? 2000 + short : 1900 + short, 3);
  }
  return result;
}

function byRelevance(a: Candidate, b: Candidate): number {
  return b.score - a.score || b.hits - a.hits || a.label.localeCompare(b.label);
}

/**
 * Filters to offer under the search field for `search`. Categories come from `albums`, the
 * hits of the search loaded so far (so they depend on paging and sorting); years, decades
 * and yes/no filters are recognised from the text itself.
 */
export function searchSuggestions(
  search: string | undefined,
  albums: Album[],
  filter: AlbumFilter,
  periods: { years: number[]; decades: number[] } = { years: [], decades: [] },
): SearchSuggestion[] {
  const term = normalize(search ?? '');
  if (term.length < MIN_WORD_LENGTH) return [];
  return [
    ...periodSuggestions(term, filter, periods.years, periods.decades),
    ...flagSuggestions(term, filter),
    ...categorySuggestions(term, albums, filter),
  ]
    .sort(byRelevance)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ key, value, kind, label }) => ({ key, value, kind, label }));
}
