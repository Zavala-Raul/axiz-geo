import type { AlertSeverity, AlertStatus, AlertType, LiveStatus } from '../../../shared/types/api';
import { LIVE_STATUS_META } from '../utils/liveStatusMeta';

export function LiveStatusBadge({
  status,
  compact = false,
}: {
  status: LiveStatus;
  compact?: boolean;
}) {
  const meta = LIVE_STATUS_META[status];
  return (
    <span className={`status-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.icon}</span>
      <span>{compact ? meta.shortLabel : meta.fullLabel}</span>
    </span>
  );
}

const ALERT_TYPE_META: Record<AlertType, { icon: string; label: string }> = {
  Deviation: { icon: '🚨', label: 'Desvío de ruta' },
  RestrictedZone: { icon: '⛔', label: 'Zona restringida' },
  NoSignal: { icon: '📵', label: 'Pérdida de señal' },
  UnplannedStop: { icon: '⏸️', label: 'Parada no programada' },
};

const ALERT_STATUS_META: Record<AlertStatus, { icon: string; label: string; className: string }> = {
  New: { icon: '🔴', label: 'Nueva', className: 'status-badge--danger' },
  InReview: { icon: '🟡', label: 'En revisión', className: 'status-badge--warning' },
  Resolved: { icon: '🟢', label: 'Resuelta', className: 'status-badge--success' },
  Dismissed: { icon: '⚪', label: 'Falsa alarma', className: 'status-badge--neutral' },
};

const ALERT_SEVERITY_META: Record<AlertSeverity, { label: string; className: string }> = {
  High: { label: 'Alta', className: 'status-badge--danger' },
  Medium: { label: 'Media', className: 'status-badge--warning' },
  Low: { label: 'Baja', className: 'status-badge--sand' },
};

export function AlertTypeLabel({ type }: { type: AlertType }) {
  const meta = ALERT_TYPE_META[type];
  return (
    <span>
      <span aria-hidden="true">{meta.icon}</span> {meta.label}
    </span>
  );
}

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  const meta = ALERT_STATUS_META[status];
  return (
    <span className={`status-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.icon}</span>
      <span>{meta.label}</span>
    </span>
  );
}

export function AlertSeverityBadge({ severity }: { severity: AlertSeverity }) {
  const meta = ALERT_SEVERITY_META[severity];
  return <span className={`status-badge ${meta.className}`}>Severidad {meta.label}</span>;
}
