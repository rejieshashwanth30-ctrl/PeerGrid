import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import {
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
  YearOfStudy,
} from '../../types/domain';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { SkillTag } from './SkillTag';

interface CreateOpportunityFormProps {
  initialOpportunity?: Opportunity;
  onSubmit: (payload: CreateOpportunityPayload) => Promise<void> | void;
  onCancel: () => void;
  submitLabel?: string;
  isSubmitting?: boolean;
}

export function CreateOpportunityForm({
  initialOpportunity,
  onSubmit,
  onCancel,
  submitLabel = 'Post Opportunity',
  isSubmitting = false,
}: CreateOpportunityFormProps) {
  const { institution } = useApp();

  const [title, setTitle] = useState(initialOpportunity?.title ?? '');
  const [type, setType] = useState<OpportunityType>(initialOpportunity?.type ?? 'Research');
  const [lookingFor, setLookingFor] = useState<LookingForKind>(
    initialOpportunity?.lookingFor ?? 'Collaborator',
  );
  const [roleNeeded, setRoleNeeded] = useState(initialOpportunity?.roleNeeded ?? '');
  const [preferredDepartment, setPreferredDepartment] = useState<DepartmentCode | 'Any'>(
    initialOpportunity?.preferredDepartment ?? 'Any',
  );
  const [preferredYear, setPreferredYear] = useState<YearOfStudy | 'Any'>(
    initialOpportunity?.preferredYear ?? 'Any',
  );
  const [skills, setSkills] = useState<string[]>(initialOpportunity?.skills ?? []);
  const [customSkill, setCustomSkill] = useState('');
  const [description, setDescription] = useState(initialOpportunity?.description ?? '');
  const [availability, setAvailability] = useState<OpportunityAvailability>(
    initialOpportunity?.availability ?? 'This Week',
  );
  const [expiryDays, setExpiryDays] = useState<OpportunityExpiryDays>(14);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((item) => item !== skill) : [...prev, skill],
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setCustomSkill('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 5) {
      nextErrors.title = 'Enter a clear title (at least 5 characters).';
    }
    if (roleNeeded.trim().length < 2) {
      nextErrors.roleNeeded = 'Specify the role or skills you are looking for.';
    }
    if (description.trim().length < 20) {
      nextErrors.description = 'Add a short description (at least 20 characters).';
    }
    if (skills.length === 0) {
      nextErrors.skills = 'Select at least one relevant skill.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      title,
      type,
      lookingFor,
      roleNeeded,
      preferredDepartment,
      preferredYear,
      skills,
      description,
      availability,
      expiryDays,
      positionsAvailable: 1,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="surface-card p-5 sm:p-6 space-y-5" noValidate>
      <Input
        label="Title"
        placeholder="Looking for ECE collaborator for AI + IoT research"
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
          label="What is this for?"
          value={type}
          onChange={(e) => setType(e.target.value as OpportunityType)}
          options={OPPORTUNITY_TYPE_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
        />

        <Select
          label="Looking for"
          value={lookingFor}
          onChange={(e) => setLookingFor(e.target.value as LookingForKind)}
          options={[
            { value: 'Team Member', label: 'Team Member' },
            { value: 'Collaborator', label: 'Collaborator' },
          ]}
        />
      </div>

      <Input
        label="Role needed"
        placeholder="ECE / Embedded Systems"
        value={roleNeeded}
        onChange={(e) => {
          setRoleNeeded(e.target.value);
          if (errors.roleNeeded) setErrors((prev) => ({ ...prev, roleNeeded: '' }));
        }}
        error={errors.roleNeeded}
        required
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label="Preferred Department"
          value={preferredDepartment}
          onChange={(e) => setPreferredDepartment(e.target.value as DepartmentCode | 'Any')}
          options={[
            { value: 'Any', label: 'Any' },
            ...institution.departments.map((d) => ({ value: d, label: d })),
          ]}
        />

        <Select
          label="Preferred Year"
          value={preferredYear}
          onChange={(e) => setPreferredYear(e.target.value as YearOfStudy | 'Any')}
          options={[
            { value: 'Any', label: 'Any' },
            ...institution.years.map((y) => ({ value: y, label: `${y} Year` })),
          ]}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
            Skills needed
          </span>
          {errors.skills && <span className="text-[12.5px] text-[var(--danger)]">{errors.skills}</span>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {institution.skillsCatalog.slice(0, 12).map((skill) => (
            <SkillTag
              key={skill}
              label={skill}
              selected={skills.includes(skill)}
              onClick={() => {
                toggleSkill(skill);
                if (errors.skills) setErrors((prev) => ({ ...prev, skills: '' }));
              }}
            />
          ))}
        </div>
        {skills.some((s) => !institution.skillsCatalog.slice(0, 12).includes(s)) && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {skills
              .filter((s) => !institution.skillsCatalog.slice(0, 12).includes(s))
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
            placeholder="Add another skill (e.g. ROS2)"
            value={customSkill}
            onChange={(e) => setCustomSkill(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomSkill();
              }
            }}
            aria-label="Add custom skill"
          />
          <Button
            variant="secondary"
            size="md"
            onClick={addCustomSkill}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add
          </Button>
        </div>
      </div>

      <Textarea
        label="Short description"
        placeholder="Briefly explain the project goal, current progress, and how a collaborator would contribute."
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label="Availability"
          value={availability}
          onChange={(e) => setAvailability(e.target.value as OpportunityAvailability)}
          options={OPPORTUNITY_AVAILABILITY_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
        />

        {!initialOpportunity && (
          <Select
            label="Post expiry"
            value={String(expiryDays)}
            onChange={(e) => setExpiryDays(Number(e.target.value) as OpportunityExpiryDays)}
            options={[
              { value: '7', label: '7 days' },
              { value: '14', label: '14 days' },
              { value: '30', label: '30 days' },
            ]}
          />
        )}
      </div>

      <div className="pt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
