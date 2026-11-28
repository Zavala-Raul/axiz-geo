import type { TripStatus } from '../../../shared/types/api';

const STATUS_META: Record<
  TripStatus,
  { icon: string; label: string; className: string }
> = {
  Scheduled: {
    icon: '🗓️',
    label: 'Programado (Scheduled)',
    className: 'status-badge--sand',
  },
  InProgress: {
    icon: '🟢',
    label: 'En Curso (InProgress)',
    className: 'status-badge--success',
  },
  Completed: {
    icon: '🏁',
    label: 'Completado (Completed)',
    className: 'status-badge--navy',
  },
  Cancelled: {
    icon: '🚫',
    label: 'Cancelado (Cancelled)',
    className: 'status-badge--danger',
  },
};

export function TripStatusBadge({ status }: { status: TripStatus }) {
  const meta = STATUS_META[status];
  return (
    <span className={`status-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.icon}</span>
      <span>{meta.label}</span>
    </span>
  );
}
