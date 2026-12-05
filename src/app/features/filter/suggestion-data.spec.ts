import { catalogOf } from './suggestion-data';

describe('catalogOf', () => {
  it('turns the lists of GET /world into filter values', () => {
    expect(
      catalogOf({
        genres: [{ name: 'Hip Hop', albums: 900 }],
        styles: [{ name: 'Trip Hop', albums: 80 }],
        labels: [{ name: 'Rawkus', albums: 9 }],
        artists: [{ name: 'Nas', albums: 12 }],
        cities: [{ name: 'Bristol', key: 'Bristol, UK', albums: 30 }],
        countries: [
          { code: 'DE', name: { de: 'Deutschland', en: 'Germany' }, albums: 50 },
          { name: 'No code' },
        ],
      }),
    ).toEqual([
      { key: 'genre', value: 'Hip Hop', albums: 900 },
      { key: 'style', value: 'Trip Hop', albums: 80 },
      { key: 'publisher', value: 'Rawkus', albums: 9 },
      { key: 'albumArtist', value: 'Nas', albums: 12 },
      { key: 'city', value: 'Bristol', albums: 30 },
      { key: 'country', value: 'DE', label: 'Deutschland', albums: 50 },
    ]);
  });

  it('is empty without data', () => {
    expect(catalogOf(undefined)).toEqual([]);
  });
});
