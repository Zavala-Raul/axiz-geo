import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { API_ORIGIN, USE_MOCKS } from '../api/httpClient';
import type { Role } from '../types/api';
import { formatMatamorosTime } from '../utils/date';
import {
  IconClock,
  IconLogOut,
  IconMap,
  IconMapPin,
  IconOperators,
  IconRadar,
  IconRoute,
  IconShield,
  IconSliders,
  IconTruck,
} from './Icons';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  section: 'operacion' | 'catalogos' | 'herramientas';
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/monitor',
    label: 'Monitoreo',
    icon: <IconRadar size={17} />,
    section: 'operacion',
    roles: ['Admin', 'Monitor'],
  },
  {
    to: '/geocercas',
    label: 'Rutas y Geocercas',
    icon: <IconMap size={17} />,
    section: 'operacion',
    roles: ['Admin', 'Monitor', 'Operator'],
  },
  {
    to: '/viajes',
    label: 'Viajes',
    icon: <IconRoute size={17} />,
    section: 'operacion',
    roles: ['Admin', 'Monitor', 'Operator'],
  },
  {
    to: '/historial',
    label: 'Historial',
    icon: <IconClock size={17} />,
    section: 'operacion',
    roles: ['Admin', 'Monitor'],
  },
  {
    to: '/catalogos/unidades',
    label: 'Unidades',
    icon: <IconTruck size={17} />,
    section: 'catalogos',
    roles: ['Admin', 'Monitor'],
  },
  {
    to: '/catalogos/operadores',
    label: 'Operadores',
    icon: <IconOperators size={17} />,
    section: 'catalogos',
    roles: ['Admin', 'Monitor'],
  },
  {
    to: '/simulador',
    label: 'Simulador de Ruta',
    icon: <IconSliders size={17} />,
    section: 'herramientas',
    roles: ['Admin', 'Operator'],
  },
];

function getRoleMeta(role: Role): { icon: ReactNode; label: string; className: string } {
  switch (role) {
    case 'Admin':
      return {
        icon: <IconShield size={13} />,
        label: 'Administrador',
        className: 'role-chip--admin',
      };
    case 'Monitor':
      return {
        icon: <IconRadar size={13} />,
        label: 'Monitoreo',
        className: 'role-chip--monitor',
      };
    case 'Operator':
      return {
        icon: <IconTruck size={13} />,
        label: 'Operador',
        className: 'role-chip--operator',
      };
  }
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [apiHealth, setApiHealth] = useState<{ ok: boolean; label: string }>(() =>
    USE_MOCKS
      ? { ok: true, label: 'Modo demostración' }
      : { ok: false, label: 'Conectando...' },
  );
  const [localClock, setLocalClock] = useState<string>(() =>
    formatMatamorosTime(new Date().toISOString()),
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setLocalClock(formatMatamorosTime(new Date().toISOString()));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (USE_MOCKS) {
      setApiHealth({ ok: true, label: 'Modo demostración' });
      return;
    }

    const controller = new AbortController();
    fetch(`${API_ORIGIN}/health`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setApiHealth({
          ok: true,
          label: 'Servicio en línea',
        });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setApiHealth({
          ok: false,
          label: 'Sin conexión',
        });
      });

    return () => controller.abort();
  }, []);

  if (!user) return null;

  const roleMeta = getRoleMeta(user.role);
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const operationItems = visibleItems.filter((item) => item.section === 'operacion');
  const catalogItems = visibleItems.filter((item) => item.section === 'catalogos');
  const toolItems = visibleItems.filter((item) => item.section === 'herramientas');

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="layout-shell">
      <aside className="sidebar" aria-label="Navegación principal">
        <div className="sidebar__brand">
          <img
            src="/axiz_logo.png"
            alt="Logotipo oficial Axiz Geo"
            className="sidebar__logo-img"
          />
          <div>
            <div className="sidebar__title">AXIZ GEO</div>
            <div className="sidebar__subtitle">Monitoreo de Transporte</div>
          </div>
        </div>

        <nav className="sidebar__nav">
          {operationItems.length > 0 && (
            <div className="nav-group">
              <div className="nav-group__title">Operación</div>
              {operationItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'nav-link--active' : ''}`
                  }
                >
                  <span className="nav-link__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          )}

          {catalogItems.length > 0 && (
            <div className="nav-group">
              <div className="nav-group__title">Catálogos</div>
              {catalogItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'nav-link--active' : ''}`
                  }
                >
                  <span className="nav-link__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          )}

          {toolItems.length > 0 && (
            <div className="nav-group">
              <div className="nav-group__title">Herramientas</div>
              {toolItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'nav-link--active' : ''}`
                  }
                >
                  <span className="nav-link__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          )}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__user-card">
            <div className="sidebar__user-header">
              <span className={`role-chip ${roleMeta.className}`}>
                {roleMeta.icon}
                <span>{roleMeta.label}</span>
              </span>
            </div>
            <div className="sidebar__user-name">{user.fullName}</div>
            <div className="sidebar__user-email">{user.email}</div>
          </div>

          <button type="button" onClick={handleLogout} className="btn btn--logout">
            <IconLogOut size={15} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <div className="layout-main">
        <header className="topbar">
          <div className="topbar__left">
            <span className="topbar__region-badge">
              <IconMapPin size={16} />
              <span>Nuevo Laredo, Tamaulipas</span>
            </span>
          </div>

          <div className="topbar__right">
            <div className="status-badge status-badge--neutral" title="Hora local Nuevo Laredo">
              <IconClock size={14} />
              <span>{localClock}</span>
            </div>

            <div
              className={`status-badge ${
                apiHealth.ok ? 'status-badge--success' : 'status-badge--warning'
              }`}
              role="status"
            >
              <span
                className={`status-dot ${apiHealth.ok ? '' : 'status-dot--ring'}`}
                aria-hidden="true"
              />
              <span>{apiHealth.label}</span>
            </div>
          </div>
        </header>

        <main className="page-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
