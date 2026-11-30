import { IconAlertCircle, IconClose } from '../../../shared/components/Icons';
import type { Uuid } from '../../../shared/types/api';
import { formatMatamorosDateTime, formatRelativeTime } from '../../../shared/utils/date';
import { useTripDetailQuery } from '../hooks/useTrips';
import { TripStatusBadge } from './TripStatusBadge';

interface TripDetailModalProps {
  tripId: Uuid | null;
  onClose: () => void;
}

export function TripDetailModal({ tripId, onClose }: TripDetailModalProps) {
  const detailQuery = useTripDetailQuery(tripId);

  if (!tripId) return null;

  const trip = detailQuery.data;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-detail-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="trip-detail-title">Detalle del Viaje</h2>
            <p className="modal-subtitle">
              Información de horarios, operador asignado y ruta autorizada.
            </p>
          </div>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            aria-label="Cerrar detalle"
          >
            <IconClose size={16} />
          </button>
        </div>

        {detailQuery.isLoading ? (
          <div className="empty-state">Cargando información detallada del viaje...</div>
        ) : detailQuery.isError || !trip ? (
          <div className="alert-banner alert-banner--error" role="alert">
            <IconAlertCircle size={18} />
            <div>No fue posible cargar el detalle del viaje seleccionado.</div>
          </div>
        ) : (
          <div className="trip-detail-body">
            <div className="trip-detail-status-row">
              <TripStatusBadge status={trip.status} />
              <span className="code-pill">Unidad {trip.unit.economicNumber}</span>
            </div>

            <div className="detail-grid">
              <div>
                <span className="detail-label">Operador</span>
                <strong>{trip.operator.fullName}</strong>
              </div>
              <div>
                <span className="detail-label">Salida Programada</span>
                <strong>{formatMatamorosDateTime(trip.scheduledStart)}</strong>
              </div>
              <div>
                <span className="detail-label">Inicio Real</span>
                <strong>{formatMatamorosDateTime(trip.startedAt)}</strong>
              </div>
              <div>
                <span className="detail-label">Fin / Cierre</span>
                <strong>{formatMatamorosDateTime(trip.endedAt)}</strong>
              </div>
              <div>
                <span className="detail-label">Último Reporte GPS</span>
                <strong>
                  {trip.lastPositionAt
                    ? `${formatRelativeTime(trip.lastPositionAt)} (${formatMatamorosDateTime(
                        trip.lastPositionAt,
                      )})`
                    : 'Sin reporte'}
                </strong>
              </div>
              <div>
                <span className="detail-label">Notas</span>
                <strong>{trip.notes || '—'}</strong>
              </div>
            </div>

            <div className="route-summary-box">
              <h3>Ruta autorizada: {trip.routeDetail.name}</h3>
              <div className="route-metrics-row">
                <span>
                  Distancia:{' '}
                  <strong>{(trip.routeDetail.distanceMeters / 1000).toFixed(2)} km</strong>
                </span>
                <span>
                  Duración est.:{' '}
                  <strong>{Math.round(trip.routeDetail.durationSeconds / 60)} min</strong>
                </span>
                <span>
                  Margen permitido: <strong>±{trip.routeDetail.corridorMeters} m</strong>
                </span>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn--primary" onClick={onClose}>
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
