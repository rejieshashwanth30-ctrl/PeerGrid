import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Minus, Plus, Trash2, Users } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SkillTag } from '../components/domain/SkillTag';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { ProfileSkeleton } from '../components/ui/Skeleton';
import { Textarea } from '../components/ui/Textarea';
import { SUGGESTED_TEAM_ROLES, TEAM_CATEGORY_OPTIONS } from '../config/institution';
import { useApp } from '../context/AppContext';
import { apiClient, ApiError } from '../services/apiClient';
import type { Team, TeamCategory } from '../types/domain';
import { mapOperationError } from '../utils/authErrors';

interface RoleDraft {
  id?: string;
  name: string;
  requiredCount: number;
  filledCount: number;
}

export function CreateTeamPage() {
  const { teamId } = useParams<{ teamId: string }>();
  const isEditMode = Boolean(teamId);
  const { currentUser, showToast, refreshData } = useApp();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loadingExisting, setLoadingExisting] = useState(isEditMode);
  const [existingTeam, setExistingTeam] = useState<Team | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [building, setBuilding] = useState('');
  const [category, setCategory] = useState<TeamCategory>('Hackathon');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expectedDuration, setExpectedDuration] = useState('');

  const [roles, setRoles] = useState<RoleDraft[]>([
    { name: 'ML / AI', requiredCount: 1, filledCount: 0 },
  ]);
  const [customRoleName, setCustomRoleName] = useState('');
  const [creatorRoleName, setCreatorRoleName] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEditMode || !teamId) return;
    const controller = new AbortController();
    setLoadingExisting(true);
    setNotFound(false);

    apiClient
      .getTeamById(teamId, controller.signal)
      .then(({ team }) => {
        setExistingTeam(team);
        setName(team.name);
        setBuilding(team.building);
        setCategory(team.category);
        setDescription(team.description);
        setDeadline(team.deadline ? team.deadline.slice(0, 10) : '');
        setStartDate(team.startDate ? team.startDate.slice(0, 10) : '');
        setExpectedDuration(team.expectedDuration ?? '');
        setRoles(
          team.roles.map((r) => ({
            id: r.id,
            name: r.name,
            requiredCount: r.requiredCount,
            filledCount: r.filledCount,
          })),
        );
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingExisting(false);
      });

    return () => {
      controller.abort();
    };
  }, [isEditMode, teamId]);

  const totalRequired = useMemo(
    () => roles.reduce((sum, r) => sum + r.requiredCount, 0),
    [roles],
  );

  if (isEditMode && loadingExisting) {
    return <ProfileSkeleton />;
  }

  if (isEditMode && (notFound || !existingTeam)) {
    return (
      <EmptyState
        title="Team not found"
        description="The team you tried to edit could not be found."
        actionLabel="Back to Teams"
        onAction={() => navigate('/teams')}
      />
    );
  }

  if (isEditMode && existingTeam && currentUser && existingTeam.creatorId !== currentUser.id) {
    return (
      <EmptyState
        title="Permission denied"
        description="Only the team creator can edit team details."
        actionLabel="Back to Team"
        onAction={() => navigate(`/teams/${existingTeam.id}`)}
      />
    );
  }

  if (isEditMode && existingTeam && existingTeam.status === 'CLOSED') {
    return (
      <EmptyState
        title="Team is closed"
        description="Closed teams cannot be edited."
        actionLabel="Back to Team"
        onAction={() => navigate(`/teams/${existingTeam.id}`)}
      />
    );
  }

  const addRole = (roleTitle: string) => {
    const clean = roleTitle.trim().slice(0, 60);
    if (!clean) return;
    if (roles.some((r) => r.name.toLowerCase() === clean.toLowerCase())) {
      showToast({ title: `"${clean}" is already added`, variant: 'warning' });
      return;
    }
    if (roles.length >= 12) {
      showToast({ title: 'Maximum 12 roles allowed per team', variant: 'warning' });
      return;
    }
    setRoles((prev) => [...prev, { name: clean, requiredCount: 1, filledCount: 0 }]);
    setCustomRoleName('');
    if (errors.roles) setErrors((prev) => ({ ...prev, roles: '' }));
  };

  const adjustRoleCount = (idx: number, delta: number) => {
    setRoles((prev) =>
      prev.map((role, i) => {
        if (i !== idx) return role;
        const minCount = Math.max(1, role.filledCount);
        const nextCount = Math.max(minCount, Math.min(25, role.requiredCount + delta));
        return { ...role, requiredCount: nextCount };
      }),
    );
  };

  const removeRole = (idx: number) => {
    const target = roles[idx];
    if (target.filledCount > 0) {
      showToast({
        title: 'Cannot remove occupied role',
        description: `${target.filledCount} member(s) already occupy "${target.name}".`,
        variant: 'warning',
      });
      return;
    }
    if (creatorRoleName.toLowerCase() === target.name.toLowerCase()) {
      setCreatorRoleName('');
    }
    setRoles((prev) => prev.filter((_, i) => i !== idx));
  };

  const validateStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (name.trim().length < 3) {
      next.name = 'Enter a team name (at least 3 characters).';
    }
    if (building.trim().length < 3) {
      next.building = 'Briefly describe what you are building.';
    }
    if (description.trim().length < 10) {
      next.description = 'Add a short team description (at least 10 characters).';
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setErrors({});
    setStep(2);
  };

  const validateStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (roles.length === 0) {
      setErrors({ roles: 'Add at least one role requirement.' });
      return;
    }
    if (!isEditMode && creatorRoleName && totalRequired <= 1) {
      setErrors({
        roles:
          'When taking a role yourself, add at least one more open slot so other students can join.',
      });
      return;
    }
    setErrors({});
    setStep(3);
  };

  const handleSave = async (publishNow: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (isEditMode && existingTeam) {
        const { team } = await apiClient.updateTeam(existingTeam.id, {
          name: name.trim(),
          building: building.trim(),
          description: description.trim(),
          category,
          roles: roles.map((r) => ({
            id: r.id,
            name: r.name,
            requiredCount: r.requiredCount,
          })),
          deadline: deadline || null,
          startDate: startDate || null,
          expectedDuration: expectedDuration.trim() || null,
        });
        showToast({ title: 'Team updated', variant: 'success' });
        navigate(`/teams/${team.id}`);
      } else {
        const { team } = await apiClient.createTeam({
          name: name.trim(),
          building: building.trim(),
          description: description.trim(),
          category,
          roles: roles.map((r) => ({
            name: r.name,
            requiredCount: r.requiredCount,
          })),
          creatorRoleName: creatorRoleName || undefined,
          deadline: deadline || undefined,
          startDate: startDate || undefined,
          expectedDuration: expectedDuration.trim() || undefined,
          publishNow,
        });
        await refreshData();
        showToast({
          title: publishNow ? 'Team published' : 'Draft saved',
          description: publishNow
            ? 'All LetJoin students have been notified about your team.'
            : 'You can review and publish your draft anytime from My Teams.',
          variant: 'success',
        });
        navigate(`/teams/${team.id}`);
      }
    } catch (err) {
      showToast({
        title: isEditMode ? 'Could not update team' : 'Could not create team',
        description: mapOperationError((err as Error).message),
        variant: 'warning',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <Link
          to={isEditMode && existingTeam ? `/teams/${existingTeam.id}` : '/teams'}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
        <h1 className="page-title mt-2">
          {isEditMode ? 'Edit Team' : 'Create a Team'}
        </h1>
        <p className="mt-1 text-[14.5px] text-[var(--text-secondary)]">
          {isEditMode
            ? 'Update your team details or expand role requirements.'
            : 'Define the roles you need, review your team, and publish so students can request to join.'}
        </p>
      </div>

      {/* Step progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">
          <span>
            {step === 1
              ? 'Step 1: Team Details'
              : step === 2
                ? 'Step 2: Team Requirements'
                : 'Step 3: Review & Publish'}
          </span>
          <span>{step} of 3</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-200"
            style={{ width: `${Math.round((step / 3) * 100)}%` }}
          />
        </div>
      </div>

      {/* Step 1: Team Details */}
      {step === 1 && (
        <form onSubmit={validateStep1} className="surface-card p-5 sm:p-6 space-y-4" noValidate>
          <Input
            label="Team Name"
            placeholder="e.g. AI Innovation Team"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((p) => ({ ...p, name: '' }));
            }}
            error={errors.name}
            required
          />

          <Input
            label="What are you building?"
            placeholder="e.g. AI-powered campus safety assistant"
            value={building}
            onChange={(e) => {
              setBuilding(e.target.value);
              if (errors.building) setErrors((p) => ({ ...p, building: '' }));
            }}
            error={errors.building}
            required
          />

          <Select
            label="Purpose / Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as TeamCategory)}
            options={TEAM_CATEGORY_OPTIONS.map((c) => ({ value: c, label: c }))}
          />

          <Textarea
            label="Description"
            placeholder="Explain your idea, goals, and what kind of collaboration you are building together."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((p) => ({ ...p, description: '' }));
            }}
            error={errors.description}
            rows={4}
            maxLength={1000}
            showCount
            required
          />

          <div className="pt-2 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Deadline (optional)"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
            <Input
              label="Start date (optional)"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="Duration (optional)"
              placeholder="e.g. 4 weeks"
              value={expectedDuration}
              onChange={(e) => setExpectedDuration(e.target.value)}
            />
          </div>

          <div className="pt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row sm:justify-between gap-2.5">
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Continue
            </Button>
          </div>
        </form>
      )}

      {/* Step 2: Role Requirements */}
      {step === 2 && (
        <form onSubmit={validateStep2} className="surface-card p-5 sm:p-6 space-y-5" noValidate>
          <div className="space-y-1">
            <h2 className="section-title">Team Requirements</h2>
            <p className="text-[13.5px] text-[var(--text-muted)]">
              Add the roles and member counts you need. Custom technical and non-technical roles are supported.
            </p>
          </div>

          {/* Active Role List */}
          <div className="space-y-2.5">
            {roles.map((role, idx) => (
              <div
                key={role.id ?? role.name}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[14.5px] font-medium text-[var(--text-primary)] truncate">
                    {role.name}
                  </div>
                  {role.filledCount > 0 && (
                    <div className="text-[12px] text-[var(--text-muted)]">
                      {role.filledCount} already filled
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustRoleCount(idx, -1)}
                    disabled={role.requiredCount <= Math.max(1, role.filledCount)}
                    aria-label={`Decrease ${role.name} count`}
                    className="h-8 w-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-[14px] font-semibold tabular-nums text-[var(--text-primary)]">
                    {role.requiredCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustRoleCount(idx, 1)}
                    disabled={role.requiredCount >= 25}
                    aria-label={`Increase ${role.name} count`}
                    className="h-8 w-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRole(idx)}
                    disabled={roles.length <= 1 || role.filledCount > 0}
                    aria-label={`Remove ${role.name}`}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add Custom Role */}
          <div className="flex gap-2">
            <Input
              placeholder="Custom role (e.g. Presentation, IoT, Video)"
              value={customRoleName}
              onChange={(e) => setCustomRoleName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addRole(customRoleName);
                }
              }}
              aria-label="Custom role name"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => addRole(customRoleName)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add Role
            </Button>
          </div>

          {/* Quick Role Suggestions */}
          <div className="space-y-2">
            <div className="text-[12.5px] font-medium text-[var(--text-muted)]">
              Quick add roles
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_TEAM_ROLES.map((suggestion) => {
                const added = roles.some((r) => r.name.toLowerCase() === suggestion.toLowerCase());
                return (
                  <SkillTag
                    key={suggestion}
                    label={suggestion}
                    selected={added}
                    onClick={() => {
                      if (!added) addRole(suggestion);
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Creator Role (create mode only) */}
          {!isEditMode && (
            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <Select
                label="My Role (optional)"
                value={creatorRoleName}
                onChange={(e) => setCreatorRoleName(e.target.value)}
                options={[
                  { value: '', label: 'Team Creator only (do not occupy a role slot)' },
                  ...roles.map((r) => ({
                    value: r.name,
                    label: `Join as ${r.name} (counts as 1/${r.requiredCount})`,
                  })),
                ]}
                hint="Select a role only if you want your participation counted inside one of the required slots."
              />
            </div>
          )}

          {/* Auto Total */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--text-secondary)]">
              <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Total Members Required
            </span>
            <span className="text-[16px] font-bold text-[var(--text-primary)] tabular-nums">
              {totalRequired} {totalRequired === 1 ? 'member' : 'members'}
            </span>
          </div>

          {errors.roles && <p className="text-[13px] text-[var(--danger)]">{errors.roles}</p>}

          <div className="pt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row sm:justify-between gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button type="submit" variant="primary">
              Review Team
            </Button>
          </div>
        </form>
      )}

      {/* Step 3: Review & Publish */}
      {step === 3 && (
        <div className="surface-card p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="section-title">Review Your Team</h2>
            <p className="mt-0.5 text-[13.5px] text-[var(--text-muted)]">
              {isEditMode
                ? 'Confirm your updates before saving.'
                : 'Publishing makes your team visible and notifies all LetJoin students.'}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[var(--surface)] border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
                {category}
              </span>
            </div>

            <div>
              <h3 className="text-[18px] font-bold text-[var(--text-primary)]">{name.trim()}</h3>
              <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{building.trim()}</p>
            </div>

            <p className="text-[13.5px] text-[var(--text-secondary)] whitespace-pre-line border-t border-[var(--border)] pt-3">
              {description.trim()}
            </p>

            <div className="border-t border-[var(--border)] pt-3 space-y-2">
              <div className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Requirements
              </div>
              <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                {roles.map((r) => (
                  <div
                    key={r.id ?? r.name}
                    className="flex items-center justify-between px-3.5 py-2 text-[14px]"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {r.name}
                      {creatorRoleName.toLowerCase() === r.name.toLowerCase() && (
                        <span className="ml-2 text-[12px] text-[var(--accent)]">(Includes you)</span>
                      )}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--text-secondary)]">
                      {r.requiredCount}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between text-[14px] pt-1">
                <span className="font-medium text-[var(--text-secondary)]">Total</span>
                <span className="font-bold text-[var(--text-primary)] tabular-nums">
                  {totalRequired} members required
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setStep(2)}
            >
              Back
            </Button>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {!isEditMode && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => handleSave(false)}
                >
                  Save Draft
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                disabled={submitting}
                onClick={() => handleSave(true)}
              >
                {submitting
                  ? 'Saving...'
                  : isEditMode
                    ? 'Save Changes'
                    : 'Publish Team'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
