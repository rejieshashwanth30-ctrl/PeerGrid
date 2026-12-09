import { useEffect, useRef } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { NotificationItem } from './NotificationItem';

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useApp();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open, onClose]);

  if (!open) return null;

  const recentNotifications = notifications.slice(0, 5);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Recent notifications"
      className="absolute right-0 top-full mt-2 w-85 sm:w-96 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl overflow-hidden z-40 animate-view-in"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2">
          <span className="text-[14.5px] font-semibold text-[var(--text-primary)]">
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-[var(--accent-subtle)] border border-[var(--accent-border)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--accent)]">
              {unreadCount} new
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {recentNotifications.length > 0 ? (
        <div className="divide-y divide-[var(--border)] max-h-92 overflow-y-auto">
          {recentNotifications.map((item) => (
            <NotificationItem
              key={item.id}
              notification={item}
              onMarkRead={markNotificationRead}
              compact
              onNavigate={onClose}
            />
          ))}
        </div>
      ) : (
        <div className="px-4 py-10 text-center">
          <Bell className="h-6 w-6 text-[var(--text-muted)] mx-auto mb-2" />
          <p className="text-[14px] font-medium text-[var(--text-primary)]">
            You&apos;re all caught up.
          </p>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            New collaboration updates will appear here.
          </p>
        </div>
      )}

      <div className="px-4 py-2.5 bg-[var(--surface-subtle)] border-t border-[var(--border)] text-center">
        <Link
          to="/notifications"
          onClick={onClose}
          className="text-[13px] font-medium text-[var(--accent)] hover:underline"
        >
          View all notifications
        </Link>
      </div>
    </div>
  );
}
