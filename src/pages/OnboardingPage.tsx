import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { SkillTag } from '../components/domain/SkillTag';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { ProfileSkeleton } from '../components/ui/Skeleton';
import { AVAILABILITY_OPTIONS, INTEREST_OPTIONS, LOOKING_FOR_OPTIONS } from '../config/institution';
import { useApp } from '../context/AppContext';
import type {
  AvailabilityStatus,
  DepartmentCode,
  InterestCategory,
  LookingForKind,
  YearOfStudy,
} from '../types/domain';

interface OnboardingDraft {
  step: 1 | 2;
  name: string;
  department: string;
  year: string;
  phone: string;
  showPhone: boolean;
  whatsappAvailable: boolean;
  skills: string[];
  interestedIn: InterestCategory[];
  lookingFor: LookingForKind;
  availability: AvailabilityStatus;
  hackathonParticipated: boolean;
  hackathonCount: number;
}

function getDraftKey(userId: string): string {
  return `peergrid_onboarding_draft_${userId}`;
}

function readDraft(userId: string): Partial<OnboardingDraft> | null {
  try {
    const raw = sessionStorage.getItem(getDraftKey(userId));
    return raw ? (JSON.parse(raw) as Partial<OnboardingDraft>) : null;
  } catch {
    return null;
  }
}

export function OnboardingPage() {
  const {
    currentUser,
    isAuthenticated,
    authChecking,
    profileSyncStatus,
    retryProfileSync,
    institution,
    completeOnboarding,
  } = useApp();
  const navigate = useNavigate();

  const initialDraft = useMemo(
    () => (currentUser ? readDraft(currentUser.id) : null),
    [currentUser],
  );

  const [step, setStep] = useState<1 | 2>(initialDraft?.step === 2 ? 2 : 1);
  const [name, setName] = useState(initialDraft?.name ?? currentUser?.name ?? '');
  const [department, setDepartment] = useState<string>(
    initialDraft?.department ??
      (profileSyncStatus === 'PROFILE_SYNC_FAILED' ? '' : currentUser?.department ?? ''),
  );
  const [year, setYear] = useState<string>(
    initialDraft?.year ??
      (profileSyncStatus === 'PROFILE_SYNC_FAILED' ? '' : currentUser?.year ?? ''),
  );
  const [phone, setPhone] = useState(initialDraft?.phone ?? currentUser?.phone ?? '');
  const [showPhone, setShowPhone] = useState(initialDraft?.showPhone ?? false);
  const [whatsappAvailable, setWhatsappAvailable] = useState(
    initialDraft?.whatsappAvailable ?? false,
  );
  const [skills, setSkills] = useState<string[]>(
    initialDraft?.skills ?? currentUser?.skills ?? [],
  );
  const [customSkill, setCustomSkill] = useState('');
  const [interestedIn, setInterestedIn] = useState<InterestCategory[]>(
    initialDraft?.interestedIn ?? currentUser?.interestedIn ?? [],
  );
  const [lookingFor, setLookingFor] = useState<LookingForKind>(
    initialDraft?.lookingFor ?? currentUser?.lookingFor ?? 'Both',
  );
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    initialDraft?.availability ?? currentUser?.availability ?? 'Available',
  );
  const [hackathonParticipated, setHackathonParticipated] = useState<boolean>(
    initialDraft?.hackathonParticipated ?? false,
  );
  const [hackathonCount, setHackathonCount] = useState<number>(
    initialDraft?.hackathonCount ?? 0,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Hydrate name/existing fields once currentUser finishes loading if user hasn't typed yet
  useEffect(() => {
    if (!currentUser) return;
    const saved = readDraft(currentUser.id);
    if (!saved) {
      if (currentUser.name && !name) setName(currentUser.name);
      if (currentUser.department && !department) setDepartment(currentUser.department);
      if (currentUser.year && !year) setYear(currentUser.year);
      if (currentUser.phone && !phone) setPhone(currentUser.phone);
    }
  }, [currentUser, name, department, year, phone]);

  // Preserve safe form draft in sessionStorage during refresh (never stores passwords)
  useEffect(() => {
    if (!currentUser) return;
    try {
      const draft: OnboardingDraft = {
        step,
        name,
        department,
        year,
        phone,
        showPhone,
        whatsappAvailable,
        skills,
        interestedIn,
        lookingFor,
        availability,
        hackathonParticipated,
        hackathonCount,
      };
      sessionStorage.setItem(getDraftKey(currentUser.id), JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [
    currentUser,
    step,
    name,
    department,
    year,
    phone,
    showPhone,
    whatsappAvailable,
    skills,
    interestedIn,
    lookingFor,
    availability,
    hackathonParticipated,
    hackathonCount,
  ]);

  if (authChecking) {
    return (
      <div className="min-h-dvh bg-[var(--background)] px-4 py-10">
        <div className="mx-auto max-w-xl">
          <ProfileSkeleton />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser?.onboardingCompleted) {
    return <Navigate to="/" replace />;
  }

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

  const toggleInterest = (item: InterestCategory) => {
    setInterestedIn((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item],
    );
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!department) {
      setError('Please select your department.');
      return;
    }
    if (!year) {
      setError('Please select your year of study.');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    const ok = await completeOnboarding({
      name: name.trim(),
      department: department as DepartmentCode,
      year: year as YearOfStudy,
      skills,
      interestedIn,
      lookingFor,
      availability,
      phone: phone.trim() || undefined,
      showPhone,
      whatsappAvailable: Boolean(showPhone && whatsappAvailable),
      hackathonExperience: {
        participated: hackathonParticipated,
        count: hackathonParticipated ? Math.max(1, hackathonCount || 1) : 0,
        entries: [],
      },
    });

    setSubmitting(false);

    if (!ok) {
      setError("We couldn't save your profile right now. Please try again.");
      return;
    }

    if (currentUser) {
      try {
        sessionStorage.removeItem(getDraftKey(currentUser.id));
      } catch {
        // Ignore
      }
    }

    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-[var(--background)] flex flex-col justify-center px-4 py-8">
      <div className="mx-auto w-full max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold text-[15px]">
              P
            </div>
            <span className="text-[16px] font-semibold text-[var(--text-primary)]">PeerGrid</span>
            <span className="inline-flex items-center rounded-md bg-[var(--surface-secondary)] border border-[var(--border)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
              {institution.code}
            </span>
          </div>
          <span className="text-[13px] font-medium text-[var(--text-muted)]">{step} of 2</span>
        </div>

        {/* Header */}
        <div className="space-y-1">
          <h1 className="page-title">Complete your profile</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            Tell us a little about yourself so you can discover relevant students and opportunities.
          </p>
        </div>

        {profileSyncStatus === 'PROFILE_SYNC_FAILED' && (
          <div
            role="status"
            className="surface-card border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[13px]"
          >
            <span className="text-[var(--warning)]">
              Your account is signed in. Complete your profile below or retry syncing with the server.
            </span>
            <Button type="button" variant="secondary" size="sm" onClick={() => retryProfileSync()}>
              Retry Sync
            </Button>
          </div>
        )}

        {/* Simple progress bar */}
        <div className="h-1.5 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-200"
            style={{ width: step === 1 ? '50%' : '100%' }}
          />
        </div>

        <div className="surface-card p-6 sm:p-7">
          {step === 1 ? (
            <form onSubmit={handleNext} className="space-y-4" noValidate>
              <div>
                <h2 className="section-title">Tell us about yourself</h2>
                <p className="mt-0.5 text-[13.5px] text-[var(--text-muted)]">
                  Basic academic details help teammates across departments find you.
                </p>
              </div>

              <Input
                label="Full Name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="name"
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Department"
                  value={department}
                  onChange={(e) => {
                    setDepartment(e.target.value);
                    if (error) setError('');
                  }}
                  options={[
                    { value: '', label: 'Select department' },
                    ...institution.departments.map((d) => ({ value: d, label: d })),
                  ]}
                  required
                />

                <Select
                  label="Year"
                  value={year}
                  onChange={(e) => {
                    setYear(e.target.value);
                    if (error) setError('');
                  }}
                  options={[
                    { value: '', label: 'Select year' },
                    ...institution.years.map((y) => ({ value: y, label: `${y} Year` })),
                  ]}
                  required
                />
              </div>

              <Input
                label="Phone Number (optional)"
                type="tel"
                inputMode="tel"
                placeholder="+91 98XXX XXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                hint="Only shared if you allow phone visibility."
              />

              {phone.trim() && (
                <div className="space-y-2.5">
                  <label className="flex items-center gap-2.5 text-[13.5px] text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPhone}
                      onChange={(e) => setShowPhone(e.target.checked)}
                      className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                    />
                    <span>Allow authenticated students to connect via Call</span>
                  </label>
                  {showPhone && (
                    <label className="flex items-center gap-2.5 text-[13.5px] text-[var(--text-secondary)] cursor-pointer pl-6">
                      <input
                        type="checkbox"
                        checked={whatsappAvailable}
                        onChange={(e) => setWhatsappAvailable(e.target.checked)}
                        className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                      />
                      <span>WhatsApp is available on this number</span>
                    </label>
                  )}
                </div>
              )}

              {error && <p className="text-[13px] text-[var(--danger)]">{error}</p>}

              <div className="pt-2 flex justify-end">
                <Button type="submit" variant="primary" size="lg">
                  Continue
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleComplete} className="space-y-5" noValidate>
              <div>
                <h2 className="section-title">What are you interested in?</h2>
                <p className="mt-0.5 text-[13.5px] text-[var(--text-muted)]">
                  Optional details that improve student and opportunity matches.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-[13.5px] font-medium text-[var(--text-primary)]">
                  Skills
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {institution.skillsCatalog.slice(0, 12).map((skill) => (
                    <SkillTag
                      key={skill}
                      label={skill}
                      selected={skills.includes(skill)}
                      onClick={() => toggleSkill(skill)}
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
                    placeholder="Add skill (e.g. Robotics)"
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
              </div>

              <div className="space-y-2">
                <span className="block text-[13.5px] font-medium text-[var(--text-primary)]">
                  Interested In
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_OPTIONS.map((item) => (
                    <SkillTag
                      key={item}
                      label={item}
                      selected={interestedIn.includes(item)}
                      onClick={() => toggleInterest(item)}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Availability"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                  options={AVAILABILITY_OPTIONS.map((a) => ({ value: a, label: a }))}
                />

                <Select
                  label="Looking for"
                  value={lookingFor}
                  onChange={(e) => setLookingFor(e.target.value as LookingForKind)}
                  options={LOOKING_FOR_OPTIONS.map((l) => ({ value: l, label: l }))}
                />
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                    Participated in hackathons?
                  </span>
                  <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setHackathonParticipated(false)}
                      className={`px-3 py-1 rounded-md text-[12.5px] font-medium cursor-pointer ${
                        !hackathonParticipated
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHackathonParticipated(true);
                        if (hackathonCount === 0) setHackathonCount(1);
                      }}
                      className={`px-3 py-1 rounded-md text-[12.5px] font-medium cursor-pointer ${
                        hackathonParticipated
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Yes
                    </button>
                  </div>
                </div>

                {hackathonParticipated && (
                  <div className="max-w-xs">
                    <Input
                      label="Number of hackathons"
                      type="number"
                      min={1}
                      max={99}
                      value={String(hackathonCount || 1)}
                      onChange={(e) =>
                        setHackathonCount(Math.max(1, Math.min(99, Number(e.target.value) || 1)))
                      }
                      hint="You can add event names & roles anytime in Settings."
                    />
                  </div>
                )}
              </div>

              {error && <p className="text-[13px] text-[var(--danger)]">{error}</p>}

              <div className="pt-2 flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => {
                    setError('');
                    setStep(1);
                  }}
                >
                  Back
                </Button>
                <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Finish Setup'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
