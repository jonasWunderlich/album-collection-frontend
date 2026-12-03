import { isPeriodFirst, parseFilter, parseSegments, targetParams } from './filter-query';
import { SortOptions } from './types';

describe('filter-query', () => {
  describe('parseFilter', () => {
    it('defaults to rating, descending', () => {
      const filter = parseFilter({});
      expect(filter.sortBy).toBe(SortOptions.rating);
      expect(filter.sortDir).toBe('desc');
    });

    it('keeps a rating of 0 and parses flags', () => {
      const filter = parseFilter({
        rating: '0',
        tino: 'false',
        owned: 'true',
        genre: ' Jazz ',
      });
      expect(filter.rating).toBe(0);
      expect(filter.tino).toBe(false);
      expect(filter.owned).toBe(true);
      expect(filter.genre).toBe('Jazz');
    });
  });

  describe('parseSegments', () => {
    it('lists categories and flags in URL order with the first category first', () => {
      const segments = parseSegments({
        sortBy: 'rating',
        owned: 'true',
        genre: 'Hip Hop',
        releaseYear: '2024',
        publisher: 'Backwoodz Studioz',
        wire: 'false',
      });
      expect(segments.map(s => s.label)).toEqual([
        'Hip Hop',
        'Owned',
        'Backwoodz Studioz',
        'no Wire',
      ]);
      expect(segments.map(s => s.primary)).toEqual([true, false, false, false]);
      expect(segments[3].negated).toBe(true);
    });

    it('has no primary segment without a category', () => {
      expect(parseSegments({ tino: 'true' })[0].primary).toBe(false);
    });

    it('ignores empty values', () => {
      expect(parseSegments({ genre: '', tino: 'maybe' })).toEqual([]);
    });
  });

  describe('targetParams', () => {
    const current = { city: 'New York', tino: 'true', sortBy: 'rating', sortDir: 'asc' };

    it('reset: only the new filter, newest releases first', () => {
      expect(targetParams('reset', { genre: 'Jazz' }, current)).toEqual({
        genre: 'Jazz',
        sortBy: 'releaseDate',
        sortDir: 'desc',
      });
    });

    it('add: keeps filters, order and sorting, appends the new filter', () => {
      const target = targetParams('add', { genre: 'Jazz' }, current);
      expect(target).toEqual({ ...current, genre: 'Jazz' });
      expect(Object.keys(target)).toEqual(['city', 'tino', 'sortBy', 'sortDir', 'genre']);
    });

    it('add: replaces a filter of the same kind in place', () => {
      const target = targetParams('add', { city: 'Berlin' }, current);
      expect(Object.keys(target)[0]).toBe('city');
      expect(target['city']).toBe('Berlin');
    });

    it('add: a year clears the decade and the other way round', () => {
      expect(targetParams('add', { releaseYear: 1994 }, { decade: '1990' })).toEqual({
        releaseYear: 1994,
      });
      expect(targetParams('add', { decade: 1990 }, { releaseYear: '1994' })).toEqual({
        decade: 1990,
      });
    });

    it('add: switching between year and decade keeps the place in the URL', () => {
      const target = targetParams(
        'add',
        { releaseYear: 1994 },
        {
          decade: '1990',
          genre: 'Hip Hop',
        },
      );
      expect(Object.keys(target)).toEqual(['releaseYear', 'genre']);
    });

    it('menu: resets and sorts by release year', () => {
      expect(targetParams('menu', { owned: true }, current)).toEqual({
        owned: true,
        sortBy: 'releaseYear',
        sortDir: 'desc',
      });
    });

    it('home: resets and sorts by last played', () => {
      expect(targetParams('home', { releaseYear: 2026 }, current)).toEqual({
        releaseYear: 2026,
        sortBy: 'lastPlayedDate',
        sortDir: 'desc',
      });
    });
  });

  describe('isPeriodFirst', () => {
    it('is true when the year or decade came before every category', () => {
      expect(isPeriodFirst({ releaseYear: '2025', tino: 'true', genre: 'Hip Hop' })).toBe(
        true,
      );
      expect(isPeriodFirst({ decade: '1990' })).toBe(true);
    });

    it('is false when a category came first or there is no period', () => {
      expect(isPeriodFirst({ genre: 'Hip Hop', releaseYear: '2025' })).toBe(false);
      expect(isPeriodFirst({ genre: 'Hip Hop' })).toBe(false);
    });
  });
});
