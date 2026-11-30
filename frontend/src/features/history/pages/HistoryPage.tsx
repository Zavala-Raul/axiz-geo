import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../../../shared/api/httpClient';
import { IconAlertCircle, IconClock } from '../../../shared/components/Icons';
import { AxizMap } from '../../../shared/components/map/AxizMap';
import { formatMatamorosDateTime, toUtcIsoString } from '../../../shared/utils/date';
import { computeGeometryBounds } from '../../../shared/utils/geoJsonBuilders';
import { useUnitsQuery } from '../../catalogs/hooks/useCatalogs';
import { useTrackCorridorsQuery, useUnitTrackQuery } from '../hooks/useHistory';

type HoursPreset = 1 | 6 | 12 | 24;

const PRESET_OPTIONS: { hours: HoursPreset; label: string }[] = [
  { hours: 1, label: 'Última 1 h' },
  { hours: 6, label: 'Últimas 6 h' },
  { hours: 12, label: 'Últimas 12 h' },
  { hours: 24, label: 'Últimas 24 h' },
];

function getEventBadgeMeta(type: string): { dotClass: string; label: string; className: string } {
  switch (type) {
    case 'TripStarted':
      return { dotClass: 'status-dot', label: 'Inicio de Viaje', className: 'status-badge--navy' };
    case 'TripFinished':
      return { dotClass: 'status-dot', label: 'Fin de Viaje', className: 'status-badge--success' };
    case 'Alert':
      return {
        dotClass: 'status-dot status-dot--square',
        label: 'Alerta Registrada',
        className: 'status-badge--danger',
      };
    case 'Stop':
      return {
        dotClass: 'status-dot status-dot--ring',
        label: 'Parada Prolongada',
        className: 'status-badge--warning',
      };
    default:
      return { dotClass: 'status-dot', label: type, className: 'status-badge--neutral' };
  }
}

export function HistoryPage() {
  const unitsQuery = useUnitsQuery({ includeInactive: true, page: 1, pageSize: 50 });
  const units = useMemo(() => unitsQuery.data?.items ?? [], [unitsQuery.data?.items]);

  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [hoursWindow, setHoursWindow] = useState<HoursPreset>(12);
  const [anchorMs, setAnchorMs] = useState<number>(() => Date.now());
  const [focusCenter, setFocusCenter] = useState<[number, number] | null>(null);

  useEffect(() => {
    if (!selectedUnitId && units.length > 0) {
      setSelectedUnitId(units[0].id);
    }
  }, [selectedUnitId, units]);

  const { fromIso, toIso } = useMemo(() => {
    return {
      fromIso: toUtcIsoString(anchorMs - hoursWindow * 3600 * 1000),
      toIso: toUtcIsoString(anchorMs),
    };
  }, [anchorMs, hoursWindow]);

  const trackQuery = useUnitTrackQuery(selectedUnitId || null, fromIso, toIso);
  const track = trackQuery.data;

  const routeIds = useMemo(() => (track?.trips ?? []).map((t) => t.routeId), [track?.trips]);
  const corridorRoutes = useTrackCorridorsQuery(routeIds);

  const mapBounds = useMemo(() => {
    if (track?.path && track.path.coordinates.length >= 2) {
      return computeGeometryBounds(track.path);
    }
    if (corridorRoutes[0]?.path) {
      return computeGeometryBounds(corridorRoutes[0].path);
    }
    return null;
  }, [track?.path, corridorRoutes]);

  const points = track?.points ?? [];
  const insideCount = points.filter((p) => p.insideCorridor !== false).length;
  const deviatedCount = points.filter((p) => p.insideCorridor === false).length;
  const maxSpeed = points.reduce((acc, p) => Math.max(acc, Math.round(p.speedKmh ?? 0)), 0);

  return (
    <div className="catalog-page">
      <header className="section-header-card">
        <div className="section-header-card__top">
          <div>
            <div className="status-badge status-badge--navy">
              <IconClock size={14} />
              <span>Consulta de Recorridos</span>
            </div>
            <h1 className="section-title">Historial de Rutas</h1>
            <p className="section-subtitle">
              Revisa el trayecto realizado por cada unidad, velocidades registradas e incidencias
              del periodo.
            </p>
          </div>

          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setAnchorMs(Date.now())}
          >
            Actualizar
          </button>
        </div>

        <div className="toolbar-row">
          <div className="history-unit-selector">
            <label htmlFor="history-unit-select">Unidad:</label>
            <select
              id="history-unit-select"
              value={selectedUnitId}
              onChange={(e) => {
                setSelectedUnitId(e.target.value);
                setFocusCenter(null);
              }}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.economicNumber} — {u.brand} {u.model} ({u.plates})
                </option>
              ))}
            </select>
          </div>

          <div className="alerts-tab-group" role="group" aria-label="Rango de horas">
            {PRESET_OPTIONS.map((opt) => (
              <button
                key={opt.hours}
                type="button"
                className={`filter-pill ${hoursWindow === opt.hours ? 'filter-pill--active' : ''}`}
                onClick={() => {
                  setHoursWindow(opt.hours);
                  setAnchorMs(Date.now());
                  setFocusCenter(null);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* KPIs del periodo */}
      <section className="kpi-strip">
        <div className="kpi-card">
          <span className="kpi-card__label">Registros GPS</span>
          <strong className="kpi-card__value">{points.length}</strong>
        </div>
        <div className="kpi-card kpi-card--ok">
          <span className="kpi-card__label">En Ruta</span>
          <strong className="kpi-card__value">{insideCount}</strong>
        </div>
        <div className="kpi-card kpi-card--danger">
          <span className="kpi-card__label">Fuera de Ruta</span>
          <strong className="kpi-card__value">{deviatedCount}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Velocidad Máxima</span>
          <strong className="kpi-card__value">{maxSpeed} km/h</strong>
        </div>
        <div className="kpi-card kpi-card--warning">
          <span className="kpi-card__label">Eventos</span>
          <strong className="kpi-card__value">{track?.events.length ?? 0}</strong>
        </div>
      </section>

      {trackQuery.isError && (
        <div className="alert-banner alert-banner--error" role="alert">
          <IconAlertCircle size={18} />
          <div>
            {trackQuery.error instanceof ApiError
              ? trackQuery.error.message
              : 'Error al consultar el historial de recorrido de la unidad.'}
          </div>
        </div>
      )}

      <div className="history-workspace-split">
        <div className="geo-main-column">
          <AxizMap
            routes={corridorRoutes}
            trackPath={track?.path ?? null}
            trackPoints={points}
            focusBounds={mapBounds}
            focusCenter={focusCenter}
            height="450px"
          />

          <div className="table-card">
            <div className="geo-table-header">
              <h3>Registros del Recorrido ({points.length})</h3>
              <span className="geo-table-hint">
                Periodo: {formatMatamorosDateTime(fromIso)} → {formatMatamorosDateTime(toIso)}
              </span>
            </div>

            {points.length === 0 ? (
              <div className="empty-state">
                No existen posiciones registradas para esta unidad en las últimas {hoursWindow} h.
              </div>
            ) : (
              <div className="table-responsive" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                <table className="axiz-table">
                  <thead>
                    <tr>
                      <th>Fecha y Hora</th>
                      <th>Ubicación</th>
                      <th>Velocidad</th>
                      <th>Precisión</th>
                      <th>Estado en Ruta</th>
                      <th className="text-right">Mapa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...points].reverse().map((pt, index) => (
                      <tr key={`${pt.capturedAt}-${index}`}>
                        <td>{formatMatamorosDateTime(pt.capturedAt)}</td>
                        <td>
                          <code>
                            {pt.location.coordinates[1]}, {pt.location.coordinates[0]}
                          </code>
                        </td>
                        <td>{Math.round(pt.speedKmh ?? 0)} km/h</td>
                        <td>±{pt.accuracyMeters} m</td>
                        <td>
                          {pt.insideCorridor === false ? (
                            <span className="status-badge status-badge--danger">
                              <span className="status-dot status-dot--square" aria-hidden="true" />
                              <span>Fuera de ruta</span>
                            </span>
                          ) : (
                            <span className="status-badge status-badge--success">
                              <span className="status-dot" aria-hidden="true" />
                              <span>En ruta</span>
                            </span>
                          )}
                        </td>
                        <td className="table-actions">
                          <button
                            type="button"
                            className="btn btn--sm btn--secondary"
                            onClick={() =>
                              setFocusCenter([
                                pt.location.coordinates[0],
                                pt.location.coordinates[1],
                              ])
                            }
                          >
                            Ver
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* COLUMNA DERECHA: LÍNEA DE TIEMPO DE EVENTOS */}
        <aside className="geo-side-panel">
          <div>
            <h2 className="geo-panel-title">Línea de Tiempo de Eventos</h2>
            <p className="geo-panel-subtitle">
              Inicios, cierres, paradas prolongadas y alertas disparadas en el rango consultado.
            </p>
          </div>

          {(track?.events.length ?? 0) === 0 ? (
            <div className="empty-state">Sin eventos registrados en este rango horario.</div>
          ) : (
            <div className="timeline-list">
              {track?.events.map((ev, idx) => {
                const badge = getEventBadgeMeta(ev.type);
                return (
                  <div key={`${ev.at}-${idx}`} className="timeline-item">
                    <div className="timeline-item__top">
                      <span className={`status-badge ${badge.className}`}>
                        <span className={badge.dotClass} aria-hidden="true" />
                        <span>{badge.label}</span>
                      </span>
                      <span className="timeline-item__time">{formatMatamorosDateTime(ev.at)}</span>
                    </div>
                    <p className="timeline-item__desc">{ev.description}</p>
                    {ev.location?.coordinates && (
                      <button
                        type="button"
                        className="btn btn--sm btn--secondary"
                        onClick={() =>
                          setFocusCenter([
                            ev.location!.coordinates[0],
                            ev.location!.coordinates[1],
                          ])
                        }
                      >
                        Enfocar punto
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
