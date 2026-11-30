import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { IconAlertCircle, IconClose } from '../../../shared/components/Icons';
import type { UnitDto } from '../../../shared/types/api';
import { unitFormSchema, type UnitFormValues } from '../schemas/catalogSchemas';

export interface UnitFormModalProps {
  isOpen: boolean;
  editingUnit: UnitDto | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmitValues: (values: UnitFormValues) => void;
}

export function UnitFormModal({
  isOpen,
  editingUnit,
  isSubmitting,
  serverError,
  onClose,
  onSubmitValues,
}: UnitFormModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UnitFormValues>({
    resolver: zodResolver(unitFormSchema),
    defaultValues: {
      economicNumber: '',
      plates: '',
      brand: 'Kenworth',
      model: 'T680',
      year: 2024,
      heightMetersInput: '4.1',
      weightTonsInput: '36',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    if (editingUnit) {
      reset({
        economicNumber: editingUnit.economicNumber,
        plates: editingUnit.plates,
        brand: editingUnit.brand,
        model: editingUnit.model,
        year: editingUnit.year,
        heightMetersInput:
          editingUnit.heightMeters !== undefined ? String(editingUnit.heightMeters) : '',
        weightTonsInput:
          editingUnit.weightTons !== undefined ? String(editingUnit.weightTons) : '',
        isActive: editingUnit.isActive,
      });
    } else {
      reset({
        economicNumber: '',
        plates: '',
        brand: 'Kenworth',
        model: 'T680',
        year: 2024,
        heightMetersInput: '4.1',
        weightTonsInput: '36',
        isActive: true,
      });
    }
  }, [isOpen, editingUnit, reset]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="unit-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="unit-modal-title">
              {editingUnit ? `Editar Unidad ${editingUnit.economicNumber}` : 'Registrar Nueva Unidad'}
            </h2>
            <p className="modal-subtitle">
              Captura los datos de identificación y dimensiones del tractocamión.
            </p>
          </div>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar ventana"
          >
            <IconClose size={16} />
          </button>
        </div>

        {serverError && (
          <div className="alert-banner alert-banner--error" role="alert">
            <IconAlertCircle size={18} />
            <div>{serverError}</div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmitValues)} className="catalog-form" noValidate>
          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="unit-economic">Número Económico *</label>
              <input
                id="unit-economic"
                type="text"
                placeholder="Ej. T-104"
                {...register('economicNumber')}
                disabled={isSubmitting}
              />
              {errors.economicNumber && (
                <span className="field-error">{errors.economicNumber.message}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="unit-plates">Placas Federales *</label>
              <input
                id="unit-plates"
                type="text"
                placeholder="Ej. 84-AK-2L"
                {...register('plates')}
                disabled={isSubmitting}
              />
              {errors.plates && <span className="field-error">{errors.plates.message}</span>}
            </div>
          </div>

          <div className="form-grid-3">
            <div className="form-field">
              <label htmlFor="unit-brand">Marca *</label>
              <input
                id="unit-brand"
                type="text"
                placeholder="Kenworth"
                {...register('brand')}
                disabled={isSubmitting}
              />
              {errors.brand && <span className="field-error">{errors.brand.message}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="unit-model">Modelo *</label>
              <input
                id="unit-model"
                type="text"
                placeholder="T680"
                {...register('model')}
                disabled={isSubmitting}
              />
              {errors.model && <span className="field-error">{errors.model.message}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="unit-year">Año *</label>
              <input
                id="unit-year"
                type="number"
                min={1990}
                max={2035}
                {...register('year', { valueAsNumber: true })}
                disabled={isSubmitting}
              />
              {errors.year && <span className="field-error">{errors.year.message}</span>}
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="unit-height">Altura (metros, 2.0 – 6.0)</label>
              <input
                id="unit-height"
                type="number"
                step="0.05"
                placeholder="4.10"
                {...register('heightMetersInput')}
                disabled={isSubmitting}
              />
              {errors.heightMetersInput && (
                <span className="field-error">{errors.heightMetersInput.message}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="unit-weight">Peso bruto (toneladas, 1.0 – 80.0)</label>
              <input
                id="unit-weight"
                type="number"
                step="0.5"
                placeholder="36.0"
                {...register('weightTonsInput')}
                disabled={isSubmitting}
              />
              {errors.weightTonsInput && (
                <span className="field-error">{errors.weightTonsInput.message}</span>
              )}
            </div>
          </div>

          {editingUnit && (
            <label className="checkbox-row">
              <input type="checkbox" {...register('isActive')} disabled={isSubmitting} />
              <span>Unidad activa y disponible para asignación de viajes</span>
            </label>
          )}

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
              <span>{isSubmitting ? 'Guardando...' : 'Guardar Unidad'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
