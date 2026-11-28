import { useMemo, useState, type FormEvent } from 'react';
import { ApiError } from '../../../shared/api/httpClient';
import {
  AxizMap,
  type DraftGeofencePreview,
  type DraftRoutePreview,
  type MapInteractionMode,
} from '../../../shared/components/map/AxizMap';
import type {
  GeofenceDto,
  GeofenceKind,
  GeofenceType,
  GeoJsonLineString,
  GeoJsonPoint,
  GeoJsonPolygon,
  RouteDto,
} from '../../../shared/types/api';
import { NUEVO_LAREDO_CENTER } from '../../../shared/utils/date';
import {
  computeGeometryBounds,
  geofenceToPolygonFeature,
} from '../../../shared/utils/geoJsonBuilders';
import {
  OPERATIONAL_LIMITS,
  validateCorridorMeters,
  validateEntityName,
  validateGeofenceRadiusMeters,
} from '../../../shared/utils/validators';
import { useAuth } from '../../auth/hooks/useAuth';
import { useUnitsQuery } from '../../catalogs/hooks/useCatalogs';
import { useMyTripsQuery, useTripDetailQuery } from '../../trips/hooks/useTrips';
import {
  useCreateGeofenceMutation,
  useCreateRouteMutation,
  useDeactivateGeofenceMutation,
  useDeactivateRouteMutation,
  useGeofencesQuery,
  usePreviewRouteMutation,
  useRoutesListQuery,
} from '../hooks/useGeofencesAndRoutes';

type EditorTab = 'geofences' | 'routes';

export function GeofencesAndRoutesPage() {
  const { user, hasRole } = useAuth();
  const isOperator = user?.role === 'Operator';
  const canManageGeo = hasRole(['Admin', 'Monitor']);

  // ==================== OPERATOR READ-ONLY ROUTE VIEW ====================
  const myTripsQuery = useMyTripsQuery(user?.operatorId ?? null, isOperator);
  const firstAssignedTripId = myTripsQuery.data?.[0]?.id ?? null;
  const assignedTripDetailQuery = useTripDetailQuery(isOperator ? firstAssignedTripId : null);

  // ==================== ADMIN / MONITOR QUERIES ====================
  const [activeTab, setActiveTab] = useState<EditorTab>('geofences');
  const [interactionMode, setInteractionMode] = useState<MapInteractionMode>('view');
  const [focusBounds, setFocusBounds] = useState<[[number, number], [number, number]] | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Geofence form state
  const [geoName, setGeoName] = useState<string>('');
  const [geoType, setGeoType] = useState<GeofenceType>('Circle');
  const [geoKind, setGeoKind] = useState<GeofenceKind>('Allowed');
  const [geoRadiusMeters, setGeoRadiusMeters] = useState<number>(350);
  const [drawnCircleCenter, setDrawnCircleCenter] = useState<GeoJsonPoint | null>(null);
  const [drawnPolygon, setDrawnPolygon] = useState<GeoJsonPolygon | null>(null);

  // Route / Corridor form state
  const [routeName, setRouteName] = useState<string>('');
  const [corridorMeters, setCorridorMeters] = useState<number>(150);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [waypoints, setWaypoints] = useState<GeoJsonPoint[]>([]);
  const [previewPath, setPreviewPath] = useState<GeoJsonLineString | null>(null);
  const [previewMetrics, setPreviewMetrics] = useState<{
    distanceMeters: number;
    durationSeconds: number;
  } | null>(null);

  const geofencesQuery = useGeofencesQuery({ includeInactive: false }, canManageGeo);
  const routesQuery = useRoutesListQuery(false, canManageGeo);
  const unitsQuery = useUnitsQuery({ page: 1, pageSize: 50 }, canManageGeo && activeTab === 'routes');

  const createGeofenceMutation = useCreateGeofenceMutation();
  const deactivateGeofenceMutation = useDeactivateGeofenceMutation();
  const previewRouteMutation = usePreviewRouteMutation();
  const createRouteMutation = useCreateRouteMutation();
  const deactivateRouteMutation = useDeactivateRouteMutation();

  const draftGeofence = useMemo<DraftGeofencePreview | null>(() => {
    if (activeTab !== 'geofences') return null;
    const color = geoKind === 'Restricted' ? '#DC2626' : '#1B8A5A';
    if (geoType === 'Circle' && drawnCircleCenter) {
      return {
        type: 'Circle',
        kind: geoKind,
        geometry: drawnCircleCenter,
        radiusMeters: geoRadiusMeters,
        color,
      };
    }
    if (geoType === 'Polygon' && drawnPolygon) {
      return {
        type: 'Polygon',
        kind: geoKind,
        geometry: drawnPolygon,
        color,
      };
    }
    return null;
  }, [activeTab, geoType, geoKind, geoRadiusMeters, drawnCircleCenter, drawnPolygon]);

  const draftRoute = useMemo<DraftRoutePreview | null>(() => {
    if (activeTab !== 'routes' || waypoints.length === 0) return null;
    return {
      waypoints,
      path: previewPath,
      corridorMeters,
    };
  }, [activeTab, waypoints, previewPath, corridorMeters]);

  if (isOperator) {
    const operatorRoute = assignedTripDetailQuery.data?.routeDetail;
    const operatorRoutes = operatorRoute ? [operatorRoute] : [];
    const operatorBounds = operatorRoute ? computeGeometryBounds(operatorRoute.path) : null;

    return (
      <div className="catalog-page">
        <header className="section-header-card">
          <div className="section-header-card__top">
            <div>
              <div className="status-badge status-badge--navy">
                <span aria-hidden="true">🗺️</span>
                <span>Consulta de Corredor Autorizado (Modo Operador)</span>
              </div>
              <h1 className="section-title">Mi Ruta Autorizada</h1>
              <p className="section-subtitle">
                Visualización vectorial en Nuevo Laredo del corredor asignado a tu viaje actual.
              </p>
            </div>
          </div>
        </header>

        {operatorRoute ? (
          <div className="route-summary-box">
            <h3>{operatorRoute.name}</h3>
            <div className="route-metrics-row">
              <span>
                📏 Distancia: <strong>{(operatorRoute.distanceMeters / 1000).toFixed(2)} km</strong>
              </span>
              <span>
                ⏱️ Duración est.:{' '}
                <strong>{Math.round(operatorRoute.durationSeconds / 60)} min</strong>
              </span>
              <span>
                🛡️ Margen autorizado: <strong>±{operatorRoute.corridorMeters} m</strong>
              </span>
            </div>
          </div>
        ) : (
          <div className="table-card">
            <div className="empty-state">
              {myTripsQuery.isLoading || assignedTripDetailQuery.isLoading
                ? 'Cargando corredor de tu viaje...'
                : 'No cuentas con un viaje activo o programado en este momento.'}
            </div>
          </div>
        )}

        <AxizMap routes={operatorRoutes} focusBounds={operatorBounds} height="480px" />
      </div>
    );
  }

  // ==================== HANDLERS FOR ADMIN / MONITOR ====================
  const resetGeofenceDraft = () => {
    setGeoName('');
    setDrawnCircleCenter(null);
    setDrawnPolygon(null);
    setInteractionMode('view');
  };

  const resetRouteDraft = () => {
    setRouteName('');
    setWaypoints([]);
    setPreviewPath(null);
    setPreviewMetrics(null);
    setInteractionMode('view');
  };

  const handleTabChange = (tab: EditorTab) => {
    setActiveTab(tab);
    setFeedback(null);
    if (tab === 'geofences') {
      setInteractionMode('view');
    } else {
      setInteractionMode('pick-waypoints');
    }
  };

  const handleStartDrawCircle = () => {
    setGeoType('Circle');
    setDrawnPolygon(null);
    setInteractionMode('draw-circle');
  };

  const handleStartDrawPolygon = () => {
    setGeoType('Polygon');
    setDrawnCircleCenter(null);
    setInteractionMode('draw-polygon');
  };

  const handleUseCenterPoint = () => {
    setGeoType('Circle');
    setDrawnPolygon(null);
    setDrawnCircleCenter({
      type: 'Point',
      coordinates: [NUEVO_LAREDO_CENTER[0], NUEVO_LAREDO_CENTER[1]],
    });
    setInteractionMode('view');
  };

  const handleSaveGeofence = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);

    if (!validateEntityName(geoName)) {
      setFeedback({
        kind: 'error',
        text: `El nombre de la geocerca debe tener al menos ${OPERATIONAL_LIMITS.MIN_NAME_LENGTH} caracteres.`,
      });
      return;
    }

    if (geoType === 'Circle') {
      if (!drawnCircleCenter) {
        setFeedback({
          kind: 'error',
          text: 'Traza primero un círculo en el mapa (o usa el botón de punto base).',
        });
        return;
      }
      if (!validateGeofenceRadiusMeters(geoRadiusMeters)) {
        setFeedback({
          kind: 'error',
          text: 'El radio debe estar entre 10 m y 20,000 m.',
        });
        return;
      }
    } else if (!drawnPolygon || (drawnPolygon.coordinates[0]?.length ?? 0) < 4) {
      setFeedback({
        kind: 'error',
        text: 'Dibuja un polígono cerrado de al menos 3 vértices sobre el mapa.',
      });
      return;
    }

    const color = geoKind === 'Restricted' ? '#DC2626' : '#1B8A5A';

    try {
      const created = await createGeofenceMutation.mutateAsync({
        name: geoName.trim(),
        type: geoType,
        kind: geoKind,
        geometry: geoType === 'Circle' ? (drawnCircleCenter as GeoJsonPoint) : (drawnPolygon as GeoJsonPolygon),
        radiusMeters: geoType === 'Circle' ? geoRadiusMeters : undefined,
        color,
        isActive: true,
      });
      setFeedback({
        kind: 'success',
        text: `Geocerca "${created.name}" guardada exitosamente.`,
      });
      resetGeofenceDraft();
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible guardar la geocerca.',
      });
    }
  };

  const handlePreviewHgvRoute = async () => {
    setFeedback(null);
    if (waypoints.length < 2) {
      setFeedback({
        kind: 'error',
        text: 'Marca al menos 2 puntos en el mapa (Origen y Destino) para calcular el corredor.',
      });
      return;
    }

    try {
      const preview = await previewRouteMutation.mutateAsync({
        waypoints,
        unitId: selectedUnitId || undefined,
      });
      setPreviewPath(preview.path);
      setPreviewMetrics({
        distanceMeters: preview.distanceMeters,
        durationSeconds: preview.durationSeconds,
      });
      const bounds = computeGeometryBounds(preview.path);
      if (bounds) setFocusBounds(bounds);
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'Error al calcular trazo HGV con el servicio de ruteo.',
      });
    }
  };

  const handleSaveRoute = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);

    if (!validateEntityName(routeName)) {
      setFeedback({
        kind: 'error',
        text: 'Ingresa un nombre descriptivo para el corredor autorizado.',
      });
      return;
    }
    if (!validateCorridorMeters(corridorMeters)) {
      setFeedback({
        kind: 'error',
        text: 'El margen del corredor debe estar entre 25 m y 2,000 m.',
      });
      return;
    }
    if (waypoints.length < 2 || !previewPath) {
      setFeedback({
        kind: 'error',
        text: 'Primero marca los waypoints y pulsa "Calcular Ruta HGV" para validar el trazo.',
      });
      return;
    }

    try {
      const created = await createRouteMutation.mutateAsync({
        name: routeName.trim(),
        waypoints,
        path: previewPath,
        corridorMeters,
        distanceMeters: previewMetrics?.distanceMeters,
        durationSeconds: previewMetrics?.durationSeconds,
        isActive: true,
      });
      setFeedback({
        kind: 'success',
        text: `Corredor "${created.name}" registrado con margen ±${created.corridorMeters} m.`,
      });
      resetRouteDraft();
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible registrar el corredor.',
      });
    }
  };

  const handleFocusGeofence = (g: GeofenceDto) => {
    const poly = geofenceToPolygonFeature(g);
    if (!poly) return;
    const b = computeGeometryBounds(poly);
    if (b) setFocusBounds(b);
  };

  const handleFocusRoute = (r: RouteDto) => {
    const b = computeGeometryBounds(r.path);
    if (b) setFocusBounds(b);
  };

  const handleDeactivateGeofence = async (g: GeofenceDto) => {
    if (!window.confirm(`¿Deseas dar de baja la geocerca "${g.name}"?`)) return;
    setFeedback(null);
    try {
      await deactivateGeofenceMutation.mutateAsync(g.id);
      setFeedback({ kind: 'success', text: `Geocerca "${g.name}" desactivada.` });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible desactivar la geocerca.',
      });
    }
  };

  const handleDeactivateRoute = async (r: RouteDto) => {
    if (!window.confirm(`¿Deseas dar de baja el corredor "${r.name}"?`)) return;
    setFeedback(null);
    try {
      await deactivateRouteMutation.mutateAsync(r.id);
      setFeedback({ kind: 'success', text: `Corredor "${r.name}" desactivado.` });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible desactivar el corredor.',
      });
    }
  };

  const activeGeofences = geofencesQuery.data ?? [];
  const activeRoutes = routesQuery.data?.items ?? [];

  return (
    <div className="geo-workspace-page">
      {feedback && (
        <div
          className={`alert-banner ${
            feedback.kind === 'error' ? 'alert-banner--error' : 'alert-banner--success'
          }`}
          role="status"
        >
          <span aria-hidden="true">{feedback.kind === 'error' ? '⚠️' : '✅'}</span>
          <div>{feedback.text}</div>
        </div>
      )}

      <div className="geo-workspace-split">
        {/* COLUMNA IZQUIERDA: FORMULARIO DE CONFIGURACIÓN ESPACIAL (Estilo U5/Proyecto/Frontend) */}
        <aside className="geo-side-panel">
          <div className="geo-tabs-bar" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'geofences'}
              className={`geo-tab-btn ${activeTab === 'geofences' ? 'geo-tab-btn--active' : ''}`}
              onClick={() => handleTabChange('geofences')}
            >
              🛡️ Geocercas ({activeGeofences.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'routes'}
              className={`geo-tab-btn ${activeTab === 'routes' ? 'geo-tab-btn--active' : ''}`}
              onClick={() => handleTabChange('routes')}
            >
              🛣️ Corredores ({activeRoutes.length})
            </button>
          </div>

          {activeTab === 'geofences' ? (
            <form onSubmit={handleSaveGeofence} className="geo-config-form" noValidate>
              <div>
                <h2 className="geo-panel-title">Configurar Geocerca</h2>
                <p className="geo-panel-subtitle">
                  Dibuja zonas seguras o de exclusión directamente con Terra Draw sobre Nuevo Laredo.
                </p>
              </div>

              <div className="draw-tools-box">
                <span className="detail-label">1. Herramienta de Dibujo en Mapa</span>
                <div className="draw-tools-row">
                  <button
                    type="button"
                    className={`btn btn--sm ${
                      interactionMode === 'draw-circle' ? 'btn--primary' : 'btn--secondary'
                    }`}
                    onClick={handleStartDrawCircle}
                  >
                    ⭕ Círculo
                  </button>
                  <button
                    type="button"
                    className={`btn btn--sm ${
                      interactionMode === 'draw-polygon' ? 'btn--primary' : 'btn--secondary'
                    }`}
                    onClick={handleStartDrawPolygon}
                  >
                    ⬠ Polígono
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={handleUseCenterPoint}
                    title="Colocar círculo inicial en el centro de Nuevo Laredo"
                  >
                    📍 Punto Base
                  </button>
                </div>

                {drawnCircleCenter && geoType === 'Circle' && (
                  <div className="geometry-ready-pill">
                    ✅ Centro capturado: <code>[{drawnCircleCenter.coordinates.join(', ')}]</code>
                  </div>
                )}
                {drawnPolygon && geoType === 'Polygon' && (
                  <div className="geometry-ready-pill">
                    ✅ Polígono cerrado ({(drawnPolygon.coordinates[0]?.length ?? 1) - 1} vértices)
                  </div>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="geo-name">Nombre de la Zona *</label>
                <input
                  id="geo-name"
                  type="text"
                  placeholder="Ej. Patio Maniobras Puente III"
                  value={geoName}
                  onChange={(e) => setGeoName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="geo-kind">Tipo de Regla Espacial *</label>
                <select
                  id="geo-kind"
                  value={geoKind}
                  onChange={(e) => setGeoKind(e.target.value as GeofenceKind)}
                >
                  <option value="Allowed">🟢 Zona Permitida / Segura (Allowed)</option>
                  <option value="Restricted">🚨 Zona de Exclusión / Prohibida (Restricted)</option>
                </select>
              </div>

              {geoType === 'Circle' && (
                <div className="form-field">
                  <label htmlFor="geo-radius">
                    Radio de Cobertura: <strong>{geoRadiusMeters} m</strong>
                  </label>
                  <input
                    id="geo-radius"
                    type="range"
                    min={50}
                    max={3000}
                    step={25}
                    value={geoRadiusMeters}
                    onChange={(e) => setGeoRadiusMeters(Number(e.target.value))}
                  />
                  <div className="range-helper-row">
                    <span>50 m (Patio)</span>
                    <span>3,000 m (Recinto)</span>
                  </div>
                </div>
              )}

              <div className="geo-form-actions">
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={createGeofenceMutation.isPending}
                >
                  <span aria-hidden="true">💾</span>
                  <span>
                    {createGeofenceMutation.isPending ? 'Guardando...' : 'Guardar Geocerca'}
                  </span>
                </button>
                <button type="button" className="btn btn--secondary" onClick={resetGeofenceDraft}>
                  Limpiar
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveRoute} className="geo-config-form" noValidate>
              <div>
                <h2 className="geo-panel-title">Configurar Corredor HGV</h2>
                <p className="geo-panel-subtitle">
                  Marca waypoints en el mapa y calcula el trazo para tractocamión (
                  <code>driving-hgv</code>).
                </p>
              </div>

              <div className="draw-tools-box">
                <span className="detail-label">
                  1. Waypoints Marcados ({waypoints.length})
                </span>
                <div className="draw-tools-row">
                  <button
                    type="button"
                    className={`btn btn--sm ${
                      interactionMode === 'pick-waypoints' ? 'btn--primary' : 'btn--secondary'
                    }`}
                    onClick={() => setInteractionMode('pick-waypoints')}
                  >
                    📍 Marcar en Mapa
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    disabled={waypoints.length === 0}
                    onClick={() => {
                      setWaypoints((prev) => prev.slice(0, -1));
                      setPreviewPath(null);
                      setPreviewMetrics(null);
                    }}
                  >
                    ↩ Deshacer
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={() => {
                      setWaypoints([
                        { type: 'Point', coordinates: [-99.5371, 27.5973] },
                        { type: 'Point', coordinates: [-99.548, 27.4755] },
                      ]);
                      setPreviewPath(null);
                      setPreviewMetrics(null);
                    }}
                    title="Cargar origen Puente III y destino Oradel de muestra"
                  >
                    ⚡ Demo HGV
                  </button>
                </div>

                <div className="form-field" style={{ marginTop: '0.5rem' }}>
                  <label htmlFor="route-unit-dim">Dimensiones de Unidad (opcional)</label>
                  <select
                    id="route-unit-dim"
                    value={selectedUnitId}
                    onChange={(e) => setSelectedUnitId(e.target.value)}
                  >
                    <option value="">Tractocamión estándar HGV</option>
                    {(unitsQuery.data?.items ?? []).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.economicNumber} ({u.heightMeters ?? 4.1}m · {u.weightTons ?? 36}t)
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  className="btn btn--secondary btn--full"
                  style={{ marginTop: '0.5rem' }}
                  disabled={waypoints.length < 2 || previewRouteMutation.isPending}
                  onClick={handlePreviewHgvRoute}
                >
                  <span aria-hidden="true">🧮</span>
                  <span>
                    {previewRouteMutation.isPending
                      ? 'Calculando trazo HGV...'
                      : '2. Calcular Ruta HGV (Preview)'}
                  </span>
                </button>

                {previewMetrics && (
                  <div className="geometry-ready-pill">
                    ✅ Trazo listo: {(previewMetrics.distanceMeters / 1000).toFixed(2)} km · ~
                    {Math.max(1, Math.round(previewMetrics.durationSeconds / 60))} min
                  </div>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="route-name">Nombre del Corredor *</label>
                <input
                  id="route-name"
                  type="text"
                  placeholder="Ej. Aduana Puente III → Patio Libramiento"
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="route-buffer">
                  Ancho de margen permitido (Buffer): <strong>±{corridorMeters} m</strong>
                </label>
                <input
                  id="route-buffer"
                  type="range"
                  min={25}
                  max={500}
                  step={25}
                  value={corridorMeters}
                  onChange={(e) => setCorridorMeters(Number(e.target.value))}
                />
                <div className="range-helper-row">
                  <span>25 m (Estricto)</span>
                  <span>500 m (Amplio)</span>
                </div>
              </div>

              <div className="geo-form-actions">
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={createRouteMutation.isPending || !previewPath}
                >
                  <span aria-hidden="true">💾</span>
                  <span>
                    {createRouteMutation.isPending ? 'Guardando...' : 'Guardar Corredor'}
                  </span>
                </button>
                <button type="button" className="btn btn--secondary" onClick={resetRouteDraft}>
                  Limpiar
                </button>
              </div>
            </form>
          )}
        </aside>

        {/* COLUMNA DERECHA: MAPA INTERACTIVO + TABLA DE REGISTROS */}
        <section className="geo-main-column">
          <AxizMap
            geofences={activeGeofences}
            routes={activeRoutes}
            draftGeofence={draftGeofence}
            draftRoute={draftRoute}
            interactionMode={interactionMode}
            focusBounds={focusBounds}
            height="430px"
            onCircleDrawn={(center, radiusMeters) => {
              setDrawnCircleCenter(center);
              setGeoRadiusMeters(Math.min(3000, Math.max(50, radiusMeters)));
              setInteractionMode('view');
            }}
            onPolygonDrawn={(polygon) => {
              setDrawnPolygon(polygon);
              setInteractionMode('view');
            }}
            onWaypointAdded={(pt) => {
              setWaypoints((prev) => [...prev, pt]);
              setPreviewPath(null);
              setPreviewMetrics(null);
            }}
          />

          <div className="table-card">
            <div className="geo-table-header">
              <h3>
                {activeTab === 'geofences'
                  ? 'Geocercas Activas en Nuevo Laredo'
                  : 'Corredores Autorizados de Carga Pesada'}
              </h3>
              <span className="geo-table-hint">
                Haz clic en <strong>Enfocar</strong> para centrar la geometría en el mapa
              </span>
            </div>

            {activeTab === 'geofences' ? (
              activeGeofences.length === 0 ? (
                <div className="empty-state">No hay geocercas activas registradas.</div>
              ) : (
                <div className="table-responsive">
                  <table className="axiz-table">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Geometría</th>
                        <th>Regla</th>
                        <th>Radio</th>
                        <th className="text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeGeofences.map((g) => (
                        <tr key={g.id}>
                          <td>
                            <strong>{g.name}</strong>
                          </td>
                          <td>{g.type === 'Circle' ? '⭕ Círculo' : '⬠ Polígono'}</td>
                          <td>
                            {g.kind === 'Restricted' ? (
                              <span className="status-badge status-badge--danger">
                                <span aria-hidden="true">🚨</span>
                                <span>Restringida</span>
                              </span>
                            ) : (
                              <span className="status-badge status-badge--success">
                                <span aria-hidden="true">🟢</span>
                                <span>Permitida</span>
                              </span>
                            )}
                          </td>
                          <td>{g.type === 'Circle' ? `${g.radiusMeters ?? 0} m` : 'Polígono'}</td>
                          <td className="table-actions">
                            <button
                              type="button"
                              className="btn btn--sm btn--secondary"
                              onClick={() => handleFocusGeofence(g)}
                            >
                              🎯 Enfocar
                            </button>
                            <button
                              type="button"
                              className="btn btn--sm btn--danger-outline"
                              onClick={() => handleDeactivateGeofence(g)}
                              disabled={deactivateGeofenceMutation.isPending}
                            >
                              🛑 Baja
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : activeRoutes.length === 0 ? (
              <div className="empty-state">No hay corredores autorizados registrados.</div>
            ) : (
              <div className="table-responsive">
                <table className="axiz-table">
                  <thead>
                    <tr>
                      <th>Corredor Autorizado</th>
                      <th>Distancia</th>
                      <th>Duración Est.</th>
                      <th>Margen (Buffer)</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRoutes.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.name}</strong>
                        </td>
                        <td>{(r.distanceMeters / 1000).toFixed(2)} km</td>
                        <td>{Math.max(1, Math.round(r.durationSeconds / 60))} min</td>
                        <td>
                          <span className="code-pill">±{r.corridorMeters} m</span>
                        </td>
                        <td className="table-actions">
                          <button
                            type="button"
                            className="btn btn--sm btn--secondary"
                            onClick={() => handleFocusRoute(r)}
                          >
                            🎯 Enfocar
                          </button>
                          <button
                            type="button"
                            className="btn btn--sm btn--danger-outline"
                            onClick={() => handleDeactivateRoute(r)}
                            disabled={deactivateRouteMutation.isPending}
                          >
                            🛑 Baja
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
