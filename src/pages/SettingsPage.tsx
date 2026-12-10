import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Download, Monitor, Moon, Plus, Share, Sun, Trash2 } from 'lucide-react';
import { SkillTag } from '../components/domain/SkillTag';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { ProfileSkeleton } from '../components/ui/Skeleton';
import { Textarea } from '../components/ui/Textarea';
import { AVAILABILITY_OPTIONS, INTEREST_OPTIONS, LOOKING_FOR_OPTIONS } from '../config/institution';
import { useApp } from '../context/AppContext';
import { usePwa } from '../context/PwaContext';
import { useTheme, type ThemePreference } from '../context/ThemeContext';
import type {
  AvailabilityStatus,
  DepartmentCode,
  HackathonEntry,
  InterestCategory,
  LookingForKind,
  YearOfStudy,
} from '../types/domain';

const APPEARANCE_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}> = [
  {
    value: 'light',
    label: 'Light',
    description: 'Clean white workspace',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Low-glare charcoal theme',
    icon: Moon,
  },
  {
    value: 'system',
    label: 'System',
    description: 'Match device settings',
    icon: Monitor,
  },
];

export function SettingsPage() {
  const {
    currentUser,
    institution,
    pushPermission,
    isLoadingData,
    dataError,
    refreshData,
    updateCurrentUser,
    requestWebPushPermission,
  } = useApp();
  const { preference, setPreference } = useTheme();
  const { canInstallNatively, isInstalled, isIos, promptInstall, openIosGuide } = usePwa();

  const [name, setName] = useState(currentUser?.name ?? '');
  const [department, setDepartment] = useState<DepartmentCode>(
    currentUser?.department ?? 'AIML',
  );
  const [year, setYear] = useState<YearOfStudy>(currentUser?.year ?? '2nd');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [skills, setSkills] = useState<string[]>(currentUser?.skills ?? []);
  const [customSkill, setCustomSkill] = useState('');
  const [tools, setTools] = useState<string[]>(currentUser?.tools ?? []);
  const [customTool, setCustomTool] = useState('');
  const [interestedIn, setInterestedIn] = useState<InterestCategory[]>(
    currentUser?.interestedIn ?? [],
  );
  const [lookingFor, setLookingFor] = useState<LookingForKind>(
    currentUser?.lookingFor ?? 'Both',
  );
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    currentUser?.availability ?? 'Available',
  );
  const [hackathonParticipated, setHackathonParticipated] = useState<boolean>(
    currentUser?.hackathonExperience?.participated ?? false,
  );
  const [hackathonCount, setHackathonCount] = useState<number>(
    currentUser?.hackathonExperience?.count ?? 0,
  );
  const [hackathonEntries, setHackathonEntries] = useState<HackathonEntry[]>(
    currentUser?.hackathonExperience?.entries ?? [],
  );
  const [newHackName, setNewHackName] = useState('');
  const [newHackRole, setNewHackRole] = useState('');
  const [newHackYear, setNewHackYear] = useState('');
  const [newHackResult, setNewHackResult] = useState('');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [showEmail, setShowEmail] = useState(currentUser?.contactPreferences.showEmail ?? true);
  const [showPhone, setShowPhone] = useState(currentUser?.contactPreferences.showPhone ?? false);
  const [whatsappAvailable, setWhatsappAvailable] = useState(
    currentUser?.contactPreferences.whatsappAvailable ?? false,
  );
  const [notifPrefs, setNotifPrefs] = useState(
    currentUser?.notificationPreferences ?? {
      newOpportunities: true,
      matchingOpportunities: true,
      contactRequests: true,
      opportunityUpdates: true,
    },
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setName(currentUser.name);
    setDepartment(currentUser.department);
    setYear(currentUser.year);
    setBio(currentUser.bio ?? '');
    setSkills(currentUser.skills);
    setTools(currentUser.tools ?? []);
    setInterestedIn(currentUser.interestedIn);
    setLookingFor(currentUser.lookingFor ?? 'Both');
    setAvailability(currentUser.availability);
    setHackathonParticipated(currentUser.hackathonExperience?.participated ?? false);
    setHackathonCount(currentUser.hackathonExperience?.count ?? 0);
    setHackathonEntries(currentUser.hackathonExperience?.entries ?? []);
    setPhone(currentUser.phone ?? '');
    setShowEmail(currentUser.contactPreferences.showEmail);
    setShowPhone(currentUser.contactPreferences.showPhone);
    setWhatsappAvailable(currentUser.contactPreferences.whatsappAvailable ?? false);
    setNotifPrefs(currentUser.notificationPreferences);
  }, [currentUser]);

  if (isLoadingData && !currentUser) {
    return <ProfileSkeleton />;
  }

  if (dataError && !currentUser) {
    return <ErrorState onRetry={refreshData} />;
  }

  if (!currentUser) {
    return null;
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

  const addCustomTool = () => {
    const trimmed = customTool.trim();
    if (!trimmed) return;
    if (!tools.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setTools((prev) => [...prev, trimmed]);
    }
    setCustomTool('');
  };

  const addHackathonEntry = () => {
    const cleanName = newHackName.trim();
    if (!cleanName) return;
    const entry: HackathonEntry = {
      id: `hack_${Date.now()}`,
      name: cleanName,
      role: newHackRole.trim() || undefined,
      year: newHackYear.trim() || undefined,
      achievement: newHackResult.trim() || undefined,
    };
    const nextEntries = [...hackathonEntries, entry];
    setHackathonEntries(nextEntries);
    setHackathonParticipated(true);
    if (hackathonCount < nextEntries.length) {
      setHackathonCount(nextEntries.length);
    }
    setNewHackName('');
    setNewHackRole('');
    setNewHackYear('');
    setNewHackResult('');
  };

  const toggleInterest = (item: InterestCategory) => {
    setInterestedIn((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    await updateCurrentUser({
      name: name.trim() || currentUser.name,
      department,
      year,
      bio: bio.trim(),
      skills,
      tools,
      interestedIn,
      lookingFor,
      availability,
      hackathonExperience: {
        participated: hackathonParticipated,
        count: hackathonParticipated
          ? Math.max(hackathonCount || 0, hackathonEntries.length, 1)
          : 0,
        entries: hackathonParticipated ? hackathonEntries : [],
      },
      phone: phone.trim() || undefined,
      contactPreferences: {
        showEmail,
        showPhone: Boolean(showPhone && phone.trim()),
        whatsappAvailable: Boolean(showPhone && whatsappAvailable && phone.trim()),
      },
      notificationPreferences: notifPrefs,
    });
    setSaving(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="page-title">Settings</h1>
        <p className="mt-1 text-[14.5px] text-[var(--text-secondary)]">
          Manage your profile details, appearance, contact visibility, and notification preferences.
        </p>
      </header>

      {/* Appearance Section */}
      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="section-title">Appearance</h2>
          <p className="mt-1 text-[13.5px] text-[var(--text-secondary)]">
            Choose how PeerGrid looks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
          {APPEARANCE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = preference === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPreference(opt.value)}
                className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors duration-150 cursor-pointer ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent-subtle)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className={`mt-0.5 h-8 w-8 rounded-md flex items-center justify-center shrink-0 ${
                    selected
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {opt.label}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">{opt.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* App Installation Section */}
      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="section-title">App Installation</h2>
            <p className="text-[14px] font-medium text-[var(--text-primary)]">Install PeerGrid</p>
            <p className="text-[13.5px] text-[var(--text-secondary)]">
              Install PeerGrid on your device for a faster, app-like experience.
            </p>
          </div>

          <div className="shrink-0">
            {isInstalled ? (
              <span className="inline-flex items-center gap-2 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-[13px] font-medium text-[var(--success)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                PeerGrid is already installed
              </span>
            ) : canInstallNatively ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => promptInstall()}
                leftIcon={<Download className="h-4 w-4" />}
              >
                Install App
              </Button>
            ) : isIos ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={openIosGuide}
                leftIcon={<Share className="h-4 w-4" />}
              >
                How to Install
              </Button>
            ) : null}
          </div>
        </div>

        {!isInstalled && isIos && (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-[13.5px] text-[var(--text-secondary)]">
            <p className="font-medium text-[var(--text-primary)]">
              Install PeerGrid on your iPhone
            </p>
            <p className="mt-0.5">Tap Share → Add to Home Screen</p>
          </div>
        )}

        {!isInstalled && !canInstallNatively && !isIos && (
          <p className="text-[12.5px] text-[var(--text-muted)]">
            If the install prompt is not shown, open your browser menu and choose{' '}
            <strong className="font-medium text-[var(--text-secondary)]">Install app</strong> or{' '}
            <strong className="font-medium text-[var(--text-secondary)]">Add to Home screen</strong>.
          </p>
        )}
      </section>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Profile Section */}
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <h2 className="section-title">Profile</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Email"
              value={currentUser.email}
              hint="Your SKCET email is linked to your PeerGrid account."
              disabled
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
              options={institution.departments.map((d) => ({ value: d, label: d }))}
            />
            <Select
              label="Year"
              value={year}
              onChange={(e) => setYear(e.target.value as YearOfStudy)}
              options={institution.years.map((y) => ({ value: y, label: `${y} Year` }))}
            />
          </div>

          <Textarea
            label="Short Bio (optional)"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            maxLength={240}
            showCount
          />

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
                placeholder="Add custom skill"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSkill();
                  }
                }}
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
              Tools (optional)
            </span>
            {tools.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tools.map((tool) => (
                  <SkillTag
                    key={tool}
                    label={tool}
                    selected
                    onRemove={() => setTools((prev) => prev.filter((item) => item !== tool))}
                  />
                ))}
              </div>
            )}
            <div className="flex gap-2 pt-1 max-w-sm">
              <Input
                placeholder="Add tool (e.g. Figma, Docker, Git)"
                value={customTool}
                onChange={(e) => setCustomTool(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomTool();
                  }
                }}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={addCustomTool}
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
        </section>

        {/* Availability & Collaboration Section */}
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <h2 className="section-title">Availability &amp; Collaboration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <Select
              label="Current collaboration status"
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
        </section>

        {/* Hackathon Experience */}
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">Hackathon Experience</h2>
              <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                Helps teammates quickly evaluate hackathon background. Event names are optional.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5">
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
            <div className="space-y-4 pt-2 border-t border-[var(--border)]">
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
                />
              </div>

              {hackathonEntries.length > 0 && (
                <ul className="space-y-2">
                  {hackathonEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[13.5px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--text-primary)] truncate">
                          {entry.name} {entry.year ? `(${entry.year})` : ''}
                        </div>
                        {(entry.role || entry.achievement) && (
                          <div className="text-[12.5px] text-[var(--text-secondary)] truncate">
                            {entry.role ? `Role: ${entry.role}` : ''}
                            {entry.role && entry.achievement ? ' · ' : ''}
                            {entry.achievement || ''}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setHackathonEntries((prev) => prev.filter((item) => item.id !== entry.id))
                        }
                        aria-label={`Remove ${entry.name}`}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-secondary)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 space-y-3">
                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                  Add hackathon (optional)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    placeholder="Hackathon name (e.g. Smart India Hackathon)"
                    value={newHackName}
                    onChange={(e) => setNewHackName(e.target.value)}
                  />
                  <Input
                    placeholder="Role (e.g. ML Developer)"
                    value={newHackRole}
                    onChange={(e) => setNewHackRole(e.target.value)}
                  />
                  <Input
                    placeholder="Year (e.g. 2026)"
                    value={newHackYear}
                    onChange={(e) => setNewHackYear(e.target.value)}
                  />
                  <Input
                    placeholder="Result (e.g. Finalist)"
                    value={newHackResult}
                    onChange={(e) => setNewHackResult(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addHackathonEntry}
                  disabled={!newHackName.trim()}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Add Hackathon Entry
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* Contact Preferences */}
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <h2 className="section-title">Contact Preferences</h2>

          <div className="max-w-sm">
            <Input
              label="Phone Number (optional)"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXX XXXXX"
            />
          </div>

          <div className="space-y-3 pt-1">
            <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
              <div>
                <div className="text-[14px] font-medium text-[var(--text-primary)]">Show email</div>
                <div className="text-[12.5px] text-[var(--text-muted)]">
                  Allow students viewing your profile or posts to email you directly.
                </div>
              </div>
              <input
                type="checkbox"
                checked={showEmail}
                onChange={(e) => setShowEmail(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)] shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
              <div>
                <div className="text-[14px] font-medium text-[var(--text-primary)]">
                  Allow direct Call via Connect
                </div>
                <div className="text-[12.5px] text-[var(--text-muted)]">
                  Enables Call action inside Connect when a valid phone number is saved.
                </div>
              </div>
              <input
                type="checkbox"
                checked={showPhone}
                onChange={(e) => setShowPhone(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)] shrink-0"
              />
            </label>

            {showPhone && (
              <label className="flex items-center justify-between gap-4 py-1 cursor-pointer pl-3 border-l-2 border-[var(--border)]">
                <div>
                  <div className="text-[14px] font-medium text-[var(--text-primary)]">
                    WhatsApp available on this number
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)]">
                    Also shows a direct WhatsApp button inside your Connect sheet.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={whatsappAvailable}
                  onChange={(e) => setWhatsappAvailable(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)] shrink-0"
                />
              </label>
            )}
          </div>
        </section>

        {/* Notification Preferences */}
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="section-title">Notification Preferences</h2>
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] text-[var(--text-muted)]">
                Browser Push:{' '}
                <strong className="font-medium text-[var(--text-primary)] capitalize">
                  {pushPermission}
                </strong>
              </span>
              {pushPermission === 'default' && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={requestWebPushPermission}
                  leftIcon={<BellRing className="h-3.5 w-3.5" />}
                >
                  Enable
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                key: 'newOpportunities' as const,
                label: 'New opportunities',
                desc: 'Alerts when new collaboration posts are published.',
              },
              {
                key: 'matchingOpportunities' as const,
                label: 'Matching opportunities',
                desc: 'Recommendations matching your department or skills.',
              },
              {
                key: 'contactRequests' as const,
                label: 'Contact requests',
                desc: 'Alerts when a student wants to collaborate with you.',
              },
              {
                key: 'opportunityUpdates' as const,
                label: 'Opportunity updates',
                desc: 'Reminders before your active posts expire.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-4 py-1 cursor-pointer"
              >
                <div>
                  <div className="text-[14px] font-medium text-[var(--text-primary)]">
                    {item.label}
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)]">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={notifPrefs[item.key]}
                  onChange={(e) =>
                    setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)] shrink-0"
                />
              </label>
            ))}
          </div>
        </section>

        <div className="flex justify-end pt-1">
          <Button type="submit" variant="primary" size="md" disabled={saving}>
            {saving ? 'Saving...' : 'Save Preferences'}
          </Button>
        </div>
      </form>
    </div>
  );
}
