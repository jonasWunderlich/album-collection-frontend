import type { Feature, MultiPolygon, Polygon } from 'geojson';

export type CountryShape = Feature<Polygon | MultiPolygon, { name: string }>;

/**
 * Country names of the collection that Natural Earth (world-atlas) spells differently.
 * Keys are lower case; the collection's `code` and `name` values are looked up here first.
 */
const ALIASES: Record<string, string> = {
  us: 'United States of America',
  usa: 'United States of America',
  'united states': 'United States of America',
  uk: 'United Kingdom',
  'dominican republic': 'Dominican Rep.',
  'ivory coast': "Côte d'Ivoire",
  'bosnia-herzegovina': 'Bosnia and Herz.',
  'bosnia and herzegovina': 'Bosnia and Herz.',
  'central african republic': 'Central African Rep.',
  'democratic republic of the congo': 'Dem. Rep. Congo',
  'congo, democratic republic of the': 'Dem. Rep. Congo',
  'south sudan': 'S. Sudan',
  'equatorial guinea': 'Eq. Guinea',
  'north macedonia': 'Macedonia',
  'solomon islands': 'Solomon Is.',
  korea: 'South Korea',
  'republic of korea': 'South Korea',
  burma: 'Myanmar',
  'czech republic': 'Czechia',
};

let shapes: Promise<Map<string, CountryShape>> | undefined;

/**
 * Country outlines (Natural Earth 1:110m via world-atlas) by lower-case name. Loaded once and
 * on demand, so they only cost something when a map with countries is shown.
 */
export function loadCountryShapes(): Promise<Map<string, CountryShape>> {
  shapes ??= Promise.all([
    import('world-atlas/countries-110m.json'),
    import('topojson-client'),
  ]).then(([atlas, topojson]) => {
    const topology = atlas.default as unknown as Parameters<typeof topojson.feature>[0];
    const collection = topojson.feature(
      topology,
      (topology.objects as Record<string, never>)['countries'],
    ) as unknown as { features: CountryShape[] };
    return new Map(
      collection.features.map(shape => [
        shape.properties.name.toLowerCase(),
        unwrap(shape),
      ]),
    );
  });
  return shapes;
}

/**
 * Rings that cross the 180th meridian (Russia's far east, Fiji) jump from +180 to -180 and
 * would be drawn as a band around the whole globe. Their few points beyond it are pulled onto
 * the meridian, which costs only a sliver of land at this scale.
 */
function unwrap(shape: CountryShape): CountryShape {
  const fixRing = (ring: number[][]) =>
    ring.some(([lon]) => lon > 170) && ring.some(([lon]) => lon < -170)
      ? ring.map(([lon, lat]) => [lon < 0 ? 180 : lon, lat])
      : ring;
  const geometry = shape.geometry;
  if (geometry.type === 'Polygon') {
    geometry.coordinates = geometry.coordinates.map(fixRing);
  } else {
    geometry.coordinates = geometry.coordinates.map(polygon => polygon.map(fixRing));
  }
  return shape;
}

/** The outline for a country of the collection, tried by its code and its names. */
export function findCountryShape(
  shapes: Map<string, CountryShape>,
  names: (string | undefined | null)[],
): CountryShape | undefined {
  for (const name of names) {
    const key = name?.trim().toLowerCase();
    if (!key) continue;
    const shape = shapes.get(ALIASES[key]?.toLowerCase() ?? key);
    if (shape) return shape;
  }
  return undefined;
}
