import { Component, computed, inject, input, resource } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { DecadeService, YearService } from '../../../api';
import { findCountryShape, loadCountryShapes } from '../../../shared/country-shapes';
import { PeriodEntry } from '../../../shared/entry-types';
import {
  decodeEntities,
  DescriptionText,
  RankedItem,
  rankingOf,
} from '../../../shared/info-entry';
import { loadState, request } from '../../../shared/query';
import { DescriptionCarousel } from '../../../ui/description-carousel/description-carousel';
import { InfoMap, MapArea } from '../../../ui/info-map/info-map';
import { LoadError } from '../../../ui/load-error/load-error';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { PeriodKey } from '../../filter/types';
import { InfoList } from '../parts/info-list/info-list';
import { InfoYears } from '../parts/info-years/info-years';

/** Placeholder names in the rankings that aren't worth a filter link. */
const SKIPPED_ARTISTS = ['Various', 'Various Artists'];
const SKIPPED_LABELS = ['Not On Label'];

/**
 * Summary of a release year or decade, shown above the tiles while it is the first filter (set
 * before any category; filters added later only narrow the wall). Loads GET /year or /decade (a loading bar while
 * loading, nothing for a period the backend doesn't know, the load error when the request
 * failed) and shows the totals, a map with the countries (shaded by
 * albums), the albums per year of a decade, genres, styles, rankings and highlights.
 */
@Component({
  selector: 'app-period-summary',
  imports: [
    DescriptionCarousel,
    FilterLink,
    InfoMap,
    InfoList,
    InfoYears,
    LoadingBar,
    LoadError,
  ],
  templateUrl: './period-summary.html',
  styleUrls: ['../info-box/info-box.scss', './period-summary.scss'],
})
export class PeriodSummary {
  private readonly yearService = inject(YearService);
  private readonly decadeService = inject(DecadeService);
  private readonly albumFilterService = inject(AlbumFilterService);

  readonly kind = input.required<PeriodKey>();
  readonly value = input.required<number>();

  private readonly periodQuery = injectQuery(() => ({
    queryKey: [this.kind(), String(this.value())] as const,
    queryFn: ({ queryKey: [kind, value], signal }) =>
      request<PeriodEntry>(
        kind === 'decade'
          ? this.decadeService.decadeGet({ decade: value })
          : this.yearService.yearGet({ year: value }),
        signal,
      ),
  }));

  readonly period = this.periodQuery.data;

  /**
   * Loading bar while the box's data is on its way (also when it switches to another entry),
   * the load error with "Nochmal versuchen" when the request failed.
   */
  readonly load = loadState(this.periodQuery);

  readonly isDecade = computed(() => this.kind() === 'decade');

  /** "1990s" or "1968". */
  readonly title = computed(() =>
    this.isDecade() ? `${this.value()}s` : `${this.value()}`,
  );

  /** The decade a year belongs to, as a link target. */
  readonly decadeOfYear = computed(() => {
    if (this.isDecade()) return undefined;
    const decade = Number(this.period()?.decade);
    return Number.isFinite(decade) ? decade : undefined;
  });

  readonly totals = computed(() => this.period()?.totals);

  /** Share of the whole collection, e.g. "16.7 %". */
  readonly share = computed(() => {
    const share = this.totals()?.share;
    if (typeof share !== 'number' || share <= 0) return undefined;
    const percent = share * 100;
    return `${percent.toLocaleString('de-DE', { maximumFractionDigits: percent < 1 ? 2 : 1 })} %`;
  });

  readonly genres = computed(() => rankingOf(this.period()?.genres));
  readonly styles = computed(() => rankingOf(this.period()?.styles));
  readonly typicalStyles = computed(() => rankingOf(this.period()?.typicalStyles));

  readonly topArtists = computed(() =>
    rankingOf(this.period()?.artists, SKIPPED_ARTISTS),
  );
  readonly topLabels = computed(() => rankingOf(this.period()?.labels, SKIPPED_LABELS));
  readonly countries = computed(() => rankingOf(this.period()?.countries));

  /**
   * Cities come only as key ("New York, US"); the city filter takes the name in front of the
   * country, the key stays as label.
   */
  readonly cities = computed((): RankedItem[] => {
    const seen = new Set<string>();
    return (this.period()?.cities ?? []).flatMap(city => {
      const key = city.key ?? city.name;
      if (!key) return [];
      const name = decodeEntities(key.replace(/,[^,]*$/, '').trim() || key);
      if (seen.has(name.toLowerCase())) return [];
      seen.add(name.toLowerCase());
      return [{ value: name, label: decodeEntities(key), count: city.albums }];
    });
  });

  readonly highlights = computed(() =>
    (this.period()?.highlights ?? [])
      .filter(highlight => highlight.albumArtists?.length && highlight.title)
      .map(highlight => ({
        key: highlight.key,
        artists: highlight.albumArtists!.map(name => ({
          value: name,
          label: decodeEntities(name),
        })),
        title: decodeEntities(highlight.title!),
        year: highlight.releaseYear,
        rating: typeof highlight.myRating === 'number' ? highlight.myRating : undefined,
      })),
  );

  /** Country outlines, only loaded once there are countries to show. */
  /**
   * The written summary (`text`, German first) with its source, e.g. "KI-generiert
   * (claude-opus-5-5, 03.12.2026)" for `textSource: { type: "ai", model, generatedAt }`.
   */
  readonly descriptions = computed((): DescriptionText[] => {
    const period = this.period();
    const raw = period?.text;
    const byLang = typeof raw === 'string' ? { de: raw } : (raw ?? {});
    const lang = byLang['de'] ? 'de' : Object.keys(byLang).find(key => byLang[key]);
    const text = lang ? decodeEntities(byLang[lang]).trim() : '';
    if (!text) return [];
    const source = period?.textSource;
    const date = source?.generatedAt
      ? new Date(source.generatedAt).toLocaleDateString('de-DE', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
      : undefined;
    const details = [source?.model, date && date !== 'Invalid Date' ? date : undefined]
      .filter(Boolean)
      .join(', ');
    const kind = source?.type === 'ai' ? 'KI-generiert' : (source?.type ?? '');
    const label = [kind, details ? `(${details})` : ''].filter(Boolean).join(' ');
    return [{ text, source: label, lang: lang === 'de' ? undefined : lang }];
  });

  private readonly shapes = resource({
    params: () => (this.period()?.countries?.length ? true : undefined),
    loader: () => loadCountryShapes(),
  });

  /** Countries with an outline, shaded by albums; spellings sharing an outline are added up. */
  readonly countryAreas = computed((): MapArea[] => {
    const shapes = this.shapes.hasValue() ? this.shapes.value() : undefined;
    if (!shapes) return [];
    const byShape = new Map<object, MapArea & { best: number }>();
    for (const country of this.period()?.countries ?? []) {
      if (!country.code) continue;
      const shape = findCountryShape(shapes, [country.code]);
      if (!shape) continue;
      const albums = country.albums ?? 0;
      const area = byShape.get(shape);
      if (!area) {
        byShape.set(shape, {
          shape,
          label: country.code,
          value: country.code,
          count: albums,
          best: albums,
        });
      } else {
        area.count = (area.count ?? 0) + albums;
        if (albums > area.best) {
          area.best = albums;
          area.value = area.label = country.code;
        }
      }
    }
    return [...byShape.values()];
  });

  /** A click on a country on the map adds it to the filters (see LINK_BEHAVIOR.map). */
  showCountry(country: string): void {
    this.albumFilterService.follow('map', { country });
  }
}
