import type { AvailabilityStatus } from '../../types/domain';

interface AvailabilityBadgeProps {
  status: AvailabilityStatus;
  suffix?: string;
}

const STATUS_STYLE: Record<
  AvailabilityStatus,
  { container: string; dot: string; label: string }
> = {
  Available: {
    container:
      'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]',
    dot: 'bg-[var(--success-dot)]',
    label: 'Available',
  },
  Limited: {
    container:
      'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]',
    dot: 'bg-[var(--warning-dot)]',
    label: 'Limited',
  },
  'Not Available': {
    container:
      'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border)]',
    dot: 'bg-[var(--text-muted)]',
    label: 'Not Available',
  },
};

export function AvailabilityBadge({ status, suffix }: AvailabilityBadgeProps) {
  const style = STATUS_STYLE[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-tight ${style.container}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      <span>{suffix ? `${style.label} ${suffix}` : style.label}</span>
    </span>
  );
}
