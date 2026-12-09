import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '../ui/Button';

interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  onReset: () => void;
  title?: string;
  children: React.ReactNode;
}

export function FilterDrawer({
  open,
  onClose,
  onReset,
  title = 'Filter results',
  children,
}: FilterDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = originalOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 md:hidden flex items-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full bg-[var(--surface)] rounded-t-2xl border-t border-[var(--border)] shadow-xl pb-safe animate-view-in">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--border)]">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 max-h-[68dvh] overflow-y-auto">{children}</div>

        <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--surface-subtle)] flex items-center gap-2.5">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              onReset();
              onClose();
            }}
          >
            Reset
          </Button>
          <Button variant="primary" fullWidth onClick={onClose}>
            Apply Filters
          </Button>
        </div>
      </div>
    </div>
  );
}
