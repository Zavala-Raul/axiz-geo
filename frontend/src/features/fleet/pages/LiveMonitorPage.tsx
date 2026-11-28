import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../../../shared/api/httpClient';
import { AxizMap } from '../../../shared/components/map/AxizMap';
import type { AlertDto, LiveStatus, LiveUnitDto } from '../../../shared/types/api';
import { formatMatamorosDateTime, formatRelativeTime } from '../../../shared/utils/date';
import {
  AlertResolutionModal,
  type ResolutionActionKind,
} from '../../alerts/components/AlertResolutionModal';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  useGeofencesQuery,
  useRoutesListQuery,
} from '../../geofences/hooks/useGeofencesAndRoutes';
import {
  AlertSeverityBadge,
  AlertStatusBadge,
  AlertTypeLabel,
  LiveStatusBadge,
} from '../components/LiveStatusBadge';
import { useFleetRealtime } from '../hooks/useFleetRealtime';
import { alertsService } from '../services/fleetAndAlertsService';
import { useLiveFleetStore, type RealtimeChannelStatus } from '../store/useLiveFleetStore';

type AlertTrayTab = 'open' | 'closed';

function getChannelPillMeta(status: RealtimeChannelStatus): {
  icon: string;
  label: string;
  className: string;
} {
  switch (status) {
    case 'signalr-live':
      return {
        icon: '⚡',
        label: 'SignalR WebSocket Activo (/hubs/fleet)',
        className: 'status-badge--success',
      };
    case 'mock-polling':
      return {
        icon: '🧪',
        label: 'Actualización Automática Mock (cada 10 s)',
        className: 'status-badge--navy',
      };
    case 'polling-fallback':
      return {
        icon: '🔄',
        label: 'Respaldo Polling Activo (cada 10 s)',
        className: 'status-badge--warning',
      };
    case 'connecting':
      return {
        icon: '⏳',
        label: 'Conectando canal tiempo real...',
        className: 'status-badge--sand',
      };
  }
}

export function LiveMonitorPage() {
  const { user } = useAuth();
  const { isInitialLoading, syncError, refreshNow } = useFleetRealtime();

  const liveUnits = useLiveFleetStore((s) => s.liveUnits);
  const summary = useLiveFleetStore((s) => s.summary);
  const openAlerts = useLiveFleetStore((s) => s.openAlerts);
  const closedAlerts = useLiveFleetStore((s) => s.closedAlerts);
  const selectedUnitId = useLiveFleetStore((s) => s.selectedUnitId);
  const channelStatus = useLiveFleetStore((s) => s.channelStatus);
  const toastAlert = useLiveFleetStore((s) => s.toastAlert);
  const selectUnit = useLiveFleetStore((s) => s.selectUnit);
  const handleAlertUpdated = useLiveFleetStore((s) => s.handleAlertUpdated);
  const clearToastAlert = useLiveFleetStore((s) => s.clearToastAlert);

  // Load corridors & geofences so monitorists see units relative to authorized corridors
  const geofencesQuery = useGeofencesQuery({ includeInactive: false });
  const routesQuery = useRoutesListQuery(false);

  const [unitSearch, setUnitSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<LiveStatus | 'ALL'>('ALL');
  const [alertTab, setAlertTab] = useState<AlertTrayTab>('open');
  const [focusCenter, setFocusCenter] = useState<[number, number] | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Alert workflow state
  const [modalTarget, setModalTarget] = useState<{
    alert: AlertDto;
    action: ResolutionActionKind;
  } | null>(null);
  const [isMutatingAlert, setIsMutatingAlert] = useState<boolean>(false);
  const [alertModalError, setAlertModalError] = useState<string | null>(null);
  const [bannerFeedback, setBannerFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  // Refresh "hace X s" relative counters smoothly every 5 seconds
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  const filteredUnits = useMemo(() => {
    const term = unitSearch.trim().toLowerCase();
    return liveUnits.filter((u) => {
      if (statusFilter !== 'ALL' && u.liveStatus !== statusFilter) return false;
      if (!term) return true;
      return (
        u.economicNumber.toLowerCase().includes(term) ||
        (u.operatorName?.toLowerCase().includes(term) ?? false) ||
        (u.routeName?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [liveUnits, unitSearch, statusFilter]);

  const handleSelectUnitCard = (unit: LiveUnitDto) => {
    selectUnit(unit.unitId);
    if (unit.location?.coordinates) {
      setFocusCenter([unit.location.coordinates[0], unit.location.coordinates[1]]);
    }
  };

  const handleReviewAlert = async (alert: AlertDto) => {
    setBannerFeedback(null);
    setIsMutatingAlert(true);
    try {
      const updated = await alertsService.review(alert.id, user?.fullName);
      handleAlertUpdated(updated);
      setBannerFeedback({
        kind: 'success',
        text: `Alerta de la unidad ${alert.unit.economicNumber} marcada En Revisión (InReview).`,
      });
    } catch (err: unknown) {
      setBannerFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible actualizar la alerta.',
      });
    } finally {
      setIsMutatingAlert(false);
    }
  };

  const handleConfirmResolution = async (resolution: string) => {
    if (!modalTarget) return;
    setAlertModalError(null);
    setIsMutatingAlert(true);

    try {
      const updated =
        modalTarget.action === 'dismiss'
          ? await alertsService.dismiss(modalTarget.alert.id, resolution, user?.fullName)
          : await alertsService.resolve(modalTarget.alert.id, resolution, user?.fullName);

      handleAlertUpdated(updated);
      await refreshNow();
      setBannerFeedback({
        kind: 'success',
        text:
          modalTarget.action === 'dismiss'
            ? `Alerta de ${modalTarget.alert.unit.economicNumber} descartada como Falsa Alarma.`
            : `Alerta de ${modalTarget.alert.unit.economicNumber} resuelta exitosamente.`,
      });
      setModalTarget(null);
    } catch (err: unknown) {
      setAlertModalError(
        err instanceof ApiError ? err.message : 'No fue posible cerrar la alerta.',
      );
    } finally {
      setIsMutatingAlert(false);
    }
  };

  const channelMeta = getChannelPillMeta(channelStatus);
  const displayedAlerts = alertTab === 'open' ? openAlerts : closedAlerts;

  return (
    <div className="monitor-page">
      {/* Toast flotante cuando llega AlertRaised por SignalR */}
      {toastAlert && (
        <div className="live-alert-toast" role="alert">
          <div className="live-alert-toast__body">
            <span aria-hidden="true">🚨</span>
            <div>
              <strong>Nueva Alerta en Vivo · {toastAlert.unit.economicNumber}:</strong>{' '}
              {toastAlert.message}
            </div>
          </div>
          <button type="button" className="btn btn--sm btn--secondary" onClick={clearToastAlert}>
            Entendido
          </button>
        </div>
      )}

      {/* Barra Superior de KPIs Operativos (/api/dashboard/summary) */}
      <section className="kpi-strip" aria-label="Resumen operativo de flota">
        <div className="kpi-card">
          <span className="kpi-card__label">🧭 Viajes Activos</span>
          <strong className="kpi-card__value">{summary.activeTrips}</strong>
        </div>
        <div className="kpi-card kpi-card--ok">
          <span className="kpi-card__label">🟢 Unidades En Ruta</span>
          <strong className="kpi-card__value">{summary.unitsOnRoute}</strong>
        </div>
        <div className="kpi-card kpi-card--danger">
          <span className="kpi-card__label">🚨 Fuera de Corredor</span>
          <strong className="kpi-card__value">{summary.unitsDeviated}</strong>
        </div>
        <div className="kpi-card kpi-card--neutral">
          <span className="kpi-card__label">📵 Sin Señal (&gt;3 min)</span>
          <strong className="kpi-card__value">{summary.unitsNoSignal}</strong>
        </div>
        <div className="kpi-card kpi-card--warning">
          <span className="kpi-card__label">🔔 Alertas Abiertas</span>
          <strong className="kpi-card__value">{summary.openAlerts}</strong>
        </div>
      </section>

      <div className="monitor-status-bar">
        <div className={`status-badge ${channelMeta.className}`}>
          <span aria-hidden="true">{channelMeta.icon}</span>
          <span>{channelMeta.label}</span>
        </div>

        <button type="button" className="btn btn--sm btn--secondary" onClick={() => void refreshNow()}>
          🔄 Actualizar ahora
        </button>
      </div>

      {syncError && (
        <div className="alert-banner alert-banner--error" role="alert">
          <span aria-hidden="true">⚠️</span>
          <div>{syncError}</div>
        </div>
      )}

      {bannerFeedback && (
        <div
          className={`alert-banner ${
            bannerFeedback.kind === 'error' ? 'alert-banner--error' : 'alert-banner--success'
          }`}
          role="status"
        >
          <span aria-hidden="true">{bannerFeedback.kind === 'error' ? '⚠️' : '✅'}</span>
          <div>{bannerFeedback.text}</div>
        </div>
      )}

      {/* Distribución C4 de 2 Columnas (inspirada en Ventana 1 de U5/Proyecto/Frontend) */}
      <div className="monitor-workspace-split">
        {/* COLUMNA IZQUIERDA: LISTA DE UNIDADES ACTIVAS */}
        <aside className="monitor-units-panel" aria-label="Unidades en monitoreo">
          <div className="monitor-units-header">
            <h2>Unidades Monitoreadas ({filteredUnits.length})</h2>
            <input
              type="search"
              placeholder="Buscar unidad (ej. T-101) u operador..."
              value={unitSearch}
              onChange={(e) => setUnitSearch(e.target.value)}
              aria-label="Filtrar unidades en monitoreo"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as LiveStatus | 'ALL')}
              aria-label="Filtrar por estado en vivo"
            >
              <option value="ALL">Todos los estados ({liveUnits.length})</option>
              <option value="Deviated">🚨 En Desvío (Deviated)</option>
              <option value="OnRoute">🟢 En Ruta (OnRoute)</option>
              <option value="Stopped">⏸️ Detenidas (Stopped)</option>
              <option value="NoSignal">📵 Sin Señal (NoSignal)</option>
              <option value="Idle">🅿️ En Patio / Sin Viaje (Idle)</option>
            </select>
          </div>

          {isInitialLoading ? (
            <div className="empty-state">Cargando posiciones de la flota...</div>
          ) : filteredUnits.length === 0 ? (
            <div className="empty-state">Sin unidades para el filtro seleccionado.</div>
          ) : (
            <div className="monitor-units-list">
              {filteredUnits.map((unit) => {
                const isSelected = unit.unitId === selectedUnitId;
                const isAlerting = unit.liveStatus === 'Deviated' || unit.openAlerts > 0;
                return (
                  <button
                    key={unit.unitId}
                    type="button"
                    onClick={() => handleSelectUnitCard(unit)}
                    className={`monitor-unit-card ${
                      isAlerting ? 'monitor-unit-card--alert' : ''
                    } ${isSelected ? 'monitor-unit-card--selected' : ''}`}
                  >
                    <div className="monitor-unit-card__top">
                      <strong>Unidad {unit.economicNumber}</strong>
                      <LiveStatusBadge status={unit.liveStatus} compact />
                    </div>

                    <div className="monitor-unit-card__body">
                      <div>👤 {unit.operatorName ?? 'Sin operador en viaje'}</div>
                      <div className={unit.liveStatus === 'Deviated' ? 'text-danger-strong' : ''}>
                        🛣️ {unit.routeName ?? 'Base / Patio de Maniobras'}
                      </div>
                    </div>

                    <div className="monitor-unit-card__footer">
                      <span>Vel: {Math.round(unit.speedKmh ?? 0)} km/h</span>
                      <span>📡 {formatRelativeTime(unit.capturedAt, nowTick)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* COLUMNA DERECHA: MAPA EN VIVO + BANDEJA DE ALERTAS */}
        <section className="monitor-main-column">
          <AxizMap
            geofences={geofencesQuery.data ?? []}
            routes={routesQuery.data?.items ?? []}
            liveUnits={liveUnits}
            selectedUnitId={selectedUnitId}
            focusCenter={focusCenter}
            height="420px"
            onSelectUnit={(id) => {
              selectUnit(id);
              const found = liveUnits.find((u) => u.unitId === id);
              if (found?.location?.coordinates) {
                setFocusCenter([found.location.coordinates[0], found.location.coordinates[1]]);
              }
            }}
          />

          {/* BANDEJA DE ALERTAS CON MÁQUINA DE ESTADOS (New -> InReview -> Resolved / Dismissed) */}
          <div className="table-card">
            <div className="alerts-tray-header">
              <div>
                <h3>Bandeja de Atención de Alertas Operativas</h3>
                <p className="geo-table-hint">
                  Flujo de estados: <code>New → InReview → Resolved | Dismissed</code> (notificaciones
                  por correo despachadas automáticamente por Backend).
                </p>
              </div>

              <div className="alerts-tab-group" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={alertTab === 'open'}
                  className={`filter-pill ${alertTab === 'open' ? 'filter-pill--active' : ''}`}
                  onClick={() => setAlertTab('open')}
                >
                  🔴 Abiertas ({openAlerts.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={alertTab === 'closed'}
                  className={`filter-pill ${alertTab === 'closed' ? 'filter-pill--active' : ''}`}
                  onClick={() => setAlertTab('closed')}
                >
                  ✅ Atendidas ({closedAlerts.length})
                </button>
              </div>
            </div>

            {displayedAlerts.length === 0 ? (
              <div className="empty-state">
                {alertTab === 'open'
                  ? 'Sin alertas activas pendientes de atención. Toda la flota opera dentro de parámetros.'
                  : 'Aún no hay alertas cerradas en el historial reciente.'}
              </div>
            ) : (
              <div className="alerts-list">
                {displayedAlerts.map((alert) => (
                  <article
                    key={alert.id}
                    className={`alert-item-card ${
                      alert.status === 'New' ? 'alert-item-card--new' : ''
                    }`}
                  >
                    <div className="alert-item-card__top">
                      <div className="alert-item-card__badges">
                        <strong className="code-pill">Unidad {alert.unit.economicNumber}</strong>
                        <AlertTypeLabel type={alert.type} />
                        <AlertSeverityBadge severity={alert.severity} />
                        <AlertStatusBadge status={alert.status} />
                        {alert.isHistorical && (
                          <span className="status-badge status-badge--neutral">
                            🕒 Sincronizada tarde (Histórica)
                          </span>
                        )}
                      </div>
                      <span className="alert-item-card__time">
                        {formatMatamorosDateTime(alert.createdAt)} (
                        {formatRelativeTime(alert.createdAt, nowTick)})
                      </span>
                    </div>

                    <p className="alert-item-card__message">{alert.message}</p>

                    <div className="alert-item-card__meta">
                      <span>Operador: {alert.operatorName}</span>
                      <span>Corredor: {alert.trip.routeName}</span>
                      {alert.attendedBy && (
                        <span>
                          Atendida por: <strong>{alert.attendedBy}</strong>
                        </span>
                      )}
                    </div>

                    {alert.resolution && (
                      <div className="alert-resolution-note">
                        <strong>Resolución registrada:</strong> {alert.resolution}
                      </div>
                    )}

                    <div className="alert-item-card__actions">
                      {alert.location?.coordinates && (
                        <button
                          type="button"
                          className="btn btn--sm btn--secondary"
                          onClick={() => {
                            selectUnit(alert.unit.id);
                            setFocusCenter([
                              alert.location!.coordinates[0],
                              alert.location!.coordinates[1],
                            ]);
                          }}
                        >
                          🎯 Ubicar en Mapa
                        </button>
                      )}

                      {alert.status === 'New' && (
                        <button
                          type="button"
                          className="btn btn--sm btn--secondary"
                          disabled={isMutatingAlert}
                          onClick={() => void handleReviewAlert(alert)}
                        >
                          👁️ Pasar a En Revisión
                        </button>
                      )}

                      {(alert.status === 'New' || alert.status === 'InReview') && (
                        <>
                          <button
                            type="button"
                            className="btn btn--sm btn--primary"
                            disabled={isMutatingAlert}
                            onClick={() => {
                              setAlertModalError(null);
                              setModalTarget({ alert, action: 'resolve' });
                            }}
                          >
                            ✅ Validar / Resolver
                          </button>
                          <button
                            type="button"
                            className="btn btn--sm btn--danger-outline"
                            disabled={isMutatingAlert}
                            onClick={() => {
                              setAlertModalError(null);
                              setModalTarget({ alert, action: 'dismiss' });
                            }}
                          >
                            🚫 Falsa Alarma
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <AlertResolutionModal
        alert={modalTarget?.alert ?? null}
        actionKind={modalTarget?.action ?? 'resolve'}
        isSubmitting={isMutatingAlert}
        serverError={alertModalError}
        onClose={() => setModalTarget(null)}
        onConfirm={(res) => void handleConfirmResolution(res)}
      />
    </div>
  );
}
