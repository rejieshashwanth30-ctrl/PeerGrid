import { X } from 'lucide-react';

interface SkillTagProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  variant?: 'neutral' | 'accent';
}

export function SkillTag({
  label,
  selected = false,
  onClick,
  onRemove,
  variant = 'neutral',
}: SkillTagProps) {
  const baseClasses =
    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-medium transition-colors duration-150';

  const variantClasses = selected
    ? 'bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent-border)]'
    : variant === 'accent'
      ? 'bg-[var(--surface-secondary)] text-[var(--text-primary)] border border-[var(--border)]'
      : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border)]';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        className={`${baseClasses} ${variantClasses} hover:border-[var(--border-strong)] cursor-pointer`}
      >
        <span>{label}</span>
      </button>
    );
  }

  return (
    <span className={`${baseClasses} ${variantClasses}`}>
      <span>{label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="ml-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
