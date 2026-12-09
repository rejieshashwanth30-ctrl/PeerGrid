import { BellRing } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';

export function WebPushPrompt() {
  const { pushPermission, pushBannerDismissed, requestWebPushPermission, dismissPushBanner } =
    useApp();

  if (pushBannerDismissed || pushPermission === 'granted' || pushPermission === 'unsupported') {
    return null;
  }

  return (
    <div
      className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 bg-[var(--surface-subtle)]"
      role="region"
      aria-label="Notification permission"
    >
      <div className="flex items-start sm:items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-[var(--accent-subtle)] border border-[var(--accent-border)] text-[var(--accent)] flex items-center justify-center shrink-0">
          <BellRing className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-[14px] font-medium text-[var(--text-primary)]">
            Stay updated on new opportunities.
          </p>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            {pushPermission === 'denied'
              ? 'Browser alerts are currently blocked. In-app notifications will continue working normally.'
              : 'Get notified in your browser when matching students or projects appear.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <Button variant="ghost" size="sm" onClick={dismissPushBanner}>
          Not Now
        </Button>
        {pushPermission !== 'denied' && (
          <Button variant="secondary" size="sm" onClick={requestWebPushPermission}>
            Enable Notifications
          </Button>
        )}
      </div>
    </div>
  );
}
