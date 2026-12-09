import { AlertCircle } from 'lucide-react';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title = 'Something went wrong.',
  description = "We couldn't load this right now. Please try again.",
  onRetry,
  retryLabel = 'Try Again',
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="surface-card px-6 py-10 text-center flex flex-col items-center justify-center"
    >
      <div className="h-10 w-10 rounded-full bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] flex items-center justify-center mb-3">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{title}</h2>
      <p className="mt-1.5 text-[14px] text-[var(--text-secondary)] max-w-sm leading-relaxed">
        {description}
      </p>
      {onRetry && (
        <div className="mt-5">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
