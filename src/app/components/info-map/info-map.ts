import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type * as MapLibre from 'maplibre-gl';

/** A place on the map; `value` is passed on when it is clicked. */
export interface MapMarker {
  lat: number;
  lon: number;
  label: string;
  value?: string;
  count?: number;
  /** The place the box is about (drawn bigger, not clickable). */
  main?: boolean;
}

/** [[south, west], [north, east]] as in the backend's `bounds`. */
export type MapBounds = [[number, number], [number, number]];

/** Free vector tiles without an API key (https://openfreemap.org). */
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

const SOURCE = 'places';

/** The map's stylesheet is its own bundle (angular.json) and only added once a map is shown. */
function loadStylesheet(): void {
  if (document.querySelector('link[data-maplibre]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'maplibre-gl.css';
  link.dataset['maplibre'] = '';
  document.head.appendChild(link);
}

function cssVar(name: string, fallback: string): string {
  return (
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
  );
}

/**
 * Map for the info boxes of cities and countries (MapLibre GL with OpenFreeMap tiles), zoomable
 * and movable. Centers on `bounds` if given (the city or country itself, even when markers lie
 * outside it), otherwise on all markers. Markers are circles sized by their album count.
 * `projection="globe"` turns it into a rotatable globe. MapLibre is loaded on demand, so it
 * only costs something when a box with a map is shown.
 */
@Component({
  selector: 'app-info-map',
  templateUrl: './info-map.html',
  styleUrl: './info-map.scss',
})
export class InfoMap {
  readonly markers = input<MapMarker[]>([]);
  readonly bounds = input<MapBounds>();
  /** Closest zoom when centering, e.g. lower for a whole country. */
  readonly maxZoom = input(11);
  readonly projection = input<'mercator' | 'globe'>('mercator');
  readonly markerClick = output<string>();

  private readonly container = viewChild.required<ElementRef<HTMLElement>>('map');
  /** Set once the library is loaded and the map style is ready. */
  private readonly map = signal<MapLibre.Map | undefined>(undefined);
  private lib?: typeof MapLibre;
  /** Set when the map can't be created, e.g. without WebGL. */
  readonly failed = signal(false);

  constructor() {
    afterNextRender(async () => {
      loadStylesheet();
      const module = await import('maplibre-gl');
      // The UMD build arrives as `default` or as the module itself, depending on the bundler.
      const lib = module as unknown as { default?: typeof MapLibre };
      this.lib = lib.default ?? (module as unknown as typeof MapLibre);
      try {
        this.createMap(this.lib);
      } catch {
        // No WebGL (old browser, test DOM): leave the map out instead of showing an empty box.
        this.failed.set(true);
      }
    });

    effect(() => {
      const map = this.map();
      if (map) this.draw(map, this.markers(), this.bounds(), this.maxZoom());
    });

    inject(DestroyRef).onDestroy(() => this.map()?.remove());
  }

  private createMap(lib: typeof MapLibre): void {
    const map = new lib.Map({
      container: this.container().nativeElement,
      style: MAP_STYLE,
      center: [0, 20],
      zoom: 1,
      // Page scrolling stays page scrolling; zoom with the buttons, a pinch or a double click.
      scrollZoom: false,
      attributionControl: { compact: true },
    });
    map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-left');

    const color = cssVar('--text-color-link', '#009eff');
    const hover = cssVar('--text-color-link-hover', '#ff00bf');
    const highlight = cssVar('--text-color-link-external', '#ff8000');

    map.on('load', () => {
      map.setProjection({ type: this.projection() });
      map.addSource(SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        promoteId: 'id',
      });
      map.addLayer({
        id: SOURCE,
        type: 'circle',
        source: SOURCE,
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-color': [
            'case',
            ['get', 'main'],
            highlight,
            ['boolean', ['feature-state', 'hover'], false],
            hover,
            color,
          ],
          'circle-opacity': 0.85,
          'circle-stroke-color': '#fff',
          'circle-stroke-width': 1.5,
        },
      });

      const popup = new lib.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 10,
      });
      let hovered: string | number | undefined;
      map.on('mousemove', SOURCE, event => {
        const feature = event.features?.[0];
        if (!feature) return;
        if (hovered !== undefined)
          map.setFeatureState({ source: SOURCE, id: hovered }, { hover: false });
        hovered = feature.id;
        if (hovered !== undefined)
          map.setFeatureState({ source: SOURCE, id: hovered }, { hover: true });
        map.getCanvas().style.cursor = feature.properties['value'] ? 'pointer' : '';
        popup.setLngLat(event.lngLat).setText(feature.properties['title']).addTo(map);
      });
      map.on('mouseleave', SOURCE, () => {
        if (hovered !== undefined)
          map.setFeatureState({ source: SOURCE, id: hovered }, { hover: false });
        hovered = undefined;
        map.getCanvas().style.cursor = '';
        popup.remove();
      });
      map.on('click', SOURCE, event => {
        const value = event.features?.[0]?.properties['value'];
        if (typeof value === 'string' && value) this.markerClick.emit(value);
      });

      this.map.set(map);
    });
  }

  private draw(
    map: MapLibre.Map,
    markers: MapMarker[],
    bounds: MapBounds | undefined,
    maxZoom: number,
  ): void {
    const maxCount = Math.max(1, ...markers.map(marker => marker.count ?? 0));
    const source = map.getSource<MapLibre.GeoJSONSource>(SOURCE);
    source?.setData({
      type: 'FeatureCollection',
      features: markers.map((marker, id) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [marker.lon, marker.lat] },
        properties: {
          id,
          title: marker.label + (marker.count !== undefined ? ` (${marker.count})` : ''),
          value: marker.main ? '' : (marker.value ?? ''),
          main: !!marker.main,
          radius: marker.main ? 9 : 4 + 10 * Math.sqrt((marker.count ?? 0) / maxCount),
        },
      })),
    });

    // [[south, west], [north, east]] → MapLibre's [[west, south], [east, north]]
    const area: [[number, number], [number, number]] | undefined = bounds
      ? [
          [bounds[0][1], bounds[0][0]],
          [bounds[1][1], bounds[1][0]],
        ]
      : markers.length
        ? [
            [Math.min(...markers.map(m => m.lon)), Math.min(...markers.map(m => m.lat))],
            [Math.max(...markers.map(m => m.lon)), Math.max(...markers.map(m => m.lat))],
          ]
        : undefined;
    if (area) map.fitBounds(area, { padding: 36, maxZoom, animate: false });
  }
}
