import { countryAreas, countryNames } from './country-areas';
import { loadCountryShapes } from './country-shapes';

const SLOW = 20_000;

describe('country areas', () => {
  it('reads plain and per-language names', () => {
    expect(countryNames('Germany')).toEqual(['Germany']);
    expect(countryNames({ en: 'Germany', de: 'Deutschland' })).toEqual([
      'Germany',
      'Deutschland',
    ]);
    expect(countryNames(undefined)).toEqual([undefined]);
  });

  it(
    'adds up spellings that share an outline and filters by the biggest one',
    async () => {
      const shapes = await loadCountryShapes();
      const areas = countryAreas(
        [
          { code: 'Germany', albums: 3 },
          { code: 'germany', albums: 5 },
          { code: 'UK', albums: 2 },
          { code: 'Atlantis', albums: 9 },
          { albums: 4 },
        ],
        shapes,
      );
      expect(areas.map(({ label, value, count }) => ({ label, value, count }))).toEqual([
        { label: 'germany', value: 'germany', count: 8 },
        { label: 'UK', value: 'UK', count: 2 },
      ]);
    },
    SLOW,
  );

  it(
    'finds outlines by name and labels them as asked',
    async () => {
      const shapes = await loadCountryShapes();
      const [area] = countryAreas([{ code: 'XX', albums: 1, name: 'France' }], shapes, {
        namesOf: country => [country.name],
        labelOf: country => country.name,
      });
      expect(area.label).toBe('France');
      expect(area.value).toBe('XX');
    },
    SLOW,
  );

  it('is empty until the outlines are loaded', () => {
    expect(countryAreas([{ code: 'Germany', albums: 1 }], undefined)).toEqual([]);
  });
});
