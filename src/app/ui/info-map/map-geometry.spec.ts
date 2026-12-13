import { asMapBounds, boundsOf, hasCoordinates, isNear } from './map-geometry';

describe('map geometry', () => {
  it('knows places with coordinates', () => {
    expect(hasCoordinates({ lat: 1, lon: 2 })).toBe(true);
    expect(hasCoordinates({ lat: 1, lon: null })).toBe(false);
    expect(hasCoordinates({})).toBe(false);
  });

  it('accepts only two corners of numbers as bounds', () => {
    expect(
      asMapBounds([
        [1, 2],
        [3, 4],
      ]),
    ).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(asMapBounds([[1, 2]])).toBeUndefined();
    expect(
      asMapBounds([
        [1, '2'],
        [3, 4],
      ]),
    ).toBeUndefined();
    expect(asMapBounds(undefined)).toBeUndefined();
  });

  it('frames points', () => {
    expect(boundsOf([])).toBeUndefined();
    expect(
      boundsOf([
        { lat: 52, lon: 13 },
        { lat: 48, lon: 11 },
      ]),
    ).toEqual([
      [48, 11],
      [52, 13],
    ]);
  });

  it('counts points up to half the area beyond it as near', () => {
    const area: [[number, number], [number, number]] = [
      [0, 0],
      [2, 2],
    ];
    expect(isNear({ lat: 2.9, lon: 1 }, area)).toBe(true);
    expect(isNear({ lat: 3.1, lon: 1 }, area)).toBe(false);
  });
});
