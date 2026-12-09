import type { DepartmentCode, YearOfStudy } from '../../types/domain';

interface DepartmentBadgeProps {
  department: DepartmentCode | 'Any';
  year?: YearOfStudy | 'Any';
}

export function DepartmentBadge({ department, year }: DepartmentBadgeProps) {
  const yearLabel = year && year !== 'Any' ? `${year} Year` : year === 'Any' ? 'Any Year' : undefined;

  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)]">
      <span>{department === 'Any' ? 'Any Dept' : department}</span>
      {yearLabel && (
        <>
          <span className="text-[var(--border-strong)]" aria-hidden="true">
            •
          </span>
          <span>{yearLabel}</span>
        </>
      )}
    </span>
  );
}
