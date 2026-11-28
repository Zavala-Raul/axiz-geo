import { useState } from 'react';
import { ApiError } from '../../../shared/api/httpClient';
import type { UnitDto } from '../../../shared/types/api';
import { useAuth } from '../../auth/hooks/useAuth';
import { UnitFormModal } from '../components/UnitFormModal';
import {
  useCreateUnitMutation,
  useDeactivateUnitMutation,
  useUnitsQuery,
  useUpdateUnitMutation,
} from '../hooks/useCatalogs';
import type { UnitFormValues } from '../schemas/catalogSchemas';

export function UnitsCatalogPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole(['Admin']);

  const [search, setSearch] = useState<string>('');
  const [includeInactive, setIncludeInactive] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const pageSize = 10;

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingUnit, setEditingUnit] = useState<UnitDto | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [bannerFeedback, setBannerFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const unitsQuery = useUnitsQuery({ search, includeInactive, page, pageSize });
  const createMutation = useCreateUnitMutation();
  const updateMutation = useUpdateUnitMutation();
  const deactivateMutation = useDeactivateUnitMutation();

  const openCreateModal = () => {
    setEditingUnit(null);
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (unit: UnitDto) => {
    setEditingUnit(unit);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (values: UnitFormValues) => {
    setModalError(null);
    setBannerFeedback(null);

    const heightMeters = values.heightMetersInput ? Number(values.heightMetersInput) : undefined;
    const weightTons = values.weightTonsInput ? Number(values.weightTonsInput) : undefined;

    try {
      if (editingUnit) {
        const updated = await updateMutation.mutateAsync({
          id: editingUnit.id,
          payload: {
            economicNumber: values.economicNumber,
            plates: values.plates,
            brand: values.brand,
            model: values.model,
            year: values.year,
            heightMeters,
            weightTons,
            isActive: values.isActive,
          },
        });
        setBannerFeedback({
          kind: 'success',
          text: `Unidad ${updated.economicNumber} actualizada correctamente.`,
        });
      } else {
        const created = await createMutation.mutateAsync({
          economicNumber: values.economicNumber,
          plates: values.plates,
          brand: values.brand,
          model: values.model,
          year: values.year,
          heightMeters,
          weightTons,
        });
        setBannerFeedback({
          kind: 'success',
          text: `Unidad ${created.economicNumber} registrada en la flota.`,
        });
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      setModalError(
        err instanceof ApiError ? err.message : 'No fue posible guardar los datos de la unidad.',
      );
    }
  };

  const handleDeactivate = async (unit: UnitDto) => {
    if (!window.confirm(`¿Deseas dar de baja lógica la unidad ${unit.economicNumber}?`)) {
      return;
    }
    setBannerFeedback(null);
    try {
      await deactivateMutation.mutateAsync(unit.id);
      setBannerFeedback({
        kind: 'success',
        text: `Unidad ${unit.economicNumber} desactivada correctamente.`,
      });
    } catch (err: unknown) {
      setBannerFeedback({
        kind: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'No fue posible desactivar la unidad seleccionada.',
      });
    }
  };

  const totalCount = unitsQuery.data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="catalog-page">
      <header className="section-header-card">
        <div className="section-header-card__top">
          <div>
            <div className="status-badge status-badge--navy">
              <span aria-hidden="true">🚛</span>
              <span>Catálogo Operativo de Flota</span>
            </div>
            <h1 className="section-title">Unidades (Tractocamiones)</h1>
            <p className="section-subtitle">
              Gestión de tractocamiones y parámetros físicos empleados por OpenRouteService (
              <code>driving-hgv</code>) para corredores en Nuevo Laredo.
            </p>
          </div>

          {isAdmin ? (
            <button type="button" className="btn btn--primary" onClick={openCreateModal}>
              <span aria-hidden="true">➕</span>
              <span>Nueva Unidad</span>
            </button>
          ) : (
            <div className="status-badge status-badge--sand" role="note">
              <span aria-hidden="true">👁️</span>
              <span>Modo Consulta (Solo Admin edita)</span>
            </div>
          )}
        </div>

        <div className="toolbar-row">
          <div className="search-input-wrap">
            <span aria-hidden="true">🔍</span>
            <input
              type="search"
              placeholder="Buscar por económico (T-101), placas, marca o modelo..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Buscar unidades"
            />
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => {
                setIncludeInactive(e.target.checked);
                setPage(1);
              }}
            />
            <span>Mostrar dadas de baja</span>
          </label>
        </div>
      </header>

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

      <section className="table-card">
        {unitsQuery.isLoading ? (
          <div className="empty-state">Cargando catálogo de unidades...</div>
        ) : unitsQuery.isError ? (
          <div className="alert-banner alert-banner--error" role="alert">
            <span aria-hidden="true">⚠️</span>
            <div>
              {unitsQuery.error instanceof ApiError
                ? unitsQuery.error.message
                : 'Error al consultar las unidades.'}
            </div>
          </div>
        ) : (unitsQuery.data?.items.length ?? 0) === 0 ? (
          <div className="empty-state">
            No se encontraron unidades con los criterios seleccionados.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="axiz-table">
                <thead>
                  <tr>
                    <th>Núm. Económico</th>
                    <th>Placas</th>
                    <th>Marca / Modelo</th>
                    <th>Año</th>
                    <th>Dimensiones HGV</th>
                    <th>Estado</th>
                    {isAdmin && <th className="text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {unitsQuery.data?.items.map((unit) => (
                    <tr key={unit.id}>
                      <td>
                        <strong className="code-pill">{unit.economicNumber}</strong>
                      </td>
                      <td>
                        <code>{unit.plates}</code>
                      </td>
                      <td>
                        {unit.brand} {unit.model}
                      </td>
                      <td>{unit.year}</td>
                      <td>
                        {unit.heightMeters ? `${unit.heightMeters} m` : '—'} ·{' '}
                        {unit.weightTons ? `${unit.weightTons} t` : '—'}
                      </td>
                      <td>
                        {unit.isActive ? (
                          <span className="status-badge status-badge--success">
                            <span aria-hidden="true">🟢</span>
                            <span>Activa</span>
                          </span>
                        ) : (
                          <span className="status-badge status-badge--neutral">
                            <span aria-hidden="true">⚪</span>
                            <span>Inactiva</span>
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="table-actions">
                          <button
                            type="button"
                            className="btn btn--sm btn--secondary"
                            onClick={() => openEditModal(unit)}
                          >
                            <span aria-hidden="true">✏️</span>
                            <span>Editar</span>
                          </button>
                          {unit.isActive && (
                            <button
                              type="button"
                              className="btn btn--sm btn--danger-outline"
                              onClick={() => handleDeactivate(unit)}
                              disabled={deactivateMutation.isPending}
                            >
                              <span aria-hidden="true">🛑</span>
                              <span>Baja</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="pagination-bar">
              <span>
                Mostrando <strong>{unitsQuery.data?.items.length ?? 0}</strong> de{' '}
                <strong>{totalCount}</strong> unidades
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

      <UnitFormModal
        isOpen={isModalOpen}
        editingUnit={editingUnit}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        serverError={modalError}
        onClose={() => setIsModalOpen(false)}
        onSubmitValues={handleFormSubmit}
      />
    </div>
  );
}
