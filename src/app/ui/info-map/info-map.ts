import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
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
  /** Extra text after the label in the popup, e.g. "Club · 1973–2006". */
  detail?: string;
  /** Drawn paler, e.g. a venue that has closed. */
  faded?: boolean;
}

/** A country (or other area) drawn as a filled shape; `value` is passed on when clicked. */
export interface MapArea {
  shape: Feature<Polygon | MultiPolygon>;
  label: string;
  value?: string;
  count?: number;
  /** The area the box is about (highlighted, not clickable). */
  main?: boolean;
}

/** [[south, west], [north, east]] as in the backend's `bounds`. */
export type MapBounds = [[number, number], [number, number]];

/** Free vector tiles without an API key (https://openfreemap.org). */
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

const PLACES = 'places';
const AREAS = 'areas';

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
 * Map for the info boxes and the world view (MapLibre GL with OpenFreeMap tiles), zoomable and
 * movable. Centers on `bounds` if given (the city or country itself, even when markers lie
 * outside it), otherwise on the markers and areas; with `fit` off it keeps the whole world.
 * Markers are circles sized by their album count, areas are shaded by it.
 * `projection="globe"` turns it into a rotatable globe. MapLibre is loaded on demand, so it
 * only costs something when a map is shown. Without a single marker or area to draw there is
 * no map at all instead of an empty one.
 */
@Component({
  selector: 'app-info-map',
  templateUrl: './info-map.html',
  styleUrl: './info-map.scss',
})
export class InfoMap {
  readonly markers = input<MapMarker[]>([]);
  readonly areas = input<MapArea[]>([]);
  readonly bounds = input<MapBounds>();
  /** Closest zoom when centering, e.g. lower for a whole country. */
  readonly maxZoom = input(11);
  /** Frames the bounds, markers and areas; off shows the whole world. */
  readonly fit = input(true);
  readonly projection = input<'mercator' | 'globe'>('mercator');
  readonly markerClick = output<string>();
  readonly areaClick = output<string>();

  /** Markers with real coordinates; the rest can't be placed. */
  readonly places = computed(() => this.markers().filter(isPlaced));
  /** The bounds, if they are real coordinates. */
  readonly frameBounds = computed(() => {
    const bounds = this.bounds();
    return bounds && bounds.every(([lat, lon]) => isPlaced({ lat, lon }))
      ? bounds
      : undefined;
  });
  /**
   * False when nothing would be drawn (no marker or area with coordinates); then the map is
   * left out. Bounds alone only frame an empty map, so they don't count.
   */
  readonly hasPlaces = computed(
    () => this.places().length > 0 || this.areas().length > 0,
  );

  private readonly container = viewChild<ElementRef<HTMLElement>>('map');
  /** The MapLibre map, from its creation on. */
  private instance?: MapLibre.Map;
  /** Set once the library is loaded and the map style is ready. */
  private readonly map = signal<MapLibre.Map | undefined>(undefined);
  /** Set when the map can't be created, e.g. without WebGL. */
  readonly failed = signal(false);
  /** What the map was last framed on, to frame it again when its size changes. */
  private frame?: { area: [[number, number], [number, number]]; maxZoom: number };
  /** Set once the user moves or zooms the map, so a resize doesn't undo that. */
  private userMoved = false;

  constructor() {
    // The map is created once its container is there (only with places to show) and removed
    // with it.
    let creating = false;
    afterRenderEffect(async () => {
      const element = this.container()?.nativeElement;
      if (this.instance && this.instance.getContainer() !== element) {
        this.instance.remove();
        this.instance = undefined;
        this.map.set(undefined);
      }
      if (!element || this.instance || creating) return;
      creating = true;
      loadStylesheet();
      const module = await import('maplibre-gl');
      // The UMD build arrives as `default` or as the module itself, depending on the bundler.
      const lib = module as unknown as { default?: typeof MapLibre };
      try {
        if (this.container()?.nativeElement === element) {
          this.createMap(element, lib.default ?? (module as unknown as typeof MapLibre));
        }
      } catch {
        // No WebGL (old browser, test DOM): leave the map out instead of showing an empty box.
        this.failed.set(true);
      } finally {
        creating = false;
      }
    });

    effect(() => {
      const map = this.map();
      if (map) {
        this.draw(
          map,
          this.places(),
          this.areas(),
          this.frameBounds(),
          this.maxZoom(),
          this.fit(),
        );
      }
    });

    // Switching between globe and flat map: change the projection and show the whole world again.
    let shownProjection: 'mercator' | 'globe' | undefined;
    effect(() => {
      const map = this.map();
      const projection = this.projection();
      if (!map) return;
      if (shownProjection && shownProjection !== projection) {
        map.setProjection({ type: projection });
        if (!this.fit()) map.jumpTo(this.worldView(projection));
      }
      shownProjection = projection;
    });

    inject(DestroyRef).onDestroy(() => this.instance?.remove());
  }

  /** Center and zoom that show the whole globe, or the flat world across the map's width. */
  private worldView(projection: 'mercator' | 'globe'): {
    center: [number, number];
    zoom: number;
  } {
    const width = this.container()?.nativeElement.clientWidth ?? 0;
    if (projection === 'globe') {
      // Smaller in narrow containers (phones)
      return { center: [-30, 35], zoom: width < 600 ? 0.7 : 1.4 };
    }
    // One world copy is 512px wide at zoom 0
    return { center: [10, 30], zoom: width ? Math.log2(width / 512) : 1 };
  }

  private createMap(element: HTMLElement, lib: typeof MapLibre): void {
    const map = new lib.Map({
      container: element,
      style: MAP_STYLE,
      ...this.worldView(this.projection()),
      // Page scrolling stays page scrolling; zoom with the buttons, a pinch or a double click.
      scrollZoom: false,
      attributionControl: { compact: true },
    });
    this.instance = map;
    map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-left');

    const color = cssVar('--text-color-link', '#009eff');
    const hover = cssVar('--text-color-link-hover', '#ff00bf');
    const highlight = cssVar('--text-color-link-external', '#ff8000');
    const hovering: MapLibre.ExpressionSpecification = [
      'boolean',
      ['feature-state', 'hover'],
      false,
    ];

    // The OpenFreeMap/OpenStreetMap credits start collapsed behind the ⓘ button.
    // MapLibre opens them once the attribution text arrives, so close them when the map settles.
    const collapseAttribution = () =>
      element
        .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')
        ?.classList.remove('maplibregl-compact-show');
    map.once('idle', collapseAttribution);

    // MapLibre follows its container's size by itself; keep the place framed when the map grows
    // (e.g. stretched to the height of the infos beside it), unless the user moved it.
    map.on('movestart', event => {
      if (event.originalEvent) this.userMoved = true;
    });
    map.on('resize', () => {
      if (this.frame && !this.userMoved) {
        map.fitBounds(this.frame.area, {
          padding: 36,
          maxZoom: this.frame.maxZoom,
          animate: false,
        });
      }
    });

    map.on('load', () => {
      collapseAttribution();
      map.setProjection({ type: this.projection() });
      const empty = { type: 'FeatureCollection' as const, features: [] };
      map.addSource(AREAS, { type: 'geojson', data: empty, promoteId: 'id' });
      map.addSource(PLACES, { type: 'geojson', data: empty, promoteId: 'id' });

      // Areas: shaded by albums (log scale), pink on hover, the box's own area orange
      map.addLayer({
        id: AREAS,
        type: 'fill',
        source: AREAS,
        paint: {
          'fill-color': ['case', ['get', 'main'], highlight, hovering, hover, color],
          'fill-opacity': [
            'case',
            ['get', 'main'],
            0.15,
            hovering,
            0.6,
            ['interpolate', ['linear'], ['get', 'weight'], 0, 0.08, 1, 0.5],
          ],
        },
      });
      map.addLayer({
        id: `${AREAS}-outline`,
        type: 'line',
        source: AREAS,
        paint: {
          'line-color': ['case', ['get', 'main'], highlight, color],
          'line-width': ['case', ['get', 'main'], 1.5, 0.5],
          'line-opacity': 0.7,
        },
      });

      map.addLayer({
        id: PLACES,
        type: 'circle',
        source: PLACES,
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-color': ['case', ['get', 'main'], highlight, hovering, hover, color],
          'circle-opacity': ['case', ['get', 'faded'], 0.45, 0.85],
          'circle-stroke-color': cssVar('--color-white', '#fff'),
          'circle-stroke-width': 1.5,
        },
      });

      const popup = new lib.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 10,
      });
      let hovered: { source: string; id: string | number } | undefined;
      const unhover = () => {
        if (hovered) map.setFeatureState(hovered, { hover: false });
        hovered = undefined;
        map.getCanvas().style.cursor = '';
        popup.remove();
      };

      map.on('mousemove', event => {
        // Places sit on top of areas, so they win when both are under the pointer.
        const [feature] = map.queryRenderedFeatures(event.point, {
          layers: [PLACES, AREAS],
        });
        if (!feature || feature.id === undefined) return unhover();
        const id = { source: feature.source, id: feature.id };
        if (hovered?.source !== id.source || hovered.id !== id.id) {
          unhover();
          hovered = id;
          map.setFeatureState(id, { hover: true });
        }
        map.getCanvas().style.cursor = feature.properties['value'] ? 'pointer' : '';
        popup.setLngLat(event.lngLat).setText(feature.properties['title']).addTo(map);
      });
      map.on('mouseout', unhover);

      map.on('click', event => {
        const [feature] = map.queryRenderedFeatures(event.point, {
          layers: [PLACES, AREAS],
        });
        // Touch screens have no hover: a tap on a place shows its name, a tap beside it hides it.
        if (feature?.source === PLACES) {
          popup.setLngLat(event.lngLat).setText(feature.properties['title']).addTo(map);
        } else if (!feature) {
          popup.remove();
        }
        const value = feature?.properties['value'];
        if (typeof value !== 'string' || !value) return;
        if (feature.source === PLACES) this.markerClick.emit(value);
        else this.areaClick.emit(value);
      });

      this.map.set(map);
    });
  }

  private draw(
    map: MapLibre.Map,
    markers: MapMarker[],
    areas: MapArea[],
    bounds: MapBounds | undefined,
    maxZoom: number,
    fit: boolean,
  ): void {
    const title = (label: string, count?: number) =>
      label + (count !== undefined ? ` (${count.toLocaleString('de-DE')})` : '');

    const maxCount = Math.max(1, ...markers.map(marker => marker.count ?? 0));
    map.getSource<MapLibre.GeoJSONSource>(PLACES)?.setData({
      type: 'FeatureCollection',
      features: markers.map((marker, id) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [marker.lon, marker.lat] },
        properties: {
          id,
          title:
            title(marker.label, marker.count) +
            (marker.detail ? ` · ${marker.detail}` : ''),
          value: marker.main ? '' : (marker.value ?? ''),
          main: !!marker.main,
          faded: !!marker.faded,
          // Places without a count (e.g. venues) all get the same size
          radius: marker.main
            ? 9
            : marker.count === undefined
              ? 5
              : 3 + 10 * Math.sqrt(marker.count / maxCount),
        },
      })),
    });

    const maxLog = Math.log1p(Math.max(1, ...areas.map(area => area.count ?? 0)));
    map.getSource<MapLibre.GeoJSONSource>(AREAS)?.setData({
      type: 'FeatureCollection',
      features: areas.map((area, id) => ({
        ...area.shape,
        properties: {
          id,
          title: title(area.label, area.count),
          value: area.main ? '' : (area.value ?? ''),
          main: !!area.main,
          weight: Math.log1p(area.count ?? 0) / maxLog,
        },
      })),
    });

    if (!fit) return;
    // [[south, west], [north, east]] → MapLibre's [[west, south], [east, north]]
    const points: [number, number][] = [
      ...markers.map((m): [number, number] => [m.lon, m.lat]),
      ...areas.flatMap(area => outerRing(area.shape)),
    ];
    const area: [[number, number], [number, number]] | undefined = bounds
      ? [
          [bounds[0][1], bounds[0][0]],
          [bounds[1][1], bounds[1][0]],
        ]
      : points.length
        ? [
            [Math.min(...points.map(p => p[0])), Math.min(...points.map(p => p[1]))],
            [Math.max(...points.map(p => p[0])), Math.max(...points.map(p => p[1]))],
          ]
        : undefined;
    if (!area) return;
    this.frame = { area, maxZoom };
    this.userMoved = false;
    map.fitBounds(area, { padding: 36, maxZoom, animate: false });
  }
}

/** True for real coordinates; 0/0 ("null island") is what missing ones turn into. */
function isPlaced({ lat, lon }: { lat: number; lon: number }): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);
}

/** Corner points of the biggest polygon of a shape, enough for framing it. */
function outerRing(shape: Feature<Polygon | MultiPolygon>): [number, number][] {
  const polygons =
    shape.geometry.type === 'Polygon'
      ? [shape.geometry.coordinates]
      : shape.geometry.coordinates;
  const biggest = polygons.reduce((a, b) => (b[0].length > a[0].length ? b : a));
  return biggest[0] as [number, number][];
}
