import { Link } from 'react-router-dom';
import type { Student } from '../../types/domain';
import { Button } from '../ui/Button';
import { AvailabilityBadge } from './AvailabilityBadge';
import { DepartmentBadge } from './DepartmentBadge';
import { SkillTag } from './SkillTag';

interface StudentCardProps {
  student: Student;
}

export function StudentCard({ student }: StudentCardProps) {
  const visibleSkills = student.skills.slice(0, 4);
  const extraSkillsCount = student.skills.length - visibleSkills.length;

  return (
    <article className="surface-card-interactive p-4 flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)] truncate">
              {student.name}
            </h3>
            <div className="mt-0.5">
              <DepartmentBadge department={student.department} year={student.year} />
            </div>
          </div>
          <div className="shrink-0">
            <AvailabilityBadge status={student.availability} />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visibleSkills.map((skill) => (
            <SkillTag key={skill} label={skill} />
          ))}
          {extraSkillsCount > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 text-[12px] text-[var(--text-muted)]">
              +{extraSkillsCount}
            </span>
          )}
        </div>

        {student.interestedIn.length > 0 && (
          <div className="text-[12.5px] text-[var(--text-muted)]">
            <span>Interested in: </span>
            <span className="text-[var(--text-secondary)] font-medium">
              {student.interestedIn.join(' · ')}
            </span>
          </div>
        )}
      </div>

      <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-end">
        <Link to={`/students/${student.id}`} className="w-full sm:w-auto">
          <Button variant="secondary" size="sm" fullWidth>
            View Profile
          </Button>
        </Link>
      </div>
    </article>
  );
}
