import type { AlertSeverity, AlertStatus, AlertType, LiveStatus } from '../../../shared/types/api';
import { LIVE_STATUS_META, type StatusDotShape } from '../utils/liveStatusMeta';

function dotClassForShape(shape: StatusDotShape): string {
  if (shape === 'square') return 'status-dot status-dot--square';
  if (shape === 'ring') return 'status-dot status-dot--ring';
  return 'status-dot';
}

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
      <span className={dotClassForShape(meta.dotShape)} aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.fullLabel}</span>
    </span>
  );
}

const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  Deviation: 'Desvío de ruta',
  RestrictedZone: 'Zona restringida',
  NoSignal: 'Pérdida de señal',
  UnplannedStop: 'Parada no programada',
};

const ALERT_STATUS_META: Record<
  AlertStatus,
  { dotShape: StatusDotShape; label: string; className: string }
> = {
  New: { dotShape: 'square', label: 'Nueva', className: 'status-badge--danger' },
  InReview: { dotShape: 'ring', label: 'En revisión', className: 'status-badge--warning' },
  Resolved: { dotShape: 'circle', label: 'Resuelta', className: 'status-badge--success' },
  Dismissed: { dotShape: 'ring', label: 'Falsa alarma', className: 'status-badge--neutral' },
};

const ALERT_SEVERITY_META: Record<AlertSeverity, { label: string; className: string }> = {
  High: { label: 'Alta', className: 'status-badge--danger' },
  Medium: { label: 'Media', className: 'status-badge--warning' },
  Low: { label: 'Baja', className: 'status-badge--sand' },
};

export function AlertTypeLabel({ type }: { type: AlertType }) {
  return <span className="status-badge status-badge--navy">{ALERT_TYPE_LABELS[type]}</span>;
}

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  const meta = ALERT_STATUS_META[status];
  return (
    <span className={`status-badge ${meta.className}`}>
      <span className={dotClassForShape(meta.dotShape)} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function AlertSeverityBadge({ severity }: { severity: AlertSeverity }) {
  const meta = ALERT_SEVERITY_META[severity];
  return <span className={`status-badge ${meta.className}`}>Severidad {meta.label}</span>;
}
