import { useState } from 'react';
import { ApiError } from '../../../shared/api/httpClient';
import {
  IconAlertCircle,
  IconCheckCircle,
  IconOperators,
  IconSearch,
} from '../../../shared/components/Icons';
import type { OperatorDto } from '../../../shared/types/api';
import { useAuth } from '../../auth/hooks/useAuth';
import { CreateOperatorModal, EditOperatorModal } from '../components/OperatorFormModals';
import {
  useCreateOperatorMutation,
  useDeactivateOperatorMutation,
  useOperatorsQuery,
  useUpdateOperatorMutation,
} from '../hooks/useCatalogs';
import type {
  CreateOperatorFormValues,
  UpdateOperatorFormValues,
} from '../schemas/catalogSchemas';

export function OperatorsCatalogPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole(['Admin']);

  const [search, setSearch] = useState<string>('');
  const [includeInactive, setIncludeInactive] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const pageSize = 10;

  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [editingOperator, setEditingOperator] = useState<OperatorDto | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [bannerFeedback, setBannerFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const operatorsQuery = useOperatorsQuery({ search, includeInactive, page, pageSize });
  const createMutation = useCreateOperatorMutation();
  const updateMutation = useUpdateOperatorMutation();
  const deactivateMutation = useDeactivateOperatorMutation();

  const handleCreate = async (values: CreateOperatorFormValues) => {
    setModalError(null);
    setBannerFeedback(null);
    try {
      const created = await createMutation.mutateAsync(values);
      setBannerFeedback({
        kind: 'success',
        text: `Operador ${created.fullName} (${created.email}) creado exitosamente.`,
      });
      setIsCreateOpen(false);
    } catch (err: unknown) {
      setModalError(
        err instanceof ApiError ? err.message : 'No fue posible registrar el operador.',
      );
    }
  };

  const handleUpdate = async (values: UpdateOperatorFormValues) => {
    if (!editingOperator) return;
    setModalError(null);
    setBannerFeedback(null);
    try {
      const updated = await updateMutation.mutateAsync({
        id: editingOperator.id,
        payload: values,
      });
      setBannerFeedback({
        kind: 'success',
        text: `Datos del operador ${updated.fullName} actualizados.`,
      });
      setEditingOperator(null);
    } catch (err: unknown) {
      setModalError(
        err instanceof ApiError ? err.message : 'No fue posible actualizar el operador.',
      );
    }
  };

  const handleDeactivate = async (operator: OperatorDto) => {
    if (!window.confirm(`¿Deseas dar de baja al operador ${operator.fullName}?`)) {
      return;
    }
    setBannerFeedback(null);
    try {
      await deactivateMutation.mutateAsync(operator.id);
      setBannerFeedback({
        kind: 'success',
        text: `Operador ${operator.fullName} desactivado correctamente.`,
      });
    } catch (err: unknown) {
      setBannerFeedback({
        kind: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'No fue posible desactivar al operador seleccionado.',
      });
    }
  };

  const totalCount = operatorsQuery.data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="catalog-page">
      <header className="section-header-card">
        <div className="section-header-card__top">
          <div>
            <div className="status-badge status-badge--navy">
              <IconOperators size={14} />
              <span>Personal Operativo</span>
            </div>
            <h1 className="section-title">Operadores</h1>
            <p className="section-subtitle">
              Directorio de conductores, licencias federales y cuentas de acceso.
            </p>
          </div>

          {isAdmin ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setModalError(null);
                setIsCreateOpen(true);
              }}
            >
              <span>Nuevo Operador</span>
            </button>
          ) : (
            <div className="status-badge status-badge--sand" role="note">
              <span className="status-dot status-dot--ring" aria-hidden="true" />
              <span>Solo consulta</span>
            </div>
          )}
        </div>

        <div className="toolbar-row">
          <div className="search-input-wrap">
            <IconSearch size={16} />
            <input
              type="search"
              placeholder="Buscar por nombre, licencia federal, teléfono o correo..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Buscar operadores"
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
            <span>Mostrar inactivos</span>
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
          {bannerFeedback.kind === 'error' ? (
            <IconAlertCircle size={18} />
          ) : (
            <IconCheckCircle size={18} />
          )}
          <div>{bannerFeedback.text}</div>
        </div>
      )}

      <section className="table-card">
        {operatorsQuery.isLoading ? (
          <div className="empty-state">Cargando catálogo de operadores...</div>
        ) : operatorsQuery.isError ? (
          <div className="alert-banner alert-banner--error" role="alert">
            <IconAlertCircle size={18} />
            <div>
              {operatorsQuery.error instanceof ApiError
                ? operatorsQuery.error.message
                : 'Error al consultar los operadores.'}
            </div>
          </div>
        ) : (operatorsQuery.data?.items.length ?? 0) === 0 ? (
          <div className="empty-state">
            No se encontraron operadores con los criterios seleccionados.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="axiz-table">
                <thead>
                  <tr>
                    <th>Nombre Completo</th>
                    <th>Licencia Federal</th>
                    <th>Teléfono</th>
                    <th>Correo Electrónico</th>
                    <th>Estado</th>
                    {isAdmin && <th className="text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {operatorsQuery.data?.items.map((op) => (
                    <tr key={op.id}>
                      <td>
                        <strong>{op.fullName}</strong>
                      </td>
                      <td>
                        <code className="code-pill">{op.licenseNumber}</code>
                      </td>
                      <td>{op.phone}</td>
                      <td>
                        <code>{op.email}</code>
                      </td>
                      <td>
                        {op.isActive ? (
                          <span className="status-badge status-badge--success">
                            <span className="status-dot" aria-hidden="true" />
                            <span>Activo</span>
                          </span>
                        ) : (
                          <span className="status-badge status-badge--neutral">
                            <span className="status-dot status-dot--ring" aria-hidden="true" />
                            <span>Inactivo</span>
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="table-actions">
                          <button
                            type="button"
                            className="btn btn--sm btn--secondary"
                            onClick={() => {
                              setModalError(null);
                              setEditingOperator(op);
                            }}
                          >
                            <span>Editar</span>
                          </button>
                          {op.isActive && (
                            <button
                              type="button"
                              className="btn btn--sm btn--danger-outline"
                              onClick={() => handleDeactivate(op)}
                              disabled={deactivateMutation.isPending}
                            >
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
                Mostrando <strong>{operatorsQuery.data?.items.length ?? 0}</strong> de{' '}
                <strong>{totalCount}</strong> operadores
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

      <CreateOperatorModal
        isOpen={isCreateOpen}
        isSubmitting={createMutation.isPending}
        serverError={modalError}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleCreate}
      />

      <EditOperatorModal
        operator={editingOperator}
        isSubmitting={updateMutation.isPending}
        serverError={modalError}
        onClose={() => setEditingOperator(null)}
        onUpdate={handleUpdate}
      />
    </div>
  );
}
