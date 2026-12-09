import { useMemo } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { NotificationItem } from '../components/domain/NotificationItem';
import { WebPushPrompt } from '../components/domain/WebPushPrompt';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { NotificationListSkeleton } from '../components/ui/Skeleton';
import { useApp } from '../context/AppContext';
import { isToday } from '../utils/date';

export function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    isLoadingData,
    dataError,
    refreshData,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  const { todayItems, olderItems } = useMemo(() => {
    const today = [];
    const older = [];
    for (const item of notifications) {
      if (isToday(item.createdAt)) {
        today.push(item);
      } else {
        older.push(item);
      }
    }
    return { todayItems: today, olderItems: older };
  }, [notifications]);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="mt-1 text-[14.5px] text-[var(--text-secondary)]">
            Updates on matching opportunities and collaboration requests.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={markAllNotificationsRead}
            leftIcon={<CheckCheck className="h-4 w-4" />}
          >
            Mark all as read
          </Button>
        )}
      </header>

      <WebPushPrompt />

      {isLoadingData && notifications.length === 0 ? (
        <NotificationListSkeleton />
      ) : dataError && notifications.length === 0 ? (
        <ErrorState onRetry={refreshData} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="You're all caught up."
          description="New matching opportunities and collaboration interest will appear here."
        />
      ) : (
        <div className="space-y-5">
          {todayItems.length > 0 && (
            <section aria-labelledby="notif-today" className="space-y-2.5">
              <h2
                id="notif-today"
                className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Today
              </h2>
              <div className="surface-card overflow-hidden divide-y divide-[var(--border)]">
                {todayItems.map((item) => (
                  <NotificationItem
                    key={item.id}
                    notification={item}
                    onMarkRead={markNotificationRead}
                  />
                ))}
              </div>
            </section>
          )}

          {olderItems.length > 0 && (
            <section aria-labelledby="notif-older" className="space-y-2.5">
              <h2
                id="notif-older"
                className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Older
              </h2>
              <div className="surface-card overflow-hidden divide-y divide-[var(--border)]">
                {olderItems.map((item) => (
                  <NotificationItem
                    key={item.id}
                    notification={item}
                    onMarkRead={markNotificationRead}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
