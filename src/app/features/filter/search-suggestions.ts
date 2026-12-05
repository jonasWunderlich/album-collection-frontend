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

/** A known category value with its album count, e.g. from GET /world. */
export interface CatalogEntry {
  key: CategoryKey;
  /** The filter value (raw data). */
  value: string;
  /** Shown instead of the value, e.g. a country's name for its code. */
  label?: string;
  albums?: number;
}

/** Where the category suggestions come from. */
export interface SuggestionSources {
  /** Albums found for the search text (loaded wall pages and the extra search). */
  albums: Album[];
  /** Known values of the whole collection; they also match with typos. */
  catalog?: CatalogEntry[];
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

/** Lower case, decoded, without accents, and "-", "_" or "/" read as spaces ("Hip-Hop"). */
export function normalize(text: string): string {
  return decodeEntities(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Edit distance with swapped neighbours counting as one edit ("hpi" → "hip"). */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** How many typos a search text of this length may have: none below 4 letters, then 1, from 8 on 2. */
function allowedTypos(term: string): number {
  if (term.length < 4) return 0;
  return term.length < 8 ? 1 : 2;
}

/**
 * How well a value fits the search text, 0 = not at all. Exact beats start beats word start
 * beats somewhere inside; a value that only matches with typos ("hib hop" → "Hip Hop") scores
 * lowest, and the fewer typos the better.
 */
export function matchScore(value: string, term: string): number {
  const text = normalize(value);
  if (!text) return 0;
  if (text === term) return 10;
  if (text.startsWith(term)) return 8;
  if (text.includes(` ${term}`)) return 7;
  if (text.includes(term)) return 6;
  // Spaces don't count ("hip hop" → "Hiphop Kollektiv").
  const compactText = text.replace(/ /g, '');
  const compactTerm = term.replace(/ /g, '');
  if (compactTerm.length >= MIN_TERM_LENGTH && compactText.includes(compactTerm)) {
    return compactText.startsWith(compactTerm) ? 5 : 4.5;
  }

  const typos = allowedTypos(term);
  if (typos === 0) return 0;
  // The whole value, or its beginning while the text is still being typed.
  const distance = Math.min(
    editDistance(term, text),
    editDistance(term, text.slice(0, term.length)),
  );
  return distance <= typos ? 4 - distance : 0;
}

interface Candidate extends SearchSuggestion {
  score: number;
  /** Albums with this value: from the catalog, else counted in the loaded hits. */
  albums: number;
}

/** The value set for this kind right now, normalized, to leave it out. */
function currentValue(filter: AlbumFilter, key: CategoryKey): string | undefined {
  const value = filter[key];
  return value === undefined ? undefined : normalize(String(value));
}

/**
 * Category values that match the search text, from the hits and the catalog. A kind that is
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
    const score = Math.max(matchScore(label, term), matchScore(value, term));
    if (score > 0) {
      const kind = categoryDefinition(key)?.label ?? key;
      found.set(id, { key, value, kind, label, score, albums });
    }
  };

  for (const entry of sources.catalog ?? []) {
    offer(
      entry.key,
      entry.value,
      decodeEntities(entry.label ?? entry.value),
      entry.albums ?? 0,
    );
  }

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
 * for the text and from the catalog of the whole collection (which also matches with typos);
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
