import { findCountryShape, loadCountryShapes } from './country-shapes';

// Loading the outlines takes a few seconds when the whole suite runs in parallel
const SLOW = 20_000;

describe('country shapes', () => {
  it(
    'finds outlines by code, name or alias',
    async () => {
      const shapes = await loadCountryShapes();
      expect(findCountryShape(shapes, ['Germany'])?.properties.name).toBe('Germany');
      expect(findCountryShape(shapes, ['US'])?.properties.name).toBe(
        'United States of America',
      );
      expect(findCountryShape(shapes, ['UK'])?.properties.name).toBe('United Kingdom');
      expect(
        findCountryShape(shapes, ['Owl Kingdom', 'Ivory Coast'])?.properties.name,
      ).toBe("Côte d'Ivoire");
      expect(findCountryShape(shapes, ['Owl Kingdom', ''])).toBeUndefined();
    },
    SLOW,
  );

  it(
    'keeps rings that cross the 180th meridian on one side',
    async () => {
      const shapes = await loadCountryShapes();
      const russia = findCountryShape(shapes, ['Russia'])!;
      const lons =
        russia.geometry.type === 'MultiPolygon'
          ? russia.geometry.coordinates.flatMap(polygon => polygon[0].map(([lon]) => lon))
          : [];
      const crossing =
        russia.geometry.type === 'MultiPolygon'
          ? russia.geometry.coordinates.filter(polygon =>
              polygon[0].some(([lon]) => lon > 170),
            )
          : [];
      expect(lons.length).toBeGreaterThan(0);
      for (const polygon of crossing) {
        expect(polygon[0].every(([lon]) => lon >= 0)).toBe(true);
      }
    },
    SLOW,
  );
});
