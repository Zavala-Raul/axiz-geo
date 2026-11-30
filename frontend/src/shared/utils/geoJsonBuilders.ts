import { bbox, buffer, centroid, circle, distance, length, lineString, point } from '@turf/turf';
import type { Feature, FeatureCollection, Geometry, LineString, Point, Polygon } from 'geojson';
import type {
  GeofenceDto,
  GeoJsonLineString,
  GeoJsonPoint,
  GeoJsonPolygon,
  RouteDto,
} from '../types/api';

export const OPENFREEMAP_LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * Converts a GeofenceDto (Circle or Polygon) into a GeoJSON Polygon feature for MapLibre fill/line layers.
 */
export function geofenceToPolygonFeature(geofence: GeofenceDto): Feature<Polygon> | null {
  const defaultColor = geofence.kind === 'Restricted' ? '#DC2626' : '#1B8A5A';
  const fillColor = geofence.color || defaultColor;

  if (geofence.type === 'Circle') {
    const geom = geofence.geometry as GeoJsonPoint;
    if (!geom?.coordinates || geom.coordinates.length < 2) return null;
    const radiusKm = Math.max(0.01, (geofence.radiusMeters ?? 250) / 1000);
    const poly = circle(geom.coordinates, radiusKm, { steps: 64, units: 'kilometers' });
    poly.properties = {
      id: geofence.id,
      name: geofence.name,
      kind: geofence.kind,
      type: geofence.type,
      color: fillColor,
      isActive: geofence.isActive,
    };
    return poly;
  }

  const polyGeom = geofence.geometry as GeoJsonPolygon;
  if (!polyGeom?.coordinates || polyGeom.coordinates.length === 0) return null;
  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: polyGeom.coordinates,
    },
    properties: {
      id: geofence.id,
      name: geofence.name,
      kind: geofence.kind,
      type: geofence.type,
      color: fillColor,
      isActive: geofence.isActive,
    },
  };
}

export function buildGeofencesFeatureCollection(
  geofences: GeofenceDto[],
): FeatureCollection<Polygon> {
  const features: Feature<Polygon>[] = [];
  for (const g of geofences) {
    const f = geofenceToPolygonFeature(g);
    if (f) features.push(f);
  }
  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Builds the metric corridor buffer polygon around a route LineString using @turf/turf.
 */
export function buildCorridorBufferFeatureCollection(
  routes: Pick<RouteDto, 'id' | 'name' | 'path' | 'corridorMeters'>[],
): FeatureCollection<Polygon> {
  const features: Feature<Polygon>[] = [];

  for (const r of routes) {
    if (!r.path?.coordinates || r.path.coordinates.length < 2) continue;
    try {
      const line = lineString(r.path.coordinates);
      const buffered = buffer(line, Math.max(0.025, r.corridorMeters / 1000), {
        units: 'kilometers',
        steps: 32,
      });
      if (buffered && buffered.geometry.type === 'Polygon') {
        features.push({
          type: 'Feature',
          geometry: buffered.geometry,
          properties: {
            id: r.id,
            name: r.name,
            corridorMeters: r.corridorMeters,
          },
        });
      }
    } catch {
      // Ignore degenerate line geometry
    }
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

export function buildRoutesLineFeatureCollection(
  routes: Pick<RouteDto, 'id' | 'name' | 'path' | 'corridorMeters'>[],
): FeatureCollection<LineString> {
  return {
    type: 'FeatureCollection',
    features: routes
      .filter((r) => r.path?.coordinates && r.path.coordinates.length >= 2)
      .map((r) => ({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: r.path.coordinates,
        },
        properties: {
          id: r.id,
          name: r.name,
          corridorMeters: r.corridorMeters,
        },
      })),
  };
}

export function buildWaypointsFeatureCollection(waypoints: GeoJsonPoint[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: waypoints.map((wp, idx) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: wp.coordinates,
      },
      properties: {
        index: idx + 1,
        role:
          idx === 0
            ? 'Origen'
            : idx === waypoints.length - 1 && waypoints.length > 1
              ? 'Destino'
              : `P${idx + 1}`,
      },
    })),
  };
}

/**
 * Extracts exact center [lng, lat] and radius in meters from a Terra Draw circle polygon feature.
 */
export function extractCircleFromPolygon(coords: number[][][]): {
  center: GeoJsonPoint;
  radiusMeters: number;
} {
  const polyFeature: Feature<Polygon> = {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: coords },
    properties: {},
  };
  const centerFeature = centroid(polyFeature);
  const centerCoords: [number, number] = [
    Number(centerFeature.geometry.coordinates[0].toFixed(6)),
    Number(centerFeature.geometry.coordinates[1].toFixed(6)),
  ];
  const firstVertex = coords[0]?.[0] ?? centerCoords;
  const distMeters = distance(point(centerCoords), point([firstVertex[0], firstVertex[1]]), {
    units: 'meters',
  });
  return {
    center: { type: 'Point', coordinates: centerCoords },
    radiusMeters: Math.min(20000, Math.max(25, Math.round(distMeters))),
  };
}

/**
 * Ensures a polygon ring is closed and rounds coordinates to 6 decimals in [lng, lat] order.
 */
export function normalizeGeoJsonPolygon(coords: number[][][]): GeoJsonPolygon {
  const ring = (coords[0] ?? []).map(
    (c) => [Number(c[0].toFixed(6)), Number(c[1].toFixed(6))] as [number, number],
  );
  if (ring.length >= 3) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }
  }
  return {
    type: 'Polygon',
    coordinates: [ring],
  };
}

/**
 * Computes [minLng, minLat, maxLng, maxLat] bounding box for flying MapLibre to a geometry.
 */
export function computeGeometryBounds(
  geom: Geometry | Feature | FeatureCollection,
): [[number, number], [number, number]] | null {
  try {
    const [minLng, minLat, maxLng, maxLat] = bbox(geom);
    if (
      !Number.isFinite(minLng) ||
      !Number.isFinite(minLat) ||
      !Number.isFinite(maxLng) ||
      !Number.isFinite(maxLat)
    ) {
      return null;
    }
    return [
      [minLng, minLat],
      [maxLng, maxLat],
    ];
  } catch {
    return null;
  }
}

/**
 * Computes approximate length in meters of a GeoJsonLineString using @turf/turf.
 */
export function computeLineDistanceMeters(line: GeoJsonLineString): number {
  if (!line.coordinates || line.coordinates.length < 2) return 0;
  return Math.round(length(lineString(line.coordinates), { units: 'kilometers' }) * 1000);
}
