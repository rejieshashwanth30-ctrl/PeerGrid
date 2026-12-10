import React, { useState } from 'react';
import { Handshake, Plus, Sparkles } from 'lucide-react';
import {
  LOOKING_FOR_OPTIONS,
  OPPORTUNITY_AVAILABILITY_OPTIONS,
  OPPORTUNITY_TYPE_OPTIONS,
} from '../../config/institution';
import { useApp } from '../../context/AppContext';
import type {
  CreateOpportunityPayload,
  DepartmentCode,
  LookingForKind,
  Opportunity,
  OpportunityAvailability,
  OpportunityExpiryDays,
  OpportunityType,
  PostKind,
  YearOfStudy,
} from '../../types/domain';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { SkillTag } from './SkillTag';

interface CreateOpportunityFormProps {
  initialOpportunity?: Opportunity;
  initialPostKind?: PostKind;
  onSubmit: (payload: CreateOpportunityPayload) => Promise<void> | void;
  onCancel: () => void;
  submitLabel?: string;
  isSubmitting?: boolean;
}

export function CreateOpportunityForm({
  initialOpportunity,
  initialPostKind = 'INVITE',
  onSubmit,
  onCancel,
  submitLabel,
  isSubmitting = false,
}: CreateOpportunityFormProps) {
  const { institution, currentUser } = useApp();
  const isEditMode = Boolean(initialOpportunity);

  const [postKind, setPostKind] = useState<PostKind>(
    initialOpportunity?.postKind ?? initialPostKind,
  );
  const [step, setStep] = useState<1 | 2>(1);

  const [title, setTitle] = useState(initialOpportunity?.title ?? '');
  const [type, setType] = useState<OpportunityType>(initialOpportunity?.type ?? 'Hackathon');
  const [lookingFor, setLookingFor] = useState<LookingForKind>(
    initialOpportunity?.lookingFor ??
      (initialPostKind === 'INTERESTED' ? 'Collaborator' : 'Team Member'),
  );
  const [roleNeeded, setRoleNeeded] = useState(
    initialOpportunity?.roleNeeded ??
      (initialPostKind === 'INTERESTED' ? 'Hackathon / Project Teams' : ''),
  );
  const [positionsAvailable, setPositionsAvailable] = useState<number>(
    initialOpportunity?.positionsAvailable ?? 1,
  );
  const [preferredDepartment, setPreferredDepartment] = useState<DepartmentCode | 'Any'>(
    initialOpportunity?.preferredDepartment ?? 'Any',
  );
  const [preferredYear, setPreferredYear] = useState<YearOfStudy | 'Any'>(
    initialOpportunity?.preferredYear ?? 'Any',
  );
  const [skills, setSkills] = useState<string[]>(
    initialOpportunity?.skills ??
      (initialPostKind === 'INTERESTED' && currentUser?.skills ? currentUser.skills.slice(0, 6) : []),
  );
  const [customSkill, setCustomSkill] = useState('');
  const [description, setDescription] = useState(initialOpportunity?.description ?? '');
  const [pastExperience, setPastExperience] = useState(initialOpportunity?.pastExperience ?? '');
  const [availability, setAvailability] = useState<OpportunityAvailability>(
    initialOpportunity?.availability ?? 'This Week',
  );
  const [expiryDays, setExpiryDays] = useState<OpportunityExpiryDays>(14);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isInterested = postKind === 'INTERESTED';

  const switchKind = (next: PostKind) => {
    if (isEditMode || next === postKind) return;
    setPostKind(next);
    setStep(1);
    setErrors({});
    if (next === 'INTERESTED') {
      setLookingFor('Collaborator');
      if (!roleNeeded.trim()) setRoleNeeded('Hackathons & Projects');
      if (skills.length === 0 && currentUser?.skills.length) {
        setSkills(currentUser.skills.slice(0, 6));
      }
    } else {
      setLookingFor('Team Member');
      if (roleNeeded === 'Hackathons & Projects') setRoleNeeded('');
    }
  };

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((item) => item !== skill) : [...prev, skill],
    );
    if (errors.skills) setErrors((prev) => ({ ...prev, skills: '' }));
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
      if (errors.skills) setErrors((prev) => ({ ...prev, skills: '' }));
    }
    setCustomSkill('');
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 5) {
      nextErrors.title = isInterested
        ? 'Enter a short headline (at least 5 characters).'
        : 'Enter a clear title (at least 5 characters).';
    }
    if (!isInterested && roleNeeded.trim().length < 2) {
      nextErrors.roleNeeded = 'Specify the role or skills you are looking for.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setStep(2);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 5) {
      nextErrors.title = 'Enter a clear title (at least 5 characters).';
    }
    if (skills.length === 0) {
      nextErrors.skills = 'Select at least one relevant skill.';
    }
    if (description.trim().length < 20) {
      nextErrors.description = isInterested
        ? 'Add a short introduction (at least 20 characters).'
        : 'Add a short description (at least 20 characters).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      postKind,
      title: title.trim(),
      type,
      lookingFor,
      roleNeeded: (roleNeeded.trim() || `${type} Collaborations`).trim(),
      preferredDepartment: isInterested ? 'Any' : preferredDepartment,
      preferredYear: isInterested ? 'Any' : preferredYear,
      skills,
      description: description.trim(),
      pastExperience: isInterested ? pastExperience.trim() || undefined : undefined,
      availability,
      expiryDays,
      positionsAvailable: isInterested ? 1 : positionsAvailable,
    });
  };

  const finalButtonLabel =
    submitLabel || (isInterested ? 'Post Interest' : 'Post Invite');

  return (
    <div className="space-y-4">
      {/* Intent switcher in create mode */}
      {!isEditMode && (
        <div
          className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]"
          role="tablist"
          aria-label="Post type"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isInterested}
            onClick={() => switchKind('INVITE')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-[13.5px] font-semibold transition-colors cursor-pointer ${
              !isInterested
                ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Handshake className="h-4 w-4" aria-hidden="true" />
            <span>Invite</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isInterested}
            onClick={() => switchKind('INTERESTED')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-[13.5px] font-semibold transition-colors cursor-pointer ${
              isInterested
                ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>I&apos;m Interested</span>
          </button>
        </div>
      )}

      {/* Progress indicator */}
      <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">
        <span>{isInterested ? 'Interested Post' : 'Team / Project Invite'}</span>
        <span>Step {step} of 2</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-200"
          style={{ width: step === 1 ? '50%' : '100%' }}
        />
      </div>

      {step === 1 ? (
        <form onSubmit={handleNextStep} className="surface-card p-5 sm:p-6 space-y-4" noValidate>
          <Input
            label={isInterested ? 'What are you interested in joining?' : 'What are you building or looking for?'}
            placeholder={
              isInterested
                ? 'e.g. Interested in joining AI/ML hackathons & projects'
                : 'e.g. Looking for 2 ML & UI/UX teammates for Smart India Hackathon'
            }
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
            }}
            error={errors.title}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={isInterested ? 'Preferred opportunity type' : 'Category'}
              value={type}
              onChange={(e) => setType(e.target.value as OpportunityType)}
              options={OPPORTUNITY_TYPE_OPTIONS.map((t) => ({ value: t, label: t }))}
            />

            <Select
              label={isInterested ? 'Collaboration preference' : 'Looking for'}
              value={lookingFor}
              onChange={(e) => setLookingFor(e.target.value as LookingForKind)}
              options={LOOKING_FOR_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
            />
          </div>

          {!isInterested ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Role / person needed"
                placeholder="e.g. Flutter Developer or ECE Collaborator"
                value={roleNeeded}
                onChange={(e) => {
                  setRoleNeeded(e.target.value);
                  if (errors.roleNeeded) setErrors((prev) => ({ ...prev, roleNeeded: '' }));
                }}
                error={errors.roleNeeded}
                required
              />

              <Select
                label="Members needed"
                value={String(positionsAvailable)}
                onChange={(e) => setPositionsAvailable(Number(e.target.value))}
                options={[1, 2, 3, 4, 5, 6].map((n) => ({
                  value: String(n),
                  label: `${n} ${n === 1 ? 'member' : 'members'}`,
                }))}
              />
            </div>
          ) : (
            <Input
              label="Focus role / area"
              placeholder="e.g. ML Developer, Frontend Developer, Research Contributor"
              value={roleNeeded}
              onChange={(e) => setRoleNeeded(e.target.value)}
            />
          )}

          <Select
            label="Availability"
            value={availability}
            onChange={(e) => setAvailability(e.target.value as OpportunityAvailability)}
            options={OPPORTUNITY_AVAILABILITY_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
          />

          <div className="pt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row sm:justify-between gap-2.5">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Continue
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="surface-card p-5 sm:p-6 space-y-5" noValidate>
          {/* Skills */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                {isInterested ? 'Your Skills' : 'Required Skills'}{' '}
                <span className="text-[var(--danger)]">*</span>
              </span>
              <span className="text-[12px] text-[var(--text-muted)]">
                {skills.length} selected
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {institution.skillsCatalog.map((skill) => (
                <SkillTag
                  key={skill}
                  label={skill}
                  selected={skills.includes(skill)}
                  onClick={() => toggleSkill(skill)}
                />
              ))}
            </div>

            {skills.some((s) => !institution.skillsCatalog.includes(s)) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {skills
                  .filter((s) => !institution.skillsCatalog.includes(s))
                  .map((skill) => (
                    <SkillTag
                      key={skill}
                      label={skill}
                      selected
                      onRemove={() => toggleSkill(skill)}
                    />
                  ))}
              </div>
            )}

            <div className="flex gap-2 pt-1 max-w-sm">
              <Input
                placeholder="Add custom skill"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSkill();
                  }
                }}
                aria-label="Custom skill"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={addCustomSkill}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add
              </Button>
            </div>

            {errors.skills && <p className="text-[12.5px] text-[var(--danger)]">{errors.skills}</p>}
          </div>

          {!isInterested && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Preferred Department (optional)"
                value={preferredDepartment}
                onChange={(e) => setPreferredDepartment(e.target.value as DepartmentCode | 'Any')}
                options={[
                  { value: 'Any', label: 'Open to all departments' },
                  ...institution.departments.map((d) => ({ value: d, label: d })),
                ]}
                hint="Matching notifications always reach relevant students across departments."
              />

              <Select
                label="Preferred Year (optional)"
                value={preferredYear}
                onChange={(e) => setPreferredYear(e.target.value as YearOfStudy | 'Any')}
                options={[
                  { value: 'Any', label: 'Any Year' },
                  ...institution.years.map((y) => ({ value: y, label: `${y} Year` })),
                ]}
              />
            </div>
          )}

          {isInterested && (
            <Textarea
              label="Past & Hackathon Experience (optional)"
              placeholder="e.g. Built a Flask + ML project, participated in 2 college hackathons as backend dev."
              value={pastExperience}
              onChange={(e) => setPastExperience(e.target.value)}
              maxLength={400}
              showCount
              rows={2}
            />
          )}

          <Textarea
            label={isInterested ? 'Short Introduction' : 'Description'}
            placeholder={
              isInterested
                ? 'Share what kind of team or project you want to join and how you can contribute.'
                : 'Briefly explain the project goal, current progress, and how a collaborator would contribute.'
            }
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
            }}
            maxLength={500}
            showCount
            rows={4}
            error={errors.description}
            required
          />

          {!isEditMode && (
            <div className="max-w-xs">
              <Select
                label="Active duration"
                value={String(expiryDays)}
                onChange={(e) => setExpiryDays(Number(e.target.value) as OpportunityExpiryDays)}
                options={[
                  { value: '7', label: '7 days' },
                  { value: '14', label: '14 days' },
                  { value: '30', label: '30 days' },
                ]}
              />
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row sm:justify-between gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStep(1)}
              disabled={isSubmitting}
            >
              Back
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Posting...' : finalButtonLabel}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
