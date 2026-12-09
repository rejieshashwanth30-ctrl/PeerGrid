import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftAdornment?: React.ReactNode;
}

export function Input({
  label,
  hint,
  error,
  leftAdornment,
  id,
  className = '',
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[13.5px] font-medium text-[var(--text-primary)] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftAdornment && (
          <span className="pointer-events-none absolute left-3 text-[var(--text-muted)] flex items-center">
            {leftAdornment}
          </span>
        )}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
          className={`w-full h-10 rounded-lg border bg-[var(--surface)] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 ${
            leftAdornment ? 'pl-9.5 pr-3' : 'px-3'
          } ${
            error
              ? 'border-[var(--danger)] focus:border-[var(--danger)]'
              : 'border-[var(--border-strong)] hover:border-[var(--text-muted)] focus:border-[var(--accent)]'
          } disabled:bg-[var(--surface-secondary)] disabled:text-[var(--text-muted)] ${className}`}
          {...rest}
        />
      </div>
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-[12.5px] text-[var(--danger)]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-[12.5px] text-[var(--text-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
}
