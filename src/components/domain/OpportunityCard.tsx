import { Calendar, Clock, Trophy, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Opportunity } from '../../types/domain';
import { formatShortDate } from '../../utils/date';
import { Button } from '../ui/Button';
import { DepartmentBadge } from './DepartmentBadge';
import { SkillTag } from './SkillTag';

interface OpportunityCardProps {
  opportunity: Opportunity;
  compact?: boolean;
  actionLabel?: string;
}

export function OpportunityCard({
  opportunity,
  compact = false,
  actionLabel = 'View',
}: OpportunityCardProps) {
  const isInterested = opportunity.postKind === 'INTERESTED';
  const visibleSkills = opportunity.skills.slice(0, compact ? 3 : 4);
  const extraSkills = opportunity.skills.length - visibleSkills.length;
  const hackathonCount = opportunity.createdBy.hackathonCount ?? 0;

  return (
    <article className="surface-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3.5 h-full">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
              isInterested
                ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                : 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent-border)]'
            }`}
          >
            {isInterested ? 'Interested' : 'Invite'}
          </span>
          <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
            {opportunity.type}
          </span>
          <DepartmentBadge
            department={opportunity.createdBy.department}
            year={opportunity.createdBy.year}
          />
        </div>

        <h3 className="text-[16px] font-semibold text-[var(--text-primary)] leading-snug">
          <Link
            to={`/opportunities/${opportunity.id}`}
            className="hover:text-[var(--accent)] transition-colors"
          >
            {opportunity.title}
          </Link>
        </h3>

        <div className="text-[13.5px]">
          <span className="text-[var(--text-muted)]">
            {isInterested ? 'Open to: ' : 'Looking for: '}
          </span>
          <span className="font-medium text-[var(--text-primary)]">{opportunity.roleNeeded}</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visibleSkills.map((skill) => (
            <SkillTag key={skill} label={skill} />
          ))}
          {extraSkills > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 text-[12px] text-[var(--text-muted)]">
              +{extraSkills}
            </span>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            {opportunity.availability}
          </span>
          {isInterested ? (
            hackathonCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] font-medium">
                <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {hackathonCount} {hackathonCount === 1 ? 'Hackathon' : 'Hackathons'}
              </span>
            ) : (
              <span>{opportunity.createdBy.name}</span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              {opportunity.positionsAvailable} open
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            {isInterested
              ? `Until ${formatShortDate(opportunity.expiresAt)}`
              : `Expires ${formatShortDate(opportunity.expiresAt)}`}
          </span>
        </div>

        <Link to={`/opportunities/${opportunity.id}`} className="w-full sm:w-auto">
          <Button variant="secondary" size="sm" fullWidth>
            {actionLabel}
          </Button>
        </Link>
      </div>
    </article>
  );
}
