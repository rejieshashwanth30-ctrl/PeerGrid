import {
  Bookmark,
  Calendar,
  Clock,
  EyeOff,
  Handshake,
  Trash2,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Opportunity } from '../../types/domain';
import { formatShortDate } from '../../utils/date';
import { Button } from '../ui/Button';
import { DepartmentBadge } from './DepartmentBadge';
import { SkillTag } from './SkillTag';

interface OpportunityDetailProps {
  opportunity: Opportunity;
  isOwner: boolean;
  isSaved: boolean;
  onContact: () => void;
  onToggleSave: () => void;
  onNotInterested?: () => void;
  onDelete?: () => void;
}

export function OpportunityDetail({
  opportunity,
  isOwner,
  isSaved,
  onContact,
  onToggleSave,
  onNotInterested,
  onDelete,
}: OpportunityDetailProps) {
  const isClosedOrExpired = opportunity.status !== 'active';
  const isInterested = opportunity.postKind === 'INTERESTED';
  const hackathonCount = opportunity.createdBy.hackathonCount ?? 0;

  return (
    <div className="space-y-5">
      <section className="surface-card p-5 sm:p-6 space-y-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${
                isInterested
                  ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                  : 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent-border)]'
              }`}
            >
              {isInterested ? 'Interested' : 'Invite'}
            </span>
            <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              {opportunity.type}
            </span>
            <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] px-2.5 py-0.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              {opportunity.lookingFor}
            </span>
            {isClosedOrExpired && (
              <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border-strong)] px-2.5 py-0.5 text-[12.5px] font-medium text-[var(--text-muted)] capitalize">
                {opportunity.status}
              </span>
            )}
          </div>

          <h1 className="page-title">{opportunity.title}</h1>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-[var(--text-secondary)] pt-1">
            <Link
              to={`/students/${opportunity.createdBy.id}`}
              className="inline-flex items-center gap-2 hover:text-[var(--accent)] transition-colors"
            >
              <UserIcon className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="font-medium text-[var(--text-primary)]">
                {opportunity.createdBy.name}
              </span>
              <span className="text-[var(--border-strong)]" aria-hidden="true">
                ·
              </span>
              <DepartmentBadge
                department={opportunity.createdBy.department}
                year={opportunity.createdBy.year}
              />
            </Link>

            {hackathonCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)]">
                <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {hackathonCount} {hackathonCount === 1 ? 'Hackathon' : 'Hackathons'}
              </span>
            )}
          </div>
        </div>

        <div className="border-t border-[var(--border)] pt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-[13.5px]">
          <div>
            <div className="text-[12px] text-[var(--text-muted)]">
              {isInterested ? 'Interested in' : 'Looking for'}
            </div>
            <div className="mt-0.5 font-medium text-[var(--text-primary)]">
              {opportunity.roleNeeded}
            </div>
          </div>

          {!isInterested && (
            <>
              <div>
                <div className="text-[12px] text-[var(--text-muted)]">Department Preference</div>
                <div className="mt-0.5 font-medium text-[var(--text-primary)]">
                  {opportunity.preferredDepartment === 'Any'
                    ? 'Open to all departments'
                    : opportunity.preferredDepartment}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[var(--text-muted)]">Year Preference</div>
                <div className="mt-0.5 font-medium text-[var(--text-primary)]">
                  {opportunity.preferredYear === 'Any'
                    ? 'Any Year'
                    : `${opportunity.preferredYear} Year`}
                </div>
              </div>
            </>
          )}

          <div>
            <div className="text-[12px] text-[var(--text-muted)]">Timeline &amp; Expiry</div>
            <div className="mt-0.5 font-medium text-[var(--text-primary)] flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                {opportunity.availability}
              </span>
              <span className="text-[var(--border-strong)]">·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                {formatShortDate(opportunity.expiresAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-[var(--border)] pt-5 space-y-2.5">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            {isInterested ? 'Introduction & Goal' : 'Description'}
          </h2>
          <p className="text-[14.5px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
            {opportunity.description}
          </p>
        </div>

        {opportunity.pastExperience && (
          <div className="border-t border-[var(--border)] pt-5 space-y-2">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Past Experience
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
              {opportunity.pastExperience}
            </p>
          </div>
        )}

        <div className="border-t border-[var(--border)] pt-5 space-y-2.5">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            {isInterested ? 'Skills' : 'Required Skills'}
          </h2>
          <div className="flex flex-wrap gap-2">
            {opportunity.skills.map((skill) => (
              <SkillTag key={skill} label={skill} variant="accent" />
            ))}
          </div>
        </div>

        <div className="border-t border-[var(--border)] pt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {!isOwner && (
              <Button
                variant="primary"
                size="md"
                onClick={onContact}
                disabled={isClosedOrExpired}
                leftIcon={<Handshake className="h-4 w-4" />}
              >
                Connect
              </Button>
            )}
            {isOwner && (
              <>
                <Link to={`/opportunities/${opportunity.id}/edit`}>
                  <Button variant="primary" size="md">
                    Edit Post
                  </Button>
                </Link>
                {onDelete && (
                  <Button
                    variant="danger"
                    size="md"
                    onClick={onDelete}
                    leftIcon={<Trash2 className="h-4 w-4" />}
                  >
                    Delete
                  </Button>
                )}
              </>
            )}
            <Button
              variant="secondary"
              size="md"
              onClick={onToggleSave}
              leftIcon={
                <Bookmark
                  className={`h-4 w-4 ${
                    isSaved ? 'fill-[var(--text-primary)] text-[var(--text-primary)]' : ''
                  }`}
                />
              }
            >
              {isSaved ? 'Saved' : 'Save'}
            </Button>
          </div>

          {!isOwner && onNotInterested && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onNotInterested}
              leftIcon={<EyeOff className="h-4 w-4" />}
            >
              Not Interested
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
