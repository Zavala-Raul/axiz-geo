import {
  along,
  bearing,
  destination,
  length,
  lineString,
  point,
  pointToLineDistance,
} from '@turf/turf';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../../../shared/api/httpClient';
import {
  IconAlertCircle,
  IconCheckCircle,
  IconSliders,
} from '../../../shared/components/Icons';
import { AxizMap } from '../../../shared/components/map/AxizMap';
import type {
  LiveUnitDto,
  PositionInput,
  TelemetryBatchResponse,
  TrackPointDto,
} from '../../../shared/types/api';
import { formatMatamorosDateTime, toUtcIsoString } from '../../../shared/utils/date';
import { computeGeometryBounds } from '../../../shared/utils/geoJsonBuilders';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  useMyTripsQuery,
  useStartTripMutation,
  useTripDetailQuery,
  useTripsQuery,
} from '../../trips/hooks/useTrips';
import { telemetryService } from '../services/telemetryService';

const OFFLINE_QUEUE_KEY = 'axiz_geo_sim_offline_queue_v1';

interface BatchAuditEntry {
  at: string;
  sentCount: number;
  scenarioLabel: string;
  response: TelemetryBatchResponse;
}

function readOfflineQueue(): PositionInput[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PositionInput[];
  } catch {
    return [];
  }
}

function saveOfflineQueue(queue: PositionInput[]): void {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
}

export function SimulatorPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isOperator = user?.role === 'Operator';

  // Fetch trips depending on role
  const adminTripsQuery = useTripsQuery({ page: 1, pageSize: 50 }, !isOperator);
  const myTripsQuery = useMyTripsQuery(user?.operatorId ?? null, isOperator);
  const startTripMutation = useStartTripMutation();

  const candidateTrips = useMemo(() => {
    const raw = isOperator ? (myTripsQuery.data ?? []) : (adminTripsQuery.data?.items ?? []);
    return raw.filter((t) => t.status === 'InProgress' || t.status === 'Scheduled');
  }, [isOperator, myTripsQuery.data, adminTripsQuery.data?.items]);

  const [selectedTripId, setSelectedTripId] = useState<string>('');
  useEffect(() => {
    if (!selectedTripId && candidateTrips.length > 0) {
      const inProgress = candidateTrips.find((t) => t.status === 'InProgress');
      setSelectedTripId((inProgress ?? candidateTrips[0]).id);
    }
  }, [selectedTripId, candidateTrips]);

  const tripDetailQuery = useTripDetailQuery(selectedTripId || null);
  const tripDetail = tripDetailQuery.data;

  // Progress along route (0.0 -> 1.0)
  const [routeProgress, setRouteProgress] = useState<number>(0.15);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [isAutoAdvancing, setIsAutoAdvancing] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<PositionInput[]>(() => readOfflineQueue());
  const [lastSentBatch, setLastSentBatch] = useState<PositionInput[] | null>(null);
  const [emittedPoints, setEmittedPoints] = useState<TrackPointDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<BatchAuditEntry[]>([]);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Reset local preview trail when switching trips
  useEffect(() => {
    setRouteProgress(0.12);
    setEmittedPoints([]);
    setIsAutoAdvancing(false);
  }, [selectedTripId]);

  const updateOfflineQueue = useCallback((next: PositionInput[]) => {
    setOfflineQueue(next);
    saveOfflineQueue(next);
  }, []);

  /**
   * Interpolates a coordinate along the route's LineString using @turf/turf,
   * optionally offsetting perpendicular in meters to simulate an off-corridor deviation.
   */
  const computePositionOnRoute = useCallback(
    (
      progressRatio: number,
      lateralOffsetMeters: number,
      speedKmh: number,
      capturedAtIso: string,
    ): { input: PositionInput; insideCorridor: boolean } | null => {
      if (!tripDetail || tripDetail.routeDetail.path.coordinates.length < 2) return null;

      const coords = tripDetail.routeDetail.path.coordinates;
      const line = lineString(coords);
      const totalKm = Math.max(0.1, length(line, { units: 'kilometers' }));
      const clampedRatio = Math.min(1, Math.max(0, progressRatio));
      const targetKm = totalKm * clampedRatio;

      const ptOnLine = along(line, targetKm, { units: 'kilometers' });
      const aheadPt = along(line, Math.min(totalKm, targetKm + 0.08), { units: 'kilometers' });
      const headingDeg =
        coords.length >= 2 ? (bearing(ptOnLine, aheadPt) + 360) % 360 : 180;

      let finalCoords: [number, number] = [
        Number(ptOnLine.geometry.coordinates[0].toFixed(6)),
        Number(ptOnLine.geometry.coordinates[1].toFixed(6)),
      ];

      if (Math.abs(lateralOffsetMeters) > 1) {
        const distKm = Math.abs(lateralOffsetMeters) / 1000;
        const candRight = destination(point(finalCoords), distKm, (headingDeg + 90) % 360, {
          units: 'kilometers',
        });
        const candLeft = destination(point(finalCoords), distKm, (headingDeg + 270) % 360, {
          units: 'kilometers',
        });
        const distRight = pointToLineDistance(candRight, line, { units: 'meters' });
        const distLeft = pointToLineDistance(candLeft, line, { units: 'meters' });
        const chosen = distRight >= distLeft ? candRight : candLeft;
        finalCoords = [
          Number(chosen.geometry.coordinates[0].toFixed(6)),
          Number(chosen.geometry.coordinates[1].toFixed(6)),
        ];
      }

      const actualDistToLineMeters = pointToLineDistance(point(finalCoords), line, {
        units: 'meters',
      });
      const insideCorridor = actualDistToLineMeters <= tripDetail.routeDetail.corridorMeters;

      return {
        insideCorridor,
        input: {
          id: crypto.randomUUID(),
          tripId: tripDetail.id,
          location: {
            type: 'Point',
            coordinates: finalCoords,
          },
          accuracyMeters: 9,
          speedKmh,
          heading: Math.round(headingDeg),
          capturedAt: capturedAtIso,
          source: 'Simulator',
        },
      };
    },
    [tripDetail],
  );

  const dispatchOrEnqueue = useCallback(
    async (
      generated: { input: PositionInput; insideCorridor: boolean }[],
      scenarioLabel: string,
    ) => {
      if (generated.length === 0) return;

      const newTrackPts: TrackPointDto[] = generated.map((g) => ({
        location: g.input.location,
        capturedAt: g.input.capturedAt,
        speedKmh: g.input.speedKmh,
        accuracyMeters: g.input.accuracyMeters,
        insideCorridor: g.insideCorridor,
      }));
      setEmittedPoints((prev) => [...prev, ...newTrackPts]);

      const rawInputs = generated.map((g) => g.input);

      if (isOfflineMode) {
        const nextQueue = [...offlineQueue, ...rawInputs];
        updateOfflineQueue(nextQueue);
        setFeedback({
          kind: 'success',
          text: `Sin cobertura: ${rawInputs.length} reporte(s) guardados localmente (${nextQueue.length} pendientes por enviar).`,
        });
        return;
      }

      setIsSending(true);
      setFeedback(null);
      try {
        const response = await telemetryService.sendBatch({ positions: rawInputs });
        setLastSentBatch(rawInputs);
        setAuditLogs((prev) => [
          {
            at: toUtcIsoString(),
            sentCount: rawInputs.length,
            scenarioLabel,
            response,
          },
          ...prev.slice(0, 9),
        ]);
        void queryClient.invalidateQueries({ queryKey: ['unit-track'] });
        void queryClient.invalidateQueries({ queryKey: ['trips'] });

        setFeedback({
          kind: response.alertsRaised > 0 ? 'error' : 'success',
          text:
            response.alertsRaised > 0
              ? `Reporte procesado: ${response.accepted} ubicaciones registradas y ${response.alertsRaised} alerta(s) generadas.`
              : `Reporte enviado (${scenarioLabel}): ${response.accepted} ubicaciones registradas.`,
        });
      } catch (err: unknown) {
        setFeedback({
          kind: 'error',
          text:
            err instanceof ApiError
              ? err.message
              : 'Error al enviar el reporte de ubicación al servidor.',
        });
      } finally {
        setIsSending(false);
      }
    },
    [isOfflineMode, offlineQueue, queryClient, updateOfflineQueue],
  );

  // Scenario 1: Normal step along corridor
  const handleNormalStep = useCallback(async () => {
    const nextProgress = routeProgress >= 0.96 ? 0.08 : Number((routeProgress + 0.09).toFixed(2));
    setRouteProgress(nextProgress);
    const built = computePositionOnRoute(nextProgress, 0, 72, toUtcIsoString());
    if (built) {
      await dispatchOrEnqueue([built], 'Avance en ruta');
    }
  }, [computePositionOnRoute, dispatchOrEnqueue, routeProgress]);

  // Auto-advance timer ref
  const normalStepRef = useRef(handleNormalStep);
  normalStepRef.current = handleNormalStep;

  useEffect(() => {
    if (!isAutoAdvancing || tripDetail?.status !== 'InProgress') return;
    const id = window.setInterval(() => {
      void normalStepRef.current();
    }, 3000);
    return () => window.clearInterval(id);
  }, [isAutoAdvancing, tripDetail?.status]);

  // Scenario 2: Deviation outside authorized corridor (2 consecutive frames to trigger DeviationRule!)
  const handleSimulateDeviation = async () => {
    if (!tripDetail) return;
    const p1 = Math.min(0.95, Number((routeProgress + 0.05).toFixed(2)));
    const p2 = Math.min(0.98, Number((routeProgress + 0.09).toFixed(2)));
    setRouteProgress(p2);

    const offsetMeters = tripDetail.routeDetail.corridorMeters + 350;
    const now = Date.now();
    const pos1 = computePositionOnRoute(p1, offsetMeters, 34, toUtcIsoString(now - 5000));
    const pos2 = computePositionOnRoute(p2, offsetMeters + 45, 28, toUtcIsoString(now));

    const batch = [pos1, pos2].filter(
      (x): x is { input: PositionInput; insideCorridor: boolean } => Boolean(x),
    );
    await dispatchOrEnqueue(batch, 'Desvío de ruta');
  };

  // Scenario 3: Reconnect and flush offline queue
  const handleFlushOfflineQueue = async () => {
    if (offlineQueue.length === 0) return;
    setIsSending(true);
    setFeedback(null);
    try {
      const toFlush = [...offlineQueue];
      const response = await telemetryService.sendBatch({ positions: toFlush });
      setLastSentBatch(toFlush);
      updateOfflineQueue([]);
      setIsOfflineMode(false);
      setAuditLogs((prev) => [
        {
          at: toUtcIsoString(),
          sentCount: toFlush.length,
          scenarioLabel: 'Sincronización de pendientes',
          response,
        },
        ...prev.slice(0, 9),
      ]);
      void queryClient.invalidateQueries({ queryKey: ['unit-track'] });
      void queryClient.invalidateQueries({ queryKey: ['trips'] });

      setFeedback({
        kind: 'success',
        text: `Conexión restablecida: se sincronizaron ${response.accepted} ubicaciones pendientes.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'No fue posible sincronizar las ubicaciones pendientes.',
      });
    } finally {
      setIsSending(false);
    }
  };

  // Bonus demo action: Re-send last batch with identical UUIDs to demonstrate idempotency
  const handleReplayLastBatchForIdempotency = async () => {
    if (!lastSentBatch || lastSentBatch.length === 0) return;
    setIsSending(true);
    setFeedback(null);
    try {
      const response = await telemetryService.sendBatch({ positions: lastSentBatch });
      setAuditLogs((prev) => [
        {
          at: toUtcIsoString(),
          sentCount: lastSentBatch.length,
          scenarioLabel: 'Reenvío de reporte previo',
          response,
        },
        ...prev.slice(0, 9),
      ]);
      setFeedback({
        kind: 'success',
        text: `Reporte reenviado: ${response.accepted} nuevos registros, ${response.duplicates} duplicados descartados automáticamente.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'Error al reenviar el reporte.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleStartSelectedTrip = async () => {
    if (!tripDetail) return;
    setFeedback(null);
    try {
      await startTripMutation.mutateAsync(tripDetail.id);
      await tripDetailQuery.refetch();
      setFeedback({
        kind: 'success',
        text: `Viaje de la unidad ${tripDetail.unit.economicNumber} iniciado.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible iniciar el viaje.',
      });
    }
  };

  const latestPoint = emittedPoints[emittedPoints.length - 1];
  const simulatedLiveUnits: LiveUnitDto[] =
    tripDetail && latestPoint
      ? [
          {
            unitId: tripDetail.unit.id,
            economicNumber: tripDetail.unit.economicNumber,
            operatorName: tripDetail.operator.fullName,
            tripId: tripDetail.id,
            routeName: tripDetail.route.name,
            liveStatus: latestPoint.insideCorridor === false ? 'Deviated' : 'OnRoute',
            location: latestPoint.location,
            speedKmh: latestPoint.speedKmh,
            capturedAt: latestPoint.capturedAt,
            openAlerts: latestPoint.insideCorridor === false ? 1 : 0,
          },
        ]
      : [];

  const routeBounds = tripDetail?.routeDetail.path
    ? computeGeometryBounds(tripDetail.routeDetail.path)
    : null;

  return (
    <div className="catalog-page">
      <header className="section-header-card">
        <div className="section-header-card__top">
          <div>
            <div className="status-badge status-badge--navy">
              <IconSliders size={14} />
              <span>Herramienta de Prueba</span>
            </div>
            <h1 className="section-title">Simulador de Ruta</h1>
            <p className="section-subtitle">
              Simula el avance de una unidad en viaje, desvíos fuera de la ruta autorizada y zonas
              sin cobertura.
            </p>
          </div>

          <div
            className={`status-badge ${
              isOfflineMode ? 'status-badge--warning' : 'status-badge--success'
            }`}
          >
            <span
              className={`status-dot ${isOfflineMode ? 'status-dot--ring' : ''}`}
              aria-hidden="true"
            />
            <span>
              {isOfflineMode
                ? `Sin cobertura (${offlineQueue.length} pendientes)`
                : 'Conexión activa'}
            </span>
          </div>
        </div>
      </header>

      {feedback && (
        <div
          className={`alert-banner ${
            feedback.kind === 'error' ? 'alert-banner--error' : 'alert-banner--success'
          }`}
          role="status"
        >
          {feedback.kind === 'error' ? (
            <IconAlertCircle size={18} />
          ) : (
            <IconCheckCircle size={18} />
          )}
          <div>{feedback.text}</div>
        </div>
      )}

      <div className="geo-workspace-split">
        {/* PANEL IZQUIERDO DE CONTROLES DEL SIMULADOR */}
        <aside className="geo-side-panel">
          <div className="form-field">
            <label htmlFor="sim-trip-select">1. Viaje a simular</label>
            <select
              id="sim-trip-select"
              value={selectedTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
            >
              {candidateTrips.length === 0 && (
                <option value="">Sin viajes activos o programados</option>
              )}
              {candidateTrips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.unit.economicNumber} ·{' '}
                  {t.status === 'InProgress' ? 'En curso' : 'Programado'} · {t.route.name}
                </option>
              ))}
            </select>
          </div>

          {tripDetail && tripDetail.status === 'Scheduled' && (
            <div className="draw-tools-box">
              <p style={{ margin: 0, fontSize: '0.82rem' }}>
                Este viaje está <strong>programado</strong>. Inícialo primero para poder enviar
                reportes de ubicación:
              </p>
              <button
                type="button"
                className="btn btn--primary btn--full"
                onClick={() => void handleStartSelectedTrip()}
                disabled={startTripMutation.isPending}
              >
                Iniciar Viaje Ahora
              </button>
            </div>
          )}

          {tripDetail && (
            <>
              <div className="form-field">
                <label htmlFor="sim-progress">
                  Avance en la ruta: <strong>{Math.round(routeProgress * 100)}%</strong> (margen ±
                  {tripDetail.routeDetail.corridorMeters} m)
                </label>
                <input
                  id="sim-progress"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={routeProgress}
                  onChange={(e) => setRouteProgress(Number(e.target.value))}
                />
              </div>

              <div className="sim-scenarios-box">
                <span className="detail-label">2. Movimiento de la unidad</span>

                <button
                  type="button"
                  className="btn btn--primary btn--full"
                  disabled={isSending || tripDetail.status !== 'InProgress'}
                  onClick={() => void handleNormalStep()}
                >
                  Avanzar en ruta
                </button>

                <button
                  type="button"
                  className={`btn btn--full ${
                    isAutoAdvancing ? 'btn--danger-outline' : 'btn--secondary'
                  }`}
                  disabled={tripDetail.status !== 'InProgress'}
                  onClick={() => setIsAutoAdvancing((v) => !v)}
                >
                  {isAutoAdvancing ? 'Detener avance automático' : 'Avance automático (cada 3 s)'}
                </button>

                <button
                  type="button"
                  className="btn btn--danger-outline btn--full"
                  disabled={isSending || tripDetail.status !== 'InProgress'}
                  onClick={() => void handleSimulateDeviation()}
                >
                  Simular desvío de ruta
                </button>
              </div>

              <div className="sim-scenarios-box">
                <span className="detail-label">3. Cobertura y sincronización</span>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={isOfflineMode}
                    onChange={(e) => setIsOfflineMode(e.target.checked)}
                  />
                  <span>Simular zona sin cobertura (guardar pendientes)</span>
                </label>

                <button
                  type="button"
                  className="btn btn--primary btn--full"
                  disabled={isSending || offlineQueue.length === 0}
                  onClick={() => void handleFlushOfflineQueue()}
                >
                  Reconectar y enviar pendientes ({offlineQueue.length})
                </button>

                <button
                  type="button"
                  className="btn btn--secondary btn--full"
                  disabled={isSending || !lastSentBatch}
                  onClick={() => void handleReplayLastBatchForIdempotency()}
                >
                  Reenviar último reporte
                </button>
              </div>
            </>
          )}
        </aside>

        {/* COLUMNA DERECHA: MAPA EN VIVO DEL SIMULADOR + LOG DE RESPUESTAS BATCH */}
        <section className="geo-main-column">
          <AxizMap
            routes={tripDetail ? [tripDetail.routeDetail] : []}
            liveUnits={simulatedLiveUnits}
            selectedUnitId={tripDetail?.unit.id ?? null}
            trackPath={
              emittedPoints.length >= 2
                ? {
                    type: 'LineString',
                    coordinates: emittedPoints.map((p) => p.location.coordinates),
                  }
                : null
            }
            trackPoints={emittedPoints}
            focusBounds={routeBounds}
            height="420px"
          />

          <div className="table-card">
            <div className="geo-table-header">
              <h3>Historial de Reportes Enviados</h3>
              <span className="geo-table-hint">
                Pendientes por sincronizar: <strong>{offlineQueue.length}</strong>
              </span>
            </div>

            {auditLogs.length === 0 ? (
              <div className="empty-state">
                Usa los controles a la izquierda para simular el movimiento de la unidad en la ruta.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="axiz-table">
                  <thead>
                    <tr>
                      <th>Hora de Envío</th>
                      <th>Acción</th>
                      <th>Enviados</th>
                      <th>Registrados</th>
                      <th>Duplicados</th>
                      <th>Alertas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log, i) => (
                      <tr key={`${log.at}-${i}`}>
                        <td>{formatMatamorosDateTime(log.at)}</td>
                        <td>
                          <strong>{log.scenarioLabel}</strong>
                        </td>
                        <td>{log.sentCount}</td>
                        <td>
                          <span className="status-badge status-badge--success">
                            <span className="status-dot" aria-hidden="true" />
                            <span>{log.response.accepted}</span>
                          </span>
                        </td>
                        <td>
                          <span className="status-badge status-badge--neutral">
                            {log.response.duplicates}
                          </span>
                        </td>
                        <td>
                          {log.response.alertsRaised > 0 ? (
                            <span className="status-badge status-badge--danger">
                              <span className="status-dot status-dot--square" aria-hidden="true" />
                              <span>{log.response.alertsRaised} alerta(s)</span>
                            </span>
                          ) : (
                            <span className="status-badge status-badge--sand">0</span>
                          )}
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
