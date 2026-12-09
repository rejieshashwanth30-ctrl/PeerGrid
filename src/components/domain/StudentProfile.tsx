import { Lock, Mail, Phone, Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Student } from '../../types/domain';
import { Button } from '../ui/Button';
import { AvailabilityBadge } from './AvailabilityBadge';
import { DepartmentBadge } from './DepartmentBadge';
import { SkillTag } from './SkillTag';

interface StudentProfileProps {
  student: Student;
  isOwnProfile?: boolean;
  onContact?: () => void;
}

export function StudentProfile({
  student,
  isOwnProfile = false,
  onContact,
}: StudentProfileProps) {
  const canSeeEmail = student.contactPreferences.showEmail && Boolean(student.email);
  const canSeePhone = student.contactPreferences.showPhone && Boolean(student.phone);

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="page-title">{student.name}</h1>
              {isOwnProfile && (
                <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
                  Your Profile
                </span>
              )}
            </div>
            <DepartmentBadge department={student.department} year={student.year} />
            <div className="pt-1">
              <AvailabilityBadge status={student.availability} suffix="for Collaboration" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isOwnProfile ? (
              <Link to="/settings">
                <Button variant="secondary" size="md" leftIcon={<Settings2 className="h-4 w-4" />}>
                  Edit Profile &amp; Settings
                </Button>
              </Link>
            ) : (
              <>
                {canSeeEmail && (
                  <a href={`mailto:${student.email}`}>
                    <Button variant="secondary" size="md" leftIcon={<Mail className="h-4 w-4" />}>
                      Email
                    </Button>
                  </a>
                )}
                {onContact && (
                  <Button variant="primary" size="md" onClick={onContact}>
                    Contact
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {student.bio && (
          <p className="mt-4 pt-4 border-t border-[var(--border)] text-[14.5px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
            {student.bio}
          </p>
        )}
      </section>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="surface-card p-5 space-y-3">
          <h2 className="section-title">Skills</h2>
          {student.skills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {student.skills.map((skill) => (
                <SkillTag key={skill} label={skill} variant="accent" />
              ))}
            </div>
          ) : (
            <p className="text-[14px] text-[var(--text-muted)]">No skills listed yet.</p>
          )}
        </section>

        <section className="surface-card p-5 space-y-3">
          <h2 className="section-title">Interested In</h2>
          {student.interestedIn.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {student.interestedIn.map((item) => (
                <SkillTag key={item} label={item} />
              ))}
            </div>
          ) : (
            <p className="text-[14px] text-[var(--text-muted)]">
              No collaboration interests listed yet.
            </p>
          )}
        </section>
      </div>

      {/* Contact Visibility Section */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">Contact</h2>
          {isOwnProfile && (
            <Link
              to="/settings"
              className="text-[13px] font-medium text-[var(--accent)] hover:underline"
            >
              Manage visibility
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
          <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5">
            <Mail className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[12px] text-[var(--text-muted)]">Email</div>
              {canSeeEmail ? (
                <a
                  href={`mailto:${student.email}`}
                  className="text-[var(--text-primary)] font-medium hover:text-[var(--accent)] truncate block"
                >
                  {student.email}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Private
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5">
            <Phone className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[12px] text-[var(--text-muted)]">Phone</div>
              {canSeePhone ? (
                <a
                  href={`tel:${student.phone}`}
                  className="text-[var(--text-primary)] font-medium hover:text-[var(--accent)] truncate block"
                >
                  {student.phone}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {isOwnProfile ? 'Hidden from others' : 'Private'}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
