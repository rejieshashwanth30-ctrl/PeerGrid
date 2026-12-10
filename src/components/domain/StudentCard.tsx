import { Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Student } from '../../types/domain';
import { Button } from '../ui/Button';
import { AvailabilityBadge } from './AvailabilityBadge';
import { DepartmentBadge } from './DepartmentBadge';
import { SkillTag } from './SkillTag';

interface StudentCardProps {
  student: Student;
  onConnect?: (student: Student) => void;
}

export function StudentCard({ student, onConnect }: StudentCardProps) {
  const visibleSkills = student.skills.slice(0, 4);
  const extraSkillsCount = student.skills.length - visibleSkills.length;
  const hackathonCount = student.hackathonExperience?.participated
    ? student.hackathonExperience.count
    : 0;

  return (
    <article className="surface-card-interactive p-4 flex flex-col justify-between gap-3">
      <div className="space-y-2.5">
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

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
          {hackathonCount > 0 && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
              <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              {hackathonCount} {hackathonCount === 1 ? 'Hackathon' : 'Hackathons'}
            </span>
          )}
          {student.interestedIn.length > 0 && (
            <span className="truncate">
              <span className="text-[var(--text-muted)]">Into: </span>
              <span className="text-[var(--text-secondary)] font-medium">
                {student.interestedIn.slice(0, 3).join(' · ')}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="pt-2.5 border-t border-[var(--border)] flex items-center gap-2">
        <Link to={`/students/${student.id}`} className="flex-1">
          <Button variant="secondary" size="sm" fullWidth>
            View Profile
          </Button>
        </Link>
        {onConnect && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onConnect(student)}
          >
            Connect
          </Button>
        )}
      </div>
    </article>
  );
}
