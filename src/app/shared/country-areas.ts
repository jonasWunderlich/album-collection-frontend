import { computed, resource, Signal } from '@angular/core';
import type { MapArea } from '../ui/info-map/info-map';
import { CountryShape, findCountryShape, loadCountryShapes } from './country-shapes';

type CountryShapes = Map<string, CountryShape>;

/**
 * The country outlines, loaded on demand and only while `when` is true (e.g. only for a
 * country box). Call it in an injection context (a field initializer).
 */
export function injectCountryShapes(
  when: () => boolean = () => true,
): Signal<CountryShapes | undefined> {
  const shapes = resource({
    params: () => (when() ? true : undefined),
    loader: () => loadCountryShapes(),
  });
  return computed(() => (shapes.hasValue() ? shapes.value() : undefined));
}

/** A country's names: plain text, or one per language ({ "en": "Germany" }). */
export function countryNames(name: unknown): (string | undefined)[] {
  const names = typeof name === 'object' && name ? Object.values(name) : [name];
  return names.map(value => (typeof value === 'string' ? value : undefined));
}

/** One country of a ranking, as /world and /year or /decade send it. */
interface CountryCount {
  code?: string;
  albums?: number;
}

/**
 * Countries with an outline, shaded by albums. Spellings that share one outline ("Germany",
 * "germany") are added up and filter by the biggest one; countries without an outline are
 * left out. `namesOf` gives the names to find the outline by (the `code` comes first),
 * `labelOf` the label on the map (default: the code).
 */
export function countryAreas<T extends CountryCount>(
  countries: readonly T[] | undefined,
  shapes: CountryShapes | undefined,
  options: {
    namesOf?: (country: T) => (string | undefined)[];
    labelOf?: (country: T) => string;
  } = {},
): MapArea[] {
  if (!shapes) return [];
  const byShape = new Map<object, MapArea & { best: number }>();
  for (const country of countries ?? []) {
    if (!country.code) continue;
    const shape = findCountryShape(shapes, [
      country.code,
      ...(options.namesOf?.(country) ?? []),
    ]);
    if (!shape) continue;
    const albums = country.albums ?? 0;
    const label = options.labelOf?.(country) ?? country.code;
    const area = byShape.get(shape);
    if (!area) {
      byShape.set(shape, {
        shape,
        label,
        value: country.code,
        count: albums,
        best: albums,
      });
    } else {
      area.count = (area.count ?? 0) + albums;
      if (albums > area.best) {
        area.best = albums;
        area.value = country.code;
        area.label = label;
      }
    }
  }
  return [...byShape.values()];
}
