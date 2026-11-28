import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import type { OperatorDto, RouteDto, UnitDto } from '../../../shared/types/api';
import { createTripFormSchema, type CreateTripFormValues } from '../schemas/tripSchemas';

interface CreateTripModalProps {
  isOpen: boolean;
  units: UnitDto[];
  operators: OperatorDto[];
  routes: RouteDto[];
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmitValues: (values: CreateTripFormValues) => void;
}

function getDefaultLocalDateTime(): string {
  const target = new Date(Date.now() + 15 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(
    target.getHours(),
  )}:${pad(target.getMinutes())}`;
}

export function CreateTripModal({
  isOpen,
  units,
  operators,
  routes,
  isSubmitting,
  serverError,
  onClose,
  onSubmitValues,
}: CreateTripModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTripFormValues>({
    resolver: zodResolver(createTripFormSchema),
    defaultValues: {
      unitId: '',
      operatorId: '',
      routeId: '',
      scheduledStartLocal: getDefaultLocalDateTime(),
      notes: '',
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      unitId: units[0]?.id ?? '',
      operatorId: operators[0]?.id ?? '',
      routeId: routes[0]?.id ?? '',
      scheduledStartLocal: getDefaultLocalDateTime(),
      notes: '',
    });
  }, [isOpen, units, operators, routes, reset]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-trip-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="create-trip-title">Programar Nuevo Viaje</h2>
            <p className="modal-subtitle">
              Asigna tractocamión, operador y corredor autorizado. La hora programada se enviará en
              formato ISO 8601 UTC.
            </p>
          </div>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar ventana"
          >
            ✕
          </button>
        </div>

        {serverError && (
          <div className="alert-banner alert-banner--error" role="alert">
            <span aria-hidden="true">⚠️</span>
            <div>{serverError}</div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmitValues)} className="catalog-form" noValidate>
          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="trip-unit">Unidad (Tractocamión) *</label>
              <select id="trip-unit" {...register('unitId')} disabled={isSubmitting}>
                <option value="">Selecciona una unidad...</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.economicNumber} — {u.brand} {u.model} ({u.plates})
                  </option>
                ))}
              </select>
              {errors.unitId && <span className="field-error">{errors.unitId.message}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="trip-operator">Operador Asignado *</label>
              <select id="trip-operator" {...register('operatorId')} disabled={isSubmitting}>
                <option value="">Selecciona un operador...</option>
                {operators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.fullName} ({op.licenseNumber})
                  </option>
                ))}
              </select>
              {errors.operatorId && (
                <span className="field-error">{errors.operatorId.message}</span>
              )}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="trip-route">Ruta / Corredor Autorizado *</label>
            <select id="trip-route" {...register('routeId')} disabled={isSubmitting}>
              <option value="">Selecciona una ruta autorizada...</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {(r.distanceMeters / 1000).toFixed(1)} km (margen ±{r.corridorMeters} m)
                </option>
              ))}
            </select>
            {errors.routeId && <span className="field-error">{errors.routeId.message}</span>}
          </div>

          <div className="form-field">
            <label htmlFor="trip-scheduled">Fecha y Hora Programada (Horario Local) *</label>
            <input
              id="trip-scheduled"
              type="datetime-local"
              {...register('scheduledStartLocal')}
              disabled={isSubmitting}
            />
            {errors.scheduledStartLocal && (
              <span className="field-error">{errors.scheduledStartLocal.message}</span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="trip-notes">Notas Operativas / Carga (opcional)</label>
            <textarea
              id="trip-notes"
              rows={3}
              placeholder="Ej. Cruce de importación caja seca 53 pies con sello fiscal..."
              {...register('notes')}
              disabled={isSubmitting}
            />
            {errors.notes && <span className="field-error">{errors.notes.message}</span>}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
              <span aria-hidden="true">{isSubmitting ? '⏳' : '🧭'}</span>
              <span>{isSubmitting ? 'Programando...' : 'Programar Viaje'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
