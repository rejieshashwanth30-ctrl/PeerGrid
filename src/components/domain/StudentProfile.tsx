import { Lock, Mail, MessageCircle, Phone, Settings2, Trophy, Wrench } from 'lucide-react';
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
  const canConnectPhone = Boolean(student.contactPreferences.showPhone && (student.hasPhone || student.phone));
  const hasWhatsApp = Boolean(canConnectPhone && student.contactPreferences.whatsappAvailable);
  const hackExp = student.hackathonExperience;
  const tools = student.tools ?? [];

  return (
    <div className="space-y-4">
      {/* Compact Header Card */}
      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="page-title">{student.name}</h1>
              {isOwnProfile && (
                <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
                  Your Profile
                </span>
              )}
            </div>
            <DepartmentBadge department={student.department} year={student.year} />
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <AvailabilityBadge status={student.availability} suffix="for Collaboration" />
              {student.lookingFor && (
                <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
                  Open to: {student.lookingFor}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isOwnProfile ? (
              <Link to="/settings" className="w-full sm:w-auto">
                <Button
                  variant="secondary"
                  size="md"
                  fullWidth
                  leftIcon={<Settings2 className="h-4 w-4" />}
                >
                  Edit Profile &amp; Settings
                </Button>
              </Link>
            ) : (
              onContact && (
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={onContact}
                  className="sm:w-auto"
                >
                  Connect
                </Button>
              )
            )}
          </div>
        </div>

        {student.bio && (
          <div className="mt-4 pt-4 border-t border-[var(--border)] space-y-1">
            <h2 className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              About
            </h2>
            <p className="text-[14.5px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {student.bio}
            </p>
          </div>
        )}
      </section>

      {/* Skills, Tools & Interests */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="surface-card p-5 space-y-3">
          <h2 className="section-title">Skills &amp; Stack</h2>
          {student.skills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {student.skills.map((skill) => (
                <SkillTag key={skill} label={skill} variant="accent" />
              ))}
            </div>
          ) : (
            <p className="text-[14px] text-[var(--text-muted)]">No skills listed yet.</p>
          )}

          {tools.length > 0 && (
            <div className="pt-2 border-t border-[var(--border)] space-y-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-muted)]">
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tools</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tools.map((tool) => (
                  <SkillTag key={tool} label={tool} />
                ))}
              </div>
            </div>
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

      {/* Hackathon Experience */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4.5 w-4.5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="section-title">Hackathon Experience</h2>
          </div>
          {isOwnProfile && (
            <Link
              to="/settings"
              className="text-[13px] font-medium text-[var(--accent)] hover:underline"
            >
              Edit
            </Link>
          )}
        </div>

        {hackExp && hackExp.participated ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-[14px]">
              <span className="text-[var(--text-secondary)]">
                Participated:{' '}
                <strong className="font-semibold text-[var(--text-primary)]">Yes</strong>
              </span>
              <span className="text-[var(--text-secondary)]">
                Hackathons:{' '}
                <strong className="font-semibold text-[var(--text-primary)]">
                  {hackExp.count}
                </strong>
              </span>
            </div>

            {hackExp.entries.length > 0 && (
              <ul className="space-y-2 pt-1">
                {hackExp.entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[13.5px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{entry.name}</span>
                      {entry.year && (
                        <span className="text-[12px] text-[var(--text-muted)]">{entry.year}</span>
                      )}
                    </div>
                    {(entry.role || entry.achievement) && (
                      <div className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                        {entry.role ? `Role: ${entry.role}` : ''}
                        {entry.role && entry.achievement ? ' · ' : ''}
                        {entry.achievement ? entry.achievement : ''}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="text-[14px] text-[var(--text-muted)]">
            {hackExp ? 'No hackathons listed yet.' : 'Hackathon experience not specified.'}
          </p>
        )}
      </section>

      {/* Contact Availability Summary (no raw phone digits exposed in plain text) */}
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
            {hasWhatsApp ? (
              <MessageCircle className="h-4 w-4 text-[var(--success)] shrink-0" aria-hidden="true" />
            ) : (
              <Phone className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <div className="text-[12px] text-[var(--text-muted)]">Call &amp; WhatsApp</div>
              {canConnectPhone ? (
                <span className="text-[var(--text-primary)] font-medium">
                  {hasWhatsApp ? 'Call & WhatsApp via Connect' : 'Call via Connect'}
                </span>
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
