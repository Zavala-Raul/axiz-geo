import type { TripStatus } from '../../../shared/types/api';

const STATUS_META: Record<
  TripStatus,
  { dotClass: string; label: string; className: string }
> = {
  Scheduled: {
    dotClass: 'status-dot status-dot--ring',
    label: 'Programado',
    className: 'status-badge--sand',
  },
  InProgress: {
    dotClass: 'status-dot',
    label: 'En curso',
    className: 'status-badge--success',
  },
  Completed: {
    dotClass: 'status-dot',
    label: 'Completado',
    className: 'status-badge--navy',
  },
  Cancelled: {
    dotClass: 'status-dot status-dot--square',
    label: 'Cancelado',
    className: 'status-badge--danger',
  },
};

export function TripStatusBadge({ status }: { status: TripStatus }) {
  const meta = STATUS_META[status];
  return (
    <span className={`status-badge ${meta.className}`}>
      <span className={meta.dotClass} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
