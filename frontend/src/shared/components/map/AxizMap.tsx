import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
  type MapMouseEvent,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import {
  TerraDraw,
  TerraDrawCircleMode,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import { getLiveStatusMeta } from '../../../features/fleet/utils/liveStatusMeta';
import type {
  GeofenceDto,
  GeoJsonLineString,
  GeoJsonPoint,
  GeoJsonPolygon,
  LiveUnitDto,
  RouteDto,
  TrackPointDto,
  Uuid,
} from '../../types/api';
import { formatRelativeTime, NUEVO_LAREDO_CENTER } from '../../utils/date';

setWorkerUrl(maplibreWorkerUrl);
import {
  buildCorridorBufferFeatureCollection,
  buildGeofencesFeatureCollection,
  buildRoutesLineFeatureCollection,
  buildWaypointsFeatureCollection,
  extractCircleFromPolygon,
  normalizeGeoJsonPolygon,
  OPENFREEMAP_LIBERTY_STYLE,
} from '../../utils/geoJsonBuilders';

export type MapInteractionMode = 'view' | 'draw-circle' | 'draw-polygon' | 'pick-waypoints';

export interface DraftGeofencePreview {
  type: 'Circle' | 'Polygon';
  kind: 'Allowed' | 'Restricted';
  geometry: GeoJsonPoint | GeoJsonPolygon;
  radiusMeters?: number;
  color?: string;
}

export interface DraftRoutePreview {
  waypoints: GeoJsonPoint[];
  path?: GeoJsonLineString | null;
  corridorMeters: number;
}

export interface AxizMapProps {
  geofences?: GeofenceDto[];
  routes?: Pick<RouteDto, 'id' | 'name' | 'path' | 'corridorMeters'>[];
  liveUnits?: LiveUnitDto[];
  selectedUnitId?: Uuid | null;
  trackPath?: GeoJsonLineString | null;
  trackPoints?: TrackPointDto[];
  draftGeofence?: DraftGeofencePreview | null;
  draftRoute?: DraftRoutePreview | null;
  interactionMode?: MapInteractionMode;
  focusBounds?: [[number, number], [number, number]] | null;
  focusCenter?: [number, number] | null;
  height?: string;
  onCircleDrawn?: (center: GeoJsonPoint, radiusMeters: number) => void;
  onPolygonDrawn?: (polygon: GeoJsonPolygon) => void;
  onWaypointAdded?: (point: GeoJsonPoint) => void;
  onSelectUnit?: (unitId: Uuid) => void;
}

const SOURCE_GEOFENCES = 'axiz-geofences-src';
const SOURCE_CORRIDORS = 'axiz-corridors-src';
const SOURCE_ROUTES = 'axiz-routes-src';
const SOURCE_TRACK_LINE = 'axiz-track-line-src';
const SOURCE_TRACK_POINTS = 'axiz-track-points-src';
const SOURCE_DRAFT_GEOFENCE = 'axiz-draft-geofence-src';
const SOURCE_DRAFT_CORRIDOR = 'axiz-draft-corridor-src';
const SOURCE_DRAFT_ROUTE = 'axiz-draft-route-src';
const SOURCE_WAYPOINTS = 'axiz-waypoints-src';

export function AxizMap({
  geofences = [],
  routes = [],
  liveUnits = [],
  selectedUnitId = null,
  trackPath = null,
  trackPoints = [],
  draftGeofence = null,
  draftRoute = null,
  interactionMode = 'view',
  focusBounds = null,
  focusCenter = null,
  height = '440px',
  onCircleDrawn,
  onPolygonDrawn,
  onWaypointAdded,
  onSelectUnit,
}: AxizMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const drawRef = useRef<TerraDraw | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [styleReady, setStyleReady] = useState<boolean>(false);
  const [cursorLngLat, setCursorLngLat] = useState<[number, number]>(NUEVO_LAREDO_CENTER);

  const callbacksRef = useRef({
    onCircleDrawn,
    onPolygonDrawn,
    onWaypointAdded,
    onSelectUnit,
    interactionMode,
  });
  callbacksRef.current = {
    onCircleDrawn,
    onPolygonDrawn,
    onWaypointAdded,
    onSelectUnit,
    interactionMode,
  };

  // 1. Initialize MapLibre GL JS with OpenFreeMap vector tiles centered on Nuevo Laredo
  useEffect(() => {
    if (!containerRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: OPENFREEMAP_LIBERTY_STYLE,
      center: NUEVO_LAREDO_CENTER,
      zoom: 11.4,
      attributionControl: {},
    });

    map.addControl(new NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(new ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

    map.on('mousemove', (e: MapMouseEvent) => {
      setCursorLngLat([Number(e.lngLat.lng.toFixed(5)), Number(e.lngLat.lat.toFixed(5))]);
    });

    map.on('click', (e: MapMouseEvent) => {
      if (callbacksRef.current.interactionMode === 'pick-waypoints') {
        callbacksRef.current.onWaypointAdded?.({
          type: 'Point',
          coordinates: [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))],
        });
      }
    });

    map.on('load', () => {
      // Saved Geofences layers
      map.addSource(SOURCE_GEOFENCES, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-geofences-fill',
        type: 'fill',
        source: SOURCE_GEOFENCES,
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.2,
        },
      });
      map.addLayer({
        id: 'axiz-geofences-outline',
        type: 'line',
        source: SOURCE_GEOFENCES,
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.2,
          'line-dasharray': [
            'case',
            ['==', ['get', 'kind'], 'Restricted'],
            ['literal', [3, 2]],
            ['literal', [1, 0]],
          ],
        },
      });

      // Saved Route Corridors & Centerlines
      map.addSource(SOURCE_CORRIDORS, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-corridors-fill',
        type: 'fill',
        source: SOURCE_CORRIDORS,
        paint: {
          'fill-color': '#213D71',
          'fill-opacity': 0.16,
        },
      });
      map.addLayer({
        id: 'axiz-corridors-outline',
        type: 'line',
        source: SOURCE_CORRIDORS,
        paint: {
          'line-color': '#213D71',
          'line-width': 1.2,
          'line-opacity': 0.5,
        },
      });

      map.addSource(SOURCE_ROUTES, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-routes-line',
        type: 'line',
        source: SOURCE_ROUTES,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#213D71',
          'line-width': 3.5,
        },
      });

      // Draft Geofence preview
      map.addSource(SOURCE_DRAFT_GEOFENCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-draft-geofence-fill',
        type: 'fill',
        source: SOURCE_DRAFT_GEOFENCE,
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.3,
        },
      });
      map.addLayer({
        id: 'axiz-draft-geofence-outline',
        type: 'line',
        source: SOURCE_DRAFT_GEOFENCE,
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3,
        },
      });

      // Draft Route Corridor + Line + Waypoints
      map.addSource(SOURCE_DRAFT_CORRIDOR, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-draft-corridor-fill',
        type: 'fill',
        source: SOURCE_DRAFT_CORRIDOR,
        paint: {
          'fill-color': '#0ea5e9',
          'fill-opacity': 0.24,
        },
      });

      map.addSource(SOURCE_DRAFT_ROUTE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-draft-route-line',
        type: 'line',
        source: SOURCE_DRAFT_ROUTE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#0284c7',
          'line-width': 4,
        },
      });

      map.addSource(SOURCE_WAYPOINTS, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-waypoints-circle',
        type: 'circle',
        source: SOURCE_WAYPOINTS,
        paint: {
          'circle-radius': 8,
          'circle-color': '#213D71',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#CBC4B1',
        },
      });

      // Historical / Simulated Trajectory Line + Sample Points (inside vs outside corridor)
      map.addSource(SOURCE_TRACK_LINE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-track-line-layer',
        type: 'line',
        source: SOURCE_TRACK_LINE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#0d9488',
          'line-width': 4,
          'line-dasharray': [2, 1],
        },
      });

      map.addSource(SOURCE_TRACK_POINTS, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'axiz-track-points-layer',
        type: 'circle',
        source: SOURCE_TRACK_POINTS,
        paint: {
          'circle-radius': 5.5,
          'circle-color': [
            'case',
            ['==', ['get', 'insideCorridor'], false],
            '#DC2626',
            '#10B981',
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });

      // Initialize Terra Draw for interactive Circle and Polygon creation
      const draw = new TerraDraw({
        adapter: new TerraDrawMapLibreGLAdapter({ map }),
        modes: [
          new TerraDrawCircleMode({
            styles: {
              fillColor: '#213D71',
              fillOpacity: 0.25,
              outlineColor: '#213D71',
              outlineWidth: 2,
            },
          }),
          new TerraDrawPolygonMode({
            styles: {
              fillColor: '#DC2626',
              fillOpacity: 0.25,
              outlineColor: '#DC2626',
              outlineWidth: 2,
              closingPointColor: '#213D71',
              closingPointWidth: 6,
            },
          }),
          new TerraDrawSelectMode({
            flags: {
              polygon: { feature: { draggable: true } },
              circle: { feature: { draggable: true } },
            },
          }),
        ],
      });

      draw.start();
      draw.on('finish', (id, context) => {
        const snapshot = draw.getSnapshotFeature(id);
        if (!snapshot || snapshot.geometry.type !== 'Polygon') return;

        const polyCoords = snapshot.geometry.coordinates as number[][][];
        if (context.mode === 'circle') {
          const { center, radiusMeters } = extractCircleFromPolygon(polyCoords);
          draw.clear();
          callbacksRef.current.onCircleDrawn?.(center, radiusMeters);
        } else if (context.mode === 'polygon') {
          const normalized = normalizeGeoJsonPolygon(polyCoords);
          draw.clear();
          callbacksRef.current.onPolygonDrawn?.(normalized);
        }
      });

      drawRef.current = draw;
      setStyleReady(true);
    });

    mapRef.current = map;

    return () => {
      try {
        drawRef.current?.stop();
      } catch {
        // Ignore cleanup when map unmounts before load
      }
      drawRef.current = null;
      mapRef.current = null;
      setStyleReady(false);
      map.remove();
    };
  }, []);

  // 2. Sync Terra Draw active mode and cursor style
  useEffect(() => {
    const draw = drawRef.current;
    const map = mapRef.current;
    if (!styleReady || !draw || !map) return;

    draw.clear();
    if (interactionMode === 'draw-circle') {
      draw.setMode('circle');
      map.getCanvas().style.cursor = 'crosshair';
    } else if (interactionMode === 'draw-polygon') {
      draw.setMode('polygon');
      map.getCanvas().style.cursor = 'crosshair';
    } else if (interactionMode === 'pick-waypoints') {
      draw.setMode('static');
      map.getCanvas().style.cursor = 'copy';
    } else {
      draw.setMode('static');
      map.getCanvas().style.cursor = '';
    }
  }, [interactionMode, styleReady]);

  // 3. Sync saved Geofences layer
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;
    const source = map.getSource(SOURCE_GEOFENCES) as GeoJSONSource | undefined;
    source?.setData(buildGeofencesFeatureCollection(geofences));
  }, [geofences, styleReady]);

  // 4. Sync saved Routes & Corridor Buffers
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;
    const corridorSrc = map.getSource(SOURCE_CORRIDORS) as GeoJSONSource | undefined;
    const routeSrc = map.getSource(SOURCE_ROUTES) as GeoJSONSource | undefined;
    corridorSrc?.setData(buildCorridorBufferFeatureCollection(routes));
    routeSrc?.setData(buildRoutesLineFeatureCollection(routes));
  }, [routes, styleReady]);

  // 5. Sync Draft Geofence Preview (updates dynamically when user moves radius slider!)
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;
    const draftSrc = map.getSource(SOURCE_DRAFT_GEOFENCE) as GeoJSONSource | undefined;
    if (!draftGeofence) {
      draftSrc?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const tempDto: GeofenceDto = {
      id: 'draft',
      name: 'Vista previa',
      type: draftGeofence.type,
      kind: draftGeofence.kind,
      geometry: draftGeofence.geometry,
      radiusMeters: draftGeofence.radiusMeters,
      color: draftGeofence.color,
      isActive: true,
      createdAt: '',
    };
    draftSrc?.setData(buildGeofencesFeatureCollection([tempDto]));
  }, [draftGeofence, styleReady]);

  // 6. Sync Draft Route Waypoints + HGV Preview Path + Corridor Buffer
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;

    const wpSrc = map.getSource(SOURCE_WAYPOINTS) as GeoJSONSource | undefined;
    const draftCorridorSrc = map.getSource(SOURCE_DRAFT_CORRIDOR) as
      | GeoJSONSource
      | undefined;
    const draftRouteSrc = map.getSource(SOURCE_DRAFT_ROUTE) as GeoJSONSource | undefined;

    if (!draftRoute) {
      wpSrc?.setData({ type: 'FeatureCollection', features: [] });
      draftCorridorSrc?.setData({ type: 'FeatureCollection', features: [] });
      draftRouteSrc?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    wpSrc?.setData(buildWaypointsFeatureCollection(draftRoute.waypoints));

    if (draftRoute.path && draftRoute.path.coordinates.length >= 2) {
      const previewRouteItem = [
        {
          id: 'draft-route',
          name: 'Vista previa',
          path: draftRoute.path,
          corridorMeters: draftRoute.corridorMeters,
        },
      ];
      draftCorridorSrc?.setData(buildCorridorBufferFeatureCollection(previewRouteItem));
      draftRouteSrc?.setData(buildRoutesLineFeatureCollection(previewRouteItem));
    } else {
      draftCorridorSrc?.setData({ type: 'FeatureCollection', features: [] });
      draftRouteSrc?.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [draftRoute, styleReady]);

  // 7. Fly/fit bounds when user clicks "Enfocar" on a route or geofence
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map || !focusBounds) return;
    map.fitBounds(focusBounds, { padding: 55, maxZoom: 15, duration: 750 });
  }, [focusBounds, styleReady]);

  // 7b. Sync Historical / Simulated Track Line & Points
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;

    const lineSrc = map.getSource(SOURCE_TRACK_LINE) as GeoJSONSource | undefined;
    const ptsSrc = map.getSource(SOURCE_TRACK_POINTS) as GeoJSONSource | undefined;

    if (trackPath && trackPath.coordinates.length >= 2) {
      lineSrc?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: trackPath,
            properties: {},
          },
        ],
      });
    } else {
      lineSrc?.setData({ type: 'FeatureCollection', features: [] });
    }

    ptsSrc?.setData({
      type: 'FeatureCollection',
      features: trackPoints.map((pt, idx) => ({
        type: 'Feature' as const,
        geometry: pt.location,
        properties: {
          idx,
          insideCorridor: pt.insideCorridor !== false,
          speedKmh: pt.speedKmh ?? 0,
        },
      })),
    });
  }, [trackPath, trackPoints, styleReady]);

  // 8. Fly to specific unit center when selected from live fleet panel
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map || !focusCenter) return;
    map.flyTo({ center: focusCenter, zoom: 13.6, duration: 650 });
  }, [focusCenter, styleReady]);

  // 9. Render Live Fleet Markers with Accessible Icon + EconomicNumber + Popup
  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;

    for (const m of markersRef.current) {
      m.remove();
    }
    markersRef.current = [];

    for (const unit of liveUnits) {
      if (!unit.location?.coordinates || unit.location.coordinates.length < 2) continue;

      const meta = getLiveStatusMeta(unit.liveStatus);
      const isSelected = unit.unitId === selectedUnitId;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `fleet-map-marker ${isSelected ? 'fleet-map-marker--selected' : ''}`;
      el.style.borderColor = meta.markerColor;
      el.style.backgroundColor = isSelected ? meta.markerColor : '#ffffff';
      el.style.color = isSelected ? '#ffffff' : '#1f2937';
      el.title = `${unit.economicNumber} · ${meta.fullLabel}`;

      const dotSpan = document.createElement('span');
      dotSpan.className = `fleet-marker-dot ${
        meta.dotShape === 'square'
          ? 'fleet-marker-dot--square'
          : meta.dotShape === 'ring'
            ? 'fleet-marker-dot--ring'
            : ''
      }`;
      dotSpan.style.color = isSelected ? '#ffffff' : meta.markerColor;
      const textSpan = document.createElement('strong');
      textSpan.textContent = unit.economicNumber;
      el.append(dotSpan, textSpan);

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        callbacksRef.current.onSelectUnit?.(unit.unitId);
      });

      const popupContent = document.createElement('div');
      popupContent.className = 'fleet-popup';

      const titleEl = document.createElement('strong');
      titleEl.textContent = `Unidad ${unit.economicNumber} · ${meta.shortLabel}`;
      popupContent.appendChild(titleEl);

      const metaEl = document.createElement('div');
      metaEl.textContent = `${unit.operatorName ?? 'Sin operador'} · ${
        unit.speedKmh !== undefined ? `${Math.round(unit.speedKmh)} km/h` : '0 km/h'
      } · ${formatRelativeTime(unit.capturedAt)}`;
      popupContent.appendChild(metaEl);

      if (unit.routeName) {
        const routeEl = document.createElement('div');
        routeEl.className = 'fleet-popup__route';
        routeEl.textContent = unit.routeName;
        popupContent.appendChild(routeEl);
      }

      const popup = new Popup({ offset: 18, closeButton: false }).setDOMContent(popupContent);

      const marker = new Marker({ element: el, anchor: 'center' })
        .setLngLat(unit.location.coordinates)
        .setPopup(popup)
        .addTo(map);

      if (isSelected) {
        marker.togglePopup();
      }

      markersRef.current.push(marker);
    }

    return () => {
      for (const m of markersRef.current) {
        m.remove();
      }
      markersRef.current = [];
    };
  }, [liveUnits, selectedUnitId, styleReady]);

  const handleRecenterNuevoLaredo = () => {
    mapRef.current?.flyTo({ center: NUEVO_LAREDO_CENTER, zoom: 11.4, duration: 650 });
  };

  return (
    <div className="axiz-map-card">
      <div className="axiz-map-topbar">
        <div className="axiz-map-topbar__left">
          <span className="map-engine-pill">Mapa Operativo</span>
          {interactionMode === 'draw-circle' && (
            <span className="map-mode-hint">
              Haz clic en el centro y arrastra para definir el radio de la zona
            </span>
          )}
          {interactionMode === 'draw-polygon' && (
            <span className="map-mode-hint">
              Haz clic en cada esquina y cierra en el punto inicial para completar la zona
            </span>
          )}
          {interactionMode === 'pick-waypoints' && (
            <span className="map-mode-hint">
              Haz clic en el mapa para marcar origen, paradas intermedias y destino
            </span>
          )}
        </div>

        <div className="axiz-map-topbar__right">
          <code className="map-coord-readout" title="Coordenadas del cursor">
            {cursorLngLat[1]}, {cursorLngLat[0]}
          </code>
          <button
            type="button"
            className="btn btn--sm btn--secondary"
            onClick={handleRecenterNuevoLaredo}
          >
            Centrar Nuevo Laredo
          </button>
        </div>
      </div>

      <div ref={containerRef} className="axiz-map-canvas" style={{ height }} />

      <div className="axiz-map-legend">
        <span>
          <i className="legend-swatch legend-swatch--corridor" /> Ruta autorizada
        </span>
        <span>
          <i className="legend-swatch legend-swatch--allowed" /> Zona permitida
        </span>
        <span>
          <i className="legend-swatch legend-swatch--restricted" /> Zona restringida
        </span>
        <span>
          <i className="legend-swatch legend-swatch--draft" /> Trazo en edición
        </span>
      </div>
    </div>
  );
}
