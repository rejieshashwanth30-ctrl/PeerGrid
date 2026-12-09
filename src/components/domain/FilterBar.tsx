import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Button } from '../ui/Button';

interface FilterBarProps {
  children: React.ReactNode;
  activeFilterCount: number;
  onReset: () => void;
  onOpenMobileDrawer: () => void;
  rightSlot?: React.ReactNode;
}

export function FilterBar({
  children,
  activeFilterCount,
  onReset,
  onOpenMobileDrawer,
  rightSlot,
}: FilterBarProps) {
  return (
    <div className="space-y-3">
      {/* Mobile trigger row */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenMobileDrawer}
          leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
        >
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </Button>
        <div className="flex items-center gap-2">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-1 cursor-pointer"
            >
              Reset
            </button>
          )}
          {rightSlot}
        </div>
      </div>

      {/* Desktop filter row */}
      <div className="hidden md:flex flex-wrap items-end gap-3 surface-card p-3.5">
        <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3 min-w-0">
          {children}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {rightSlot}
          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Reset
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
