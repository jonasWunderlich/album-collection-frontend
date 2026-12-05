import { Album } from '../../api';
import { parseFilter } from './filter-query';
import {
  editDistance,
  matchScore,
  searchSuggestions,
  SuggestionSources,
} from './search-suggestions';

const albums: Album[] = [
  {
    artist: 'Mos Def',
    genre: ['Hip Hop'],
    style: ['Conscious', 'Trip Hop'],
    publisher: ['Rawkus'],
  },
  {
    artist: 'Portishead',
    genre: ['Electronic', 'Hip Hop'],
    style: ['Trip Hop'],
    city: 'Bristol',
  },
  { albumArtist: ['Hiphop Kollektiv'], genre: ['Hip Hop'], style: ['Boom Bap'] },
  { artist: 'Elvis', genre: ['Rock &amp; Roll'], country: 'US' },
];

const sources: SuggestionSources = {
  albums,
  years: [1994, 1995],
  decades: [1980, 1990, 2020],
};

const labels = (search: string, params = {}, from: SuggestionSources = sources) =>
  searchSuggestions(search, from, parseFilter(params)).map(s => `${s.kind}: ${s.label}`);

describe('searchSuggestions', () => {
  it('offers matching categories from the hits, exact match first, each value once', () => {
    expect(labels('hip hop')).toEqual(['Genre: Hip Hop', 'Artist: Hiphop Kollektiv']);
    expect(searchSuggestions('hip hop', sources, parseFilter({}))[0]).toEqual({
      key: 'genre',
      value: 'Hip Hop',
      kind: 'Genre',
      label: 'Hip Hop',
    });
  });

  it('offers other values of a kind that is set (picking replaces it), but not the set value', () => {
    const result = labels('hop', { genre: 'Hip Hop', albumArtist: 'Mos Def' });
    expect(result).not.toContain('Genre: Hip Hop');
    expect(result).toContain('Artist: Hiphop Kollektiv');
    expect(result).toContain('Style: Trip Hop');
  });

  it('finds values despite typos', () => {
    expect(labels('hib hop')[0]).toBe('Genre: Hip Hop');
    expect(labels('portishaed')).toContain('Artist: Portishead');
    expect(labels('bristl')).toContain('Stadt: Bristol');
  });

  it('finds catalog values without hits, with the catalog label', () => {
    const catalog = {
      albums: [],
      catalog: [
        { key: 'genre' as const, value: 'Hip Hop', albums: 900 },
        { key: 'country' as const, value: 'DE', label: 'Deutschland', albums: 50 },
      ],
    };
    expect(labels('hib hop', {}, catalog)).toEqual(['Genre: Hip Hop']);
    expect(searchSuggestions('deutschl', catalog, parseFilter({}))).toEqual([
      { key: 'country', value: 'DE', kind: 'Land', label: 'Deutschland' },
    ]);
  });

  it('shows decoded labels but keeps the raw value for the filter', () => {
    const [rock] = searchSuggestions('rock & roll', sources, parseFilter({}));
    expect(rock.label).toBe('Rock & Roll');
    expect(rock.value).toBe('Rock &amp; Roll');
  });

  it('needs at least two characters', () => {
    expect(labels('h')).toEqual([]);
    expect(searchSuggestions(undefined, sources, parseFilter({}))).toEqual([]);
  });

  it('recognises yes/no filters by name unless they are set to "only"', () => {
    expect(labels('tin', {}, { albums: [] })).toEqual(['Filter: Tino']);
    expect(labels('tino', { tino: 'false' }, { albums: [] })).toEqual(['Filter: Tino']);
    expect(labels('tin', { tino: 'true' }, { albums: [] })).toEqual([]);
  });

  it('recognises years and decades that exist', () => {
    expect(labels('1994')).toEqual(['Jahr: 1994', 'Dekade: 1990s']);
    expect(labels('1993')).toEqual(['Dekade: 1990s']);
    expect(labels('199')).toEqual(['Dekade: 1990s']);
    expect(labels('80er')).toEqual(['Dekade: 1980s']);
    expect(labels('20s')).toEqual(['Dekade: 2020s']);
    expect(labels('1990s')).toEqual(['Dekade: 1990s']);
    expect(labels('1970')).toEqual([]);
  });

  it('offers another year or decade to replace the set one, but not the set one', () => {
    expect(labels('1994', { releaseYear: '1995' })).toEqual([
      'Jahr: 1994',
      'Dekade: 1990s',
    ]);
    expect(labels('1994', { decade: '1990' })).toEqual(['Jahr: 1994']);
    expect(labels('1994', { releaseYear: '1994' })).toEqual(['Dekade: 1990s']);
  });
});

describe('matchScore', () => {
  it('ranks exact over start over word over inside over typos', () => {
    const scores = ['jazz', 'jazz funk', 'free jazz', 'acidjazz', 'jaz'].map(v =>
      matchScore(v, 'jazz'),
    );
    expect(scores).toEqual([10, 8, 7, 6, 3]);
  });

  it('allows no typos in short texts', () => {
    expect(matchScore('Pop', 'pip')).toBe(0);
  });

  it('reads dashes as spaces', () => {
    expect(matchScore('Hip-Hop', 'hip hop')).toBe(10);
  });

  it('counts swapped letters as one edit', () => {
    expect(editDistance('hpi', 'hip')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});
