import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
}

export function Select({
  label,
  hint,
  error,
  options,
  id,
  className = '',
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-[13.5px] font-medium text-[var(--text-primary)] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={Boolean(error)}
          className={`w-full h-10 appearance-none rounded-lg border bg-[var(--surface)] pl-3 pr-9 text-[14px] text-[var(--text-primary)] transition-colors duration-150 cursor-pointer ${
            error
              ? 'border-[var(--danger)] focus:border-[var(--danger)]'
              : 'border-[var(--border-strong)] hover:border-[var(--text-muted)] focus:border-[var(--accent)]'
          } disabled:bg-[var(--surface-secondary)] disabled:text-[var(--text-muted)] ${className}`}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
          aria-hidden="true"
        />
      </div>
      {error && <p className="mt-1.5 text-[12.5px] text-[var(--danger)]">{error}</p>}
      {!error && hint && <p className="mt-1.5 text-[12.5px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
}
