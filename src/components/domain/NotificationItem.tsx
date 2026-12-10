import React from 'react';
import {
  Archive,
  Bell,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  Rocket,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { NotificationItemData, NotificationType } from '../../types/domain';
import { formatRelativeTime } from '../../utils/date';

interface NotificationItemProps {
  notification: NotificationItemData;
  onMarkRead: (id: string) => void;
  compact?: boolean;
  onNavigate?: () => void;
}

const ICON_BY_TYPE: Record<
  NotificationType,
  { icon: React.ComponentType<{ className?: string }>; bg: string; color: string }
> = {
  new_matching_opportunity: {
    icon: Sparkles,
    bg: 'bg-[var(--accent-subtle)]',
    color: 'text-[var(--accent)]',
  },
  interested_match: {
    icon: UserCheck,
    bg: 'bg-[var(--accent-subtle)]',
    color: 'text-[var(--accent)]',
  },
  opportunity_interest: {
    icon: UserCheck,
    bg: 'bg-[var(--success-bg)]',
    color: 'text-[var(--success)]',
  },
  contact_request: {
    icon: Mail,
    bg: 'bg-[var(--accent-subtle)]',
    color: 'text-[var(--accent)]',
  },
  opportunity_expiring_soon: {
    icon: Clock,
    bg: 'bg-[var(--warning-bg)]',
    color: 'text-[var(--warning)]',
  },
  opportunity_closed: {
    icon: Archive,
    bg: 'bg-[var(--surface-secondary)]',
    color: 'text-[var(--text-secondary)]',
  },
  system_notification: {
    icon: Info,
    bg: 'bg-[var(--surface-secondary)]',
    color: 'text-[var(--text-secondary)]',
  },
  TEAM_CREATED: {
    icon: Rocket,
    bg: 'bg-[var(--accent-subtle)]',
    color: 'text-[var(--accent)]',
  },
  TEAM_JOIN_REQUEST: {
    icon: Users,
    bg: 'bg-[var(--accent-subtle)]',
    color: 'text-[var(--accent)]',
  },
  TEAM_REQUEST_ACCEPTED: {
    icon: CheckCircle2,
    bg: 'bg-[var(--success-bg)]',
    color: 'text-[var(--success)]',
  },
  TEAM_REQUEST_REJECTED: {
    icon: XCircle,
    bg: 'bg-[var(--surface-secondary)]',
    color: 'text-[var(--text-secondary)]',
  },
  TEAM_FULL: {
    icon: Users,
    bg: 'bg-[var(--warning-bg)]',
    color: 'text-[var(--warning)]',
  },
  TEAM_CLOSED: {
    icon: Archive,
    bg: 'bg-[var(--surface-secondary)]',
    color: 'text-[var(--text-secondary)]',
  },
};

export function NotificationItem({
  notification,
  onMarkRead,
  compact = false,
  onNavigate,
}: NotificationItemProps) {
  const navigate = useNavigate();
  const meta = ICON_BY_TYPE[notification.type] ?? {
    icon: Bell,
    bg: 'bg-[var(--surface-secondary)]',
    color: 'text-[var(--text-secondary)]',
  };
  const Icon = meta.icon;

  const handleOpen = () => {
    if (!notification.read) {
      onMarkRead(notification.id);
    }
    if (notification.actionUrl) {
      navigate(notification.actionUrl);
    }
    onNavigate?.();
  };

  return (
    <div
      className={`flex items-start gap-3 transition-colors ${
        compact ? 'px-4 py-3' : 'px-4 sm:px-5 py-4'
      } ${!notification.read ? 'bg-[var(--accent-subtle)]' : 'bg-[var(--surface)]'} hover:bg-[var(--surface-secondary)]`}
    >
      <div
        className={`h-8.5 w-8.5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.bg} ${meta.color}`}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </div>

      <div className="flex-1 min-w-0">
        <button
          type="button"
          onClick={handleOpen}
          className="text-left w-full cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[14px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
              {notification.title}
            </p>
            {!notification.read && (
              <span
                className="h-2 w-2 rounded-full bg-[var(--accent)] shrink-0 mt-1.5"
                aria-label="Unread"
              />
            )}
          </div>
          <p className="mt-0.5 text-[13.5px] text-[var(--text-secondary)] leading-snug">
            {notification.message}
          </p>
          <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">
            {formatRelativeTime(notification.createdAt)}
          </p>
        </button>
      </div>

      {!notification.read && !compact && (
        <button
          type="button"
          onClick={() => onMarkRead(notification.id)}
          className="shrink-0 text-[12.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1 rounded hover:bg-[var(--surface-secondary)] cursor-pointer"
        >
          Mark read
        </button>
      )}
    </div>
  );
}
