import type { ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { getDefaultRouteForRole } from '../../features/auth/utils/roleRoutes';
import type { Role } from '../types/api';

interface ProtectedRouteProps {
  allowedRoles?: Role[];
  children?: ReactNode;
}

const ROLE_LABELS: Record<Role, string> = {
  Admin: 'Administrador',
  Monitor: 'Monitoreo',
  Operator: 'Operador',
};

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user, hasRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="loading-screen" role="status" aria-live="polite">
        <div className="loading-card">
          <span className="loading-spinner" aria-hidden="true">
            ◎
          </span>
          <p>Verificando sesión...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    const homeRoute = getDefaultRouteForRole(user.role);
    return (
      <div className="forbidden-box" role="alert">
        <div className="forbidden-card">
          <div className="status-badge status-badge--danger">
            <span aria-hidden="true">🚫</span>
            <span>Acceso restringido</span>
          </div>
          <h2>No cuentas con permisos para ver esta sección</h2>
          <p>
            Tu perfil actual es <strong>{ROLE_LABELS[user.role]}</strong>. Este módulo solo está
            habilitado para: <strong>{allowedRoles.map((r) => ROLE_LABELS[r]).join(', ')}</strong>.
          </p>
          <div className="forbidden-actions">
            <Link to={homeRoute} className="btn btn--primary">
              <span aria-hidden="true">↩️</span>
              <span>Volver al inicio</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
