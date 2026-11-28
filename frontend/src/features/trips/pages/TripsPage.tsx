import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../../shared/api/httpClient';
import type { TripDto, TripStatus, Uuid } from '../../../shared/types/api';
import {
  formatMatamorosDateTime,
  formatRelativeTime,
  toUtcIsoString,
} from '../../../shared/utils/date';
import { useAuth } from '../../auth/hooks/useAuth';
import { useOperatorsQuery, useUnitsQuery } from '../../catalogs/hooks/useCatalogs';
import { CreateTripModal } from '../components/CreateTripModal';
import { TripDetailModal } from '../components/TripDetailModal';
import { TripStatusBadge } from '../components/TripStatusBadge';
import {
  useAvailableRoutesQuery,
  useCancelTripMutation,
  useCreateTripMutation,
  useFinishTripMutation,
  useMyTripsQuery,
  useStartTripMutation,
  useTripsQuery,
} from '../hooks/useTrips';
import type { CreateTripFormValues } from '../schemas/tripSchemas';

const STATUS_FILTERS: { label: string; value: TripStatus | '' }[] = [
  { label: 'Todos', value: '' },
  { label: 'En Curso', value: 'InProgress' },
  { label: 'Programados', value: 'Scheduled' },
  { label: 'Completados', value: 'Completed' },
  { label: 'Cancelados', value: 'Cancelled' },
];

export function TripsPage() {
  const { user, hasRole } = useAuth();
  const isOperator = user?.role === 'Operator';
  const isAdmin = hasRole(['Admin']);
  const canDispatch = hasRole(['Admin', 'Monitor']);

  const [statusFilter, setStatusFilter] = useState<TripStatus | ''>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 10;

  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [selectedTripId, setSelectedTripId] = useState<Uuid | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Admin / Monitor queries
  const tripsQuery = useTripsQuery(
    { status: statusFilter || undefined, page, pageSize },
    canDispatch,
  );
  const activeUnitsQuery = useUnitsQuery({ page: 1, pageSize: 100 }, canDispatch && isCreateOpen);
  const activeOperatorsQuery = useOperatorsQuery(
    { page: 1, pageSize: 100 },
    canDispatch && isCreateOpen,
  );
  const activeRoutesQuery = useAvailableRoutesQuery(canDispatch && isCreateOpen);

  // Operator query
  const myTripsQuery = useMyTripsQuery(user?.operatorId ?? null, isOperator);

  // Lifecycle mutations
  const createMutation = useCreateTripMutation();
  const startMutation = useStartTripMutation();
  const finishMutation = useFinishTripMutation();
  const cancelMutation = useCancelTripMutation();

  const isMutatingLifecycle =
    startMutation.isPending || finishMutation.isPending || cancelMutation.isPending;

  const handleCreateTrip = async (values: CreateTripFormValues) => {
    setModalError(null);
    setFeedback(null);
    try {
      const created = await createMutation.mutateAsync({
        unitId: values.unitId,
        operatorId: values.operatorId,
        routeId: values.routeId,
        scheduledStart: toUtcIsoString(values.scheduledStartLocal),
        notes: values.notes.trim() || undefined,
      });
      setFeedback({
        kind: 'success',
        text: `Viaje programado exitosamente para la unidad ${created.unit.economicNumber}.`,
      });
      setIsCreateOpen(false);
    } catch (err: unknown) {
      setModalError(
        err instanceof ApiError ? err.message : 'No fue posible programar el viaje.',
      );
    }
  };

  const handleStartTrip = async (trip: TripDto) => {
    setFeedback(null);
    try {
      await startMutation.mutateAsync(trip.id);
      setFeedback({
        kind: 'success',
        text: `Viaje de la unidad ${trip.unit.economicNumber} iniciado (InProgress). Recepción de telemetría habilitada.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible iniciar el viaje.',
      });
    }
  };

  const handleFinishTrip = async (trip: TripDto) => {
    if (!window.confirm(`¿Confirmas finalizar el viaje de la unidad ${trip.unit.economicNumber}?`)) {
      return;
    }
    setFeedback(null);
    try {
      await finishMutation.mutateAsync(trip.id);
      setFeedback({
        kind: 'success',
        text: `Viaje de la unidad ${trip.unit.economicNumber} marcado como Completado.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible finalizar el viaje.',
      });
    }
  };

  const handleCancelTrip = async (trip: TripDto) => {
    if (!window.confirm(`¿Deseas cancelar el viaje de la unidad ${trip.unit.economicNumber}?`)) {
      return;
    }
    setFeedback(null);
    try {
      await cancelMutation.mutateAsync(trip.id);
      setFeedback({
        kind: 'success',
        text: `Viaje de la unidad ${trip.unit.economicNumber} cancelado.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible cancelar el viaje.',
      });
    }
  };

  // ==================== OPERATOR DEDICATED VIEW ====================
  if (isOperator) {
    const myTrips = myTripsQuery.data ?? [];
    return (
      <div className="catalog-page">
        <header className="section-header-card">
          <div className="section-header-card__top">
            <div>
              <div className="status-badge status-badge--navy">
                <span aria-hidden="true">🚛</span>
                <span>Bitácora de Operador en Turno</span>
              </div>
              <h1 className="section-title">Mis Viajes Asignados</h1>
              <p className="section-subtitle">
                Inicia o finaliza tus viajes asignados y reporta telemetría GPS sobre tu corredor
                autorizado.
              </p>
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
            <span aria-hidden="true">{feedback.kind === 'error' ? '⚠️' : '✅'}</span>
            <div>{feedback.text}</div>
          </div>
        )}

        {myTripsQuery.isLoading ? (
          <div className="table-card">
            <div className="empty-state">Consultando viajes asignados...</div>
          </div>
        ) : myTripsQuery.isError ? (
          <div className="alert-banner alert-banner--error" role="alert">
            <span aria-hidden="true">⚠️</span>
            <div>
              {myTripsQuery.error instanceof ApiError
                ? myTripsQuery.error.message
                : 'Error al cargar tus viajes.'}
            </div>
          </div>
        ) : myTrips.length === 0 ? (
          <div className="table-card">
            <div className="empty-state">
              No tienes viajes programados ni en curso en este momento.
            </div>
          </div>
        ) : (
          <div className="operator-trips-grid">
            {myTrips.map((trip) => (
              <article
                key={trip.id}
                className={`operator-trip-card ${
                  trip.status === 'InProgress' ? 'operator-trip-card--active' : ''
                }`}
              >
                <div className="operator-trip-card__header">
                  <span className="code-pill">Unidad {trip.unit.economicNumber}</span>
                  <TripStatusBadge status={trip.status} />
                </div>

                <h2 className="operator-trip-card__route">{trip.route.name}</h2>

                <div className="operator-trip-card__meta">
                  <div>
                    <span>Salida programada:</span>{' '}
                    <strong>{formatMatamorosDateTime(trip.scheduledStart)}</strong>
                  </div>
                  {trip.startedAt && (
                    <div>
                      <span>Inicio real:</span>{' '}
                      <strong>{formatMatamorosDateTime(trip.startedAt)}</strong>
                    </div>
                  )}
                  {trip.lastPositionAt && (
                    <div>
                      <span>Último reporte GPS:</span>{' '}
                      <strong>{formatRelativeTime(trip.lastPositionAt)}</strong>
                    </div>
                  )}
                  {trip.notes && (
                    <div>
                      <span>Indicaciones:</span> <strong>{trip.notes}</strong>
                    </div>
                  )}
                </div>

                <div className="operator-trip-card__actions">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setSelectedTripId(trip.id)}
                  >
                    <span aria-hidden="true">🗺️</span>
                    <span>Ver Corredor</span>
                  </button>

                  {trip.status === 'Scheduled' && (
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={isMutatingLifecycle}
                      onClick={() => handleStartTrip(trip)}
                    >
                      <span aria-hidden="true">▶️</span>
                      <span>Iniciar Viaje</span>
                    </button>
                  )}

                  {trip.status === 'InProgress' && (
                    <>
                      <Link to="/simulador" className="btn btn--secondary">
                        <span aria-hidden="true">🎛️</span>
                        <span>Simulador GPS</span>
                      </Link>
                      <button
                        type="button"
                        className="btn btn--primary"
                        disabled={isMutatingLifecycle}
                        onClick={() => handleFinishTrip(trip)}
                      >
                        <span aria-hidden="true">🏁</span>
                        <span>Finalizar Viaje</span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <TripDetailModal tripId={selectedTripId} onClose={() => setSelectedTripId(null)} />
      </div>
    );
  }

  // ==================== ADMIN / MONITOR DISPATCH VIEW ====================
  const totalCount = tripsQuery.data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="catalog-page">
      <header className="section-header-card">
        <div className="section-header-card__top">
          <div>
            <div className="status-badge status-badge--navy">
              <span aria-hidden="true">🧭</span>
              <span>Despacho y Control de Ciclo de Vida</span>
            </div>
            <h1 className="section-title">Gestión de Viajes</h1>
            <p className="section-subtitle">
              Vinculación de unidad, operador y corredor autorizado en horario fronterizo{' '}
              <code>America/Matamoros</code>.
            </p>
          </div>

          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setModalError(null);
              setIsCreateOpen(true);
            }}
          >
            <span aria-hidden="true">➕</span>
            <span>Programar Viaje</span>
          </button>
        </div>

        <div className="filter-pills-row" role="tablist" aria-label="Filtrar viajes por estado">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <button
                key={f.label}
                type="button"
                className={`filter-pill ${active ? 'filter-pill--active' : ''}`}
                onClick={() => {
                  setStatusFilter(f.value);
                  setPage(1);
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </header>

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

      <section className="table-card">
        {tripsQuery.isLoading ? (
          <div className="empty-state">Cargando programación de viajes...</div>
        ) : tripsQuery.isError ? (
          <div className="alert-banner alert-banner--error" role="alert">
            <span aria-hidden="true">⚠️</span>
            <div>
              {tripsQuery.error instanceof ApiError
                ? tripsQuery.error.message
                : 'Error al consultar los viajes.'}
            </div>
          </div>
        ) : (tripsQuery.data?.items.length ?? 0) === 0 ? (
          <div className="empty-state">No hay viajes registrados con el filtro seleccionado.</div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="axiz-table">
                <thead>
                  <tr>
                    <th>Unidad</th>
                    <th>Operador</th>
                    <th>Corredor Autorizado</th>
                    <th>Salida Programada</th>
                    <th>Último GPS</th>
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {tripsQuery.data?.items.map((trip) => (
                    <tr key={trip.id}>
                      <td>
                        <strong className="code-pill">{trip.unit.economicNumber}</strong>
                      </td>
                      <td>{trip.operator.fullName}</td>
                      <td>
                        <div className="route-cell-name">{trip.route.name}</div>
                        {trip.notes && <div className="route-cell-notes">{trip.notes}</div>}
                      </td>
                      <td>{formatMatamorosDateTime(trip.scheduledStart)}</td>
                      <td>{formatRelativeTime(trip.lastPositionAt)}</td>
                      <td>
                        <TripStatusBadge status={trip.status} />
                      </td>
                      <td className="table-actions">
                        <button
                          type="button"
                          className="btn btn--sm btn--secondary"
                          onClick={() => setSelectedTripId(trip.id)}
                        >
                          Detalle
                        </button>

                        {isAdmin && trip.status === 'Scheduled' && (
                          <button
                            type="button"
                            className="btn btn--sm btn--primary"
                            disabled={isMutatingLifecycle}
                            onClick={() => handleStartTrip(trip)}
                          >
                            Iniciar
                          </button>
                        )}

                        {isAdmin && trip.status === 'InProgress' && (
                          <button
                            type="button"
                            className="btn btn--sm btn--primary"
                            disabled={isMutatingLifecycle}
                            onClick={() => handleFinishTrip(trip)}
                          >
                            Finalizar
                          </button>
                        )}

                        {(trip.status === 'Scheduled' || trip.status === 'InProgress') && (
                          <button
                            type="button"
                            className="btn btn--sm btn--danger-outline"
                            disabled={isMutatingLifecycle}
                            onClick={() => handleCancelTrip(trip)}
                          >
                            Cancelar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="pagination-bar">
              <span>
                Mostrando <strong>{tripsQuery.data?.items.length ?? 0}</strong> de{' '}
                <strong>{totalCount}</strong> viajes
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="btn btn--sm btn--secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ← Anterior
                </button>
                <span className="pagination-page-indicator">
                  Página {page} de {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn--sm btn--secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Siguiente →
                </button>
              </div>
            </footer>
          </>
        )}
      </section>

      <CreateTripModal
        isOpen={isCreateOpen}
        units={activeUnitsQuery.data?.items ?? []}
        operators={activeOperatorsQuery.data?.items ?? []}
        routes={activeRoutesQuery.data?.items ?? []}
        isSubmitting={createMutation.isPending}
        serverError={modalError}
        onClose={() => setIsCreateOpen(false)}
        onSubmitValues={handleCreateTrip}
      />

      <TripDetailModal tripId={selectedTripId} onClose={() => setSelectedTripId(null)} />
    </div>
  );
}
