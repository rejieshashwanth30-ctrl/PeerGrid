import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <div className="surface-card px-6 py-12 text-center flex flex-col items-center justify-center">
      {icon && (
        <div className="h-11 w-11 rounded-full bg-[var(--surface-secondary)] text-[var(--text-muted)] flex items-center justify-center mb-3.5">
          {icon}
        </div>
      )}
      <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 text-[14px] text-[var(--text-secondary)] max-w-sm leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="secondary" size="sm" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
