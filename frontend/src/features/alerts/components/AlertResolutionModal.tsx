import { useEffect, useState, type FormEvent } from 'react';
import type { AlertDto } from '../../../shared/types/api';
import {
  OPERATIONAL_LIMITS,
  validateAlertResolutionReason,
} from '../../../shared/utils/validators';

export type ResolutionActionKind = 'resolve' | 'dismiss';

interface AlertResolutionModalProps {
  alert: AlertDto | null;
  actionKind: ResolutionActionKind;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onConfirm: (resolution: string) => void;
}

export function AlertResolutionModal({
  alert,
  actionKind,
  isSubmitting,
  serverError,
  onClose,
  onConfirm,
}: AlertResolutionModalProps) {
  const [resolution, setResolution] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!alert) return;
    setResolution(
      actionKind === 'dismiss'
        ? 'Desvío temporal controlado por obra vial en Nuevo Laredo'
        : 'Contacto telefónico con operador; unidad reincorporada al corredor autorizado',
    );
    setValidationError(null);
  }, [alert, actionKind]);

  if (!alert) return null;

  const isDismiss = actionKind === 'dismiss';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateAlertResolutionReason(resolution)) {
      setValidationError(
        `El motivo es obligatorio y debe tener al menos ${OPERATIONAL_LIMITS.ALERT_RESOLUTION_MIN_CHARS} caracteres.`,
      );
      return;
    }
    setValidationError(null);
    onConfirm(resolution.trim());
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-resolution-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="alert-resolution-title">
              {isDismiss ? 'Descartar como Falsa Alarma' : 'Resolver Alerta Operativa'}
            </h2>
            <p className="modal-subtitle">
              Unidad <strong>{alert.unit.economicNumber}</strong> · {alert.message}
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

        {(validationError || serverError) && (
          <div className="alert-banner alert-banner--error" role="alert">
            <span aria-hidden="true">⚠️</span>
            <div>{validationError ?? serverError}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="catalog-form" noValidate>
          <div className="form-field">
            <label htmlFor="alert-resolution-input">
              Motivo obligatorio de {isDismiss ? 'descarte' : 'resolución'} (mínimo 5 caracteres) *
            </label>
            <textarea
              id="alert-resolution-input"
              rows={3}
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              disabled={isSubmitting}
              placeholder="Describe la acción tomada por el monitorista en turno..."
            />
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
              <span aria-hidden="true">{isDismiss ? '🚫' : '✅'}</span>
              <span>
                {isSubmitting
                  ? 'Registrando...'
                  : isDismiss
                    ? 'Confirmar Falsa Alarma'
                    : 'Marcar como Resuelta'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
