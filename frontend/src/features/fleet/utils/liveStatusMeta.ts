import type { LiveStatus } from '../../../shared/types/api';

export const LIVE_STATUS_META: Record<
  LiveStatus,
  { icon: string; shortLabel: string; fullLabel: string; className: string; markerColor: string }
> = {
  OnRoute: {
    icon: '🟢',
    shortLabel: 'EN RUTA',
    fullLabel: 'En Ruta (OnRoute)',
    className: 'status-badge--success',
    markerColor: '#1B8A5A',
  },
  Stopped: {
    icon: '⏸️',
    shortLabel: 'DETENIDA',
    fullLabel: 'Detenida (Stopped)',
    className: 'status-badge--warning',
    markerColor: '#D97706',
  },
  Deviated: {
    icon: '🚨',
    shortLabel: 'DESVÍO',
    fullLabel: 'Fuera de Corredor (Deviated)',
    className: 'status-badge--danger',
    markerColor: '#DC2626',
  },
  NoSignal: {
    icon: '📵',
    shortLabel: 'SIN SEÑAL',
    fullLabel: 'Sin Señal >3m (NoSignal)',
    className: 'status-badge--neutral',
    markerColor: '#4B5563',
  },
  Idle: {
    icon: '🅿️',
    shortLabel: 'EN PATIO',
    fullLabel: 'En Patio / Sin Viaje (Idle)',
    className: 'status-badge--sand',
    markerColor: '#213D71',
  },
};

export function getLiveStatusMeta(status: LiveStatus) {
  return LIVE_STATUS_META[status];
}
