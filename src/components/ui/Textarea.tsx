import React, { useId } from 'react';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  showCount?: boolean;
}

export function Textarea({
  label,
  hint,
  error,
  showCount = false,
  maxLength,
  value,
  id,
  className = '',
  rows = 4,
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const currentLength = typeof value === 'string' ? value.length : 0;

  return (
    <div className="w-full">
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor={textareaId}
            className="block text-[13.5px] font-medium text-[var(--text-primary)]"
          >
            {label}
          </label>
          {showCount && maxLength && (
            <span className="text-[12px] text-[var(--text-muted)]">
              {currentLength}/{maxLength}
            </span>
          )}
        </div>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        maxLength={maxLength}
        value={value}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 resize-y ${
          error
            ? 'border-[var(--danger)] focus:border-[var(--danger)]'
            : 'border-[var(--border-strong)] hover:border-[var(--text-muted)] focus:border-[var(--accent)]'
        } ${className}`}
        {...rest}
      />
      {error && <p className="mt-1.5 text-[12.5px] text-[var(--danger)]">{error}</p>}
      {!error && hint && <p className="mt-1.5 text-[12.5px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
}
