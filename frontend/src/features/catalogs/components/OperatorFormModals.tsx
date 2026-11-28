import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import type { OperatorDto } from '../../../shared/types/api';
import {
  createOperatorFormSchema,
  updateOperatorFormSchema,
  type CreateOperatorFormValues,
  type UpdateOperatorFormValues,
} from '../schemas/catalogSchemas';

interface CreateOperatorModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onCreate: (values: CreateOperatorFormValues) => void;
}

export function CreateOperatorModal({
  isOpen,
  isSubmitting,
  serverError,
  onClose,
  onCreate,
}: CreateOperatorModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateOperatorFormValues>({
    resolver: zodResolver(createOperatorFormSchema),
    defaultValues: {
      fullName: '',
      licenseNumber: '',
      phone: '+52 867 ',
      email: '',
      password: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        fullName: '',
        licenseNumber: '',
        phone: '+52 867 ',
        email: '',
        password: '',
      });
    }
  }, [isOpen, reset]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-operator-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="create-operator-title">Registrar Nuevo Operador</h2>
            <p className="modal-subtitle">
              Crea el perfil operativo y aprovisiona automáticamente su usuario con rol{' '}
              <code>Operator</code>.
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

        <form onSubmit={handleSubmit(onCreate)} className="catalog-form" noValidate>
          <div className="form-field">
            <label htmlFor="op-fullname">Nombre Completo *</label>
            <input
              id="op-fullname"
              type="text"
              placeholder="Ej. Ricardo Treviño"
              {...register('fullName')}
              disabled={isSubmitting}
            />
            {errors.fullName && <span className="field-error">{errors.fullName.message}</span>}
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="op-license">Licencia Federal *</label>
              <input
                id="op-license"
                type="text"
                placeholder="FED-TAM-884199"
                {...register('licenseNumber')}
                disabled={isSubmitting}
              />
              {errors.licenseNumber && (
                <span className="field-error">{errors.licenseNumber.message}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="op-phone">Teléfono de Contacto *</label>
              <input
                id="op-phone"
                type="tel"
                placeholder="+52 867 100 2099"
                {...register('phone')}
                disabled={isSubmitting}
              />
              {errors.phone && <span className="field-error">{errors.phone.message}</span>}
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="op-email">Correo de Acceso (Rol Operator) *</label>
              <input
                id="op-email"
                type="email"
                placeholder="operador4@axiz.demo"
                {...register('email')}
                disabled={isSubmitting}
              />
              {errors.email && <span className="field-error">{errors.email.message}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="op-password">Contraseña Inicial *</label>
              <input
                id="op-password"
                type="password"
                placeholder="Mín. 8 car., Mayús, núm. y símbolo"
                {...register('password')}
                disabled={isSubmitting}
              />
              {errors.password && <span className="field-error">{errors.password.message}</span>}
            </div>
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
              <span aria-hidden="true">{isSubmitting ? '⏳' : '🪪'}</span>
              <span>{isSubmitting ? 'Registrando...' : 'Crear Operador'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface EditOperatorModalProps {
  operator: OperatorDto | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onUpdate: (values: UpdateOperatorFormValues) => void;
}

export function EditOperatorModal({
  operator,
  isSubmitting,
  serverError,
  onClose,
  onUpdate,
}: EditOperatorModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateOperatorFormValues>({
    resolver: zodResolver(updateOperatorFormSchema),
    defaultValues: {
      fullName: '',
      licenseNumber: '',
      phone: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (operator) {
      reset({
        fullName: operator.fullName,
        licenseNumber: operator.licenseNumber,
        phone: operator.phone,
        isActive: operator.isActive,
      });
    }
  }, [operator, reset]);

  if (!operator) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-operator-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="edit-operator-title">Editar Operador</h2>
            <p className="modal-subtitle">
              Cuenta vinculada: <code>{operator.email}</code>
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

        <form onSubmit={handleSubmit(onUpdate)} className="catalog-form" noValidate>
          <div className="form-field">
            <label htmlFor="edit-op-fullname">Nombre Completo *</label>
            <input
              id="edit-op-fullname"
              type="text"
              {...register('fullName')}
              disabled={isSubmitting}
            />
            {errors.fullName && <span className="field-error">{errors.fullName.message}</span>}
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="edit-op-license">Licencia Federal *</label>
              <input
                id="edit-op-license"
                type="text"
                {...register('licenseNumber')}
                disabled={isSubmitting}
              />
              {errors.licenseNumber && (
                <span className="field-error">{errors.licenseNumber.message}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit-op-phone">Teléfono *</label>
              <input
                id="edit-op-phone"
                type="tel"
                {...register('phone')}
                disabled={isSubmitting}
              />
              {errors.phone && <span className="field-error">{errors.phone.message}</span>}
            </div>
          </div>

          <label className="checkbox-row">
            <input type="checkbox" {...register('isActive')} disabled={isSubmitting} />
            <span>Operador activo (desmarcar revoca tokens activos de sesión)</span>
          </label>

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
              <span aria-hidden="true">{isSubmitting ? '⏳' : '💾'}</span>
              <span>{isSubmitting ? 'Guardando...' : 'Guardar Cambios'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
