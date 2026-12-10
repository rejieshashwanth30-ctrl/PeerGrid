import { Calendar, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Team, TeamStatus } from '../../types/domain';
import { formatShortDate } from '../../utils/date';
import { Button } from '../ui/Button';
import { DepartmentBadge } from './DepartmentBadge';

interface TeamCardProps {
  team: Team;
  isMine?: boolean;
}

const STATUS_BADGE: Record<TeamStatus, { label: string; classes: string }> = {
  OPEN: {
    label: 'Open',
    classes: 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]',
  },
  FULL: {
    label: 'Full',
    classes: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-strong)]',
  },
  DRAFT: {
    label: 'Draft',
    classes: 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]',
  },
  CLOSED: {
    label: 'Closed',
    classes: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border)]',
  },
};

export function TeamCard({ team, isMine = false }: TeamCardProps) {
  const statusMeta = STATUS_BADGE[team.status];
  const progressPct =
    team.totalRequired > 0
      ? Math.min(100, Math.round((team.totalFilled / team.totalRequired) * 100))
      : 0;
  const visibleRoles = team.roles.slice(0, 4);
  const extraRoles = team.roles.length - visibleRoles.length;

  return (
    <article className="surface-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3.5 h-full">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${statusMeta.classes}`}
            >
              {statusMeta.label}
            </span>
            <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
              {team.category}
            </span>
            {team.myJoinRequest?.status === 'PENDING' && (
              <span className="inline-flex items-center rounded-full bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] px-2.5 py-0.5 text-[11.5px] font-medium">
                Requested
              </span>
            )}
            {team.amIMember && !isMine && (
              <span className="inline-flex items-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent-border)] px-2.5 py-0.5 text-[11.5px] font-medium">
                Member
              </span>
            )}
          </div>

          {typeof team.pendingRequestsCount === 'number' && team.pendingRequestsCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-[var(--accent)] text-white px-2 py-0.5 text-[11px] font-semibold">
              {team.pendingRequestsCount} pending
            </span>
          )}
        </div>

        <div>
          <h3 className="text-[16px] font-semibold text-[var(--text-primary)] leading-snug">
            <Link to={`/teams/${team.id}`} className="hover:text-[var(--accent)] transition-colors">
              {team.name}
            </Link>
          </h3>
          <p className="mt-1 text-[13.5px] text-[var(--text-secondary)] line-clamp-2">
            {team.building}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="text-[12px] font-medium text-[var(--text-muted)]">Looking for</div>
          <div className="flex flex-wrap gap-1.5">
            {visibleRoles.map((role) => (
              <span
                key={role.id}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${
                  role.openCount === 0
                    ? 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--text-muted)] line-through'
                    : 'bg-[var(--surface-secondary)] border-[var(--border)] text-[var(--text-primary)]'
                }`}
              >
                <span>{role.name}</span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="tabular-nums">
                  {role.filledCount}/{role.requiredCount}
                </span>
              </span>
            ))}
            {extraRoles > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 text-[12px] text-[var(--text-muted)]">
                +{extraRoles}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-[var(--border)] space-y-3">
        {/* Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] tabular-nums">
              <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              {team.totalFilled} / {team.totalRequired} members
            </span>
            <span className="text-[12px] text-[var(--text-muted)]">
              {team.status === 'OPEN'
                ? 'Open for members'
                : team.status === 'FULL'
                  ? 'Team Full'
                  : team.status === 'DRAFT'
                    ? 'Not published'
                    : 'Closed'}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)] min-w-0">
            <DepartmentBadge
              department={team.creator.department}
              year={team.creator.year}
            />
            {team.deadline && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {formatShortDate(team.deadline)}
              </span>
            )}
          </div>

          <Link to={`/teams/${team.id}`} className="w-full sm:w-auto">
            <Button variant="secondary" size="sm" fullWidth>
              {isMine ? 'Manage Team' : 'View Team'}
            </Button>
          </Link>
        </div>
      </div>
    </article>
  );
}
