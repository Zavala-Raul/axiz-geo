import type { LiveStatus } from '../../../shared/types/api';

export type StatusDotShape = 'circle' | 'square' | 'ring';

export const LIVE_STATUS_META: Record<
  LiveStatus,
  {
    dotShape: StatusDotShape;
    shortLabel: string;
    fullLabel: string;
    className: string;
    markerColor: string;
  }
> = {
  OnRoute: {
    dotShape: 'circle',
    shortLabel: 'EN RUTA',
    fullLabel: 'En ruta',
    className: 'status-badge--success',
    markerColor: '#1B8A5A',
  },
  Stopped: {
    dotShape: 'ring',
    shortLabel: 'DETENIDA',
    fullLabel: 'Detenida',
    className: 'status-badge--warning',
    markerColor: '#D97706',
  },
  Deviated: {
    dotShape: 'square',
    shortLabel: 'DESVÍO',
    fullLabel: 'Fuera de ruta',
    className: 'status-badge--danger',
    markerColor: '#DC2626',
  },
  NoSignal: {
    dotShape: 'ring',
    shortLabel: 'SIN SEÑAL',
    fullLabel: 'Sin señal',
    className: 'status-badge--neutral',
    markerColor: '#4B5563',
  },
  Idle: {
    dotShape: 'circle',
    shortLabel: 'EN PATIO',
    fullLabel: 'En patio',
    className: 'status-badge--sand',
    markerColor: '#213D71',
  },
};

export function getLiveStatusMeta(status: LiveStatus) {
  return LIVE_STATUS_META[status];
}
