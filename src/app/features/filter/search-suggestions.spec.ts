import { Album } from '../../api';
import { parseFilter } from './filter-query';
import { searchSuggestions } from './search-suggestions';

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

const periods = { years: [1994, 1995], decades: [1980, 1990, 2020] };

describe('searchSuggestions', () => {
  it('offers matching categories from the hits, exact match first, each value once', () => {
    const result = searchSuggestions('hip hop', albums, parseFilter({}));
    expect(result.map(s => `${s.kind}: ${s.label}`)).toEqual([
      'Genre: Hip Hop',
      'Style: Trip Hop',
      'Artist: Hiphop Kollektiv',
    ]);
    expect(result[0]).toEqual({
      key: 'genre',
      value: 'Hip Hop',
      kind: 'Genre',
      label: 'Hip Hop',
    });
  });

  it('skips kinds that are already filtered', () => {
    const result = searchSuggestions('hop', albums, parseFilter({ genre: 'Hip Hop' }));
    expect(result.map(s => s.key)).not.toContain('genre');
    expect(result.map(s => s.label)).toContain('Trip Hop');
  });

  it('shows decoded labels but keeps the raw value for the filter', () => {
    const [rock] = searchSuggestions('rock & roll', albums, parseFilter({}));
    expect(rock.label).toBe('Rock & Roll');
    expect(rock.value).toBe('Rock &amp; Roll');
  });

  it('needs at least two characters', () => {
    expect(searchSuggestions('h', albums, parseFilter({}))).toEqual([]);
    expect(searchSuggestions(undefined, albums, parseFilter({}))).toEqual([]);
  });

  it('recognises yes/no filters by name unless they are set', () => {
    expect(searchSuggestions('tin', [], parseFilter({}))).toEqual([
      { key: 'tino', value: true, kind: 'Filter', label: 'Tino' },
    ]);
    expect(searchSuggestions('tin', [], parseFilter({ tino: 'false' }))).toEqual([]);
  });

  it('recognises years and decades that exist', () => {
    const labels = (term: string, params = {}) =>
      searchSuggestions(term, [], parseFilter(params), periods).map(
        s => `${s.kind}: ${s.label}`,
      );
    expect(labels('1994')).toEqual(['Jahr: 1994', 'Dekade: 1990s']);
    expect(labels('1993')).toEqual(['Dekade: 1990s']);
    expect(labels('199')).toEqual(['Dekade: 1990s']);
    expect(labels('80er')).toEqual(['Dekade: 1980s']);
    expect(labels('20s')).toEqual(['Dekade: 2020s']);
    expect(labels('1990s')).toEqual(['Dekade: 1990s']);
    expect(labels('1970')).toEqual([]);
  });

  it('only narrows a set decade and offers no period while a year is set', () => {
    const labels = (params: object) =>
      searchSuggestions('1994', [], parseFilter(params), periods).map(s => s.label);
    expect(labels({ decade: '1990' })).toEqual(['1994']);
    expect(labels({ decade: '1980' })).toEqual([]);
    expect(labels({ releaseYear: '1995' })).toEqual([]);
  });
});
