import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Edit3,
  Lock,
  LogOut,
  Send,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AvailabilityBadge } from '../components/domain/AvailabilityBadge';
import { DepartmentBadge } from '../components/domain/DepartmentBadge';
import { RequestJoinTeamSheet } from '../components/domain/RequestJoinTeamSheet';
import { SkillTag } from '../components/domain/SkillTag';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Modal } from '../components/ui/Modal';
import { CardSkeleton } from '../components/ui/Skeleton';
import { Textarea } from '../components/ui/Textarea';
import { useApp } from '../context/AppContext';
import { ApiError, apiClient } from '../services/apiClient';
import type { Team, TeamJoinRequest, TeamJoinRequestStatus, TeamStatus } from '../types/domain';
import { mapOperationError } from '../utils/authErrors';
import { formatRelativeTime, formatShortDate } from '../utils/date';

type DetailTab = 'overview' | 'requirements' | 'members' | 'requests';

const STATUS_BADGE: Record<TeamStatus, { label: string; classes: string }> = {
  OPEN: {
    label: 'Open for members',
    classes: 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]',
  },
  FULL: {
    label: 'Team Full',
    classes:
      'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-strong)]',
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

const REQUEST_STATUS_BADGE: Record<
  TeamJoinRequestStatus,
  { label: string; classes: string }
> = {
  PENDING: {
    label: 'Pending review',
    classes: 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]',
  },
  ACCEPTED: {
    label: 'Accepted',
    classes: 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]',
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]',
  },
  CANCELLED: {
    label: 'Cancelled',
    classes: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border)]',
  },
  CLOSED_TEAM_FULL: {
    label: 'Team Full',
    classes: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border)]',
  },
  CLOSED_BY_CREATOR: {
    label: 'Team Closed',
    classes: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border)]',
  },
};

const errMsg = (err: unknown) =>
  mapOperationError(err instanceof Error ? err.message : undefined);

export function TeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser, showToast, refreshData } = useApp();

  const [team, setTeam] = useState<Team | null>(null);
  const [requests, setRequests] = useState<TeamJoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [joinSheetOpen, setJoinSheetOpen] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<TeamJoinRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const rawTab = (searchParams.get('tab') || '').toLowerCase();
  const activeTab: DetailTab =
    rawTab === 'requirements' || rawTab === 'members' || rawTab === 'requests'
      ? rawTab
      : 'overview';

  const setActiveTab = (tab: DetailTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'overview') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const loadTeamData = useCallback(
    async (signal?: AbortSignal) => {
      if (!teamId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.getTeamById(teamId, signal);
        setTeam(res.team);
        if (currentUser && res.team.creatorId === currentUser.id) {
          const reqRes = await apiClient.getTeamRequests(teamId, signal);
          setRequests(reqRes.requests);
        } else {
          setRequests([]);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(errMsg(err));
      } finally {
        setLoading(false);
      }
    },
    [teamId, currentUser],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadTeamData(controller.signal);
    return () => controller.abort();
  }, [loadTeamData, reloadNonce]);

  const isCreator = Boolean(team && currentUser && team.creatorId === currentUser.id);
  const effectiveTab: DetailTab =
    activeTab === 'requests' && !isCreator ? 'overview' : activeTab;

  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const resolvedRequests = requests.filter((r) => r.status !== 'PENDING');

  const handlePublish = async () => {
    if (!team || actionBusy) return;
    setActionBusy('publish');
    try {
      const res = await apiClient.publishTeam(team.id);
      setTeam(res.team);
      showToast({
        title: 'Team published',
        description: 'LetJoin students have been notified.',
        variant: 'success',
      });
      void refreshData();
    } catch (err) {
      showToast({
        title: 'Could not publish team',
        description: errMsg(err),
        variant: 'warning',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleCloseTeam = async () => {
    if (!team || actionBusy) return;
    setActionBusy('close');
    try {
      const res = await apiClient.closeTeam(team.id);
      setTeam(res.team);
      const reqRes = await apiClient.getTeamRequests(team.id);
      setRequests(reqRes.requests);
      showToast({
        title: 'Team closed',
        description: 'New join requests are now disabled.',
        variant: 'success',
      });
      void refreshData();
    } catch (err) {
      showToast({
        title: 'Could not close team',
        description: errMsg(err),
        variant: 'warning',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleLeaveTeam = async () => {
    if (!team || actionBusy) return;
    setActionBusy('leave');
    try {
      await apiClient.leaveTeam(team.id);
      showToast({ title: 'You left the team', variant: 'success' });
      setReloadNonce((n) => n + 1);
      void refreshData();
    } catch (err) {
      showToast({
        title: 'Could not leave team',
        description: errMsg(err),
        variant: 'warning',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleRequestJoin = async (roleId: string, message?: string): Promise<boolean> => {
    if (!team) return false;
    try {
      await apiClient.requestToJoinTeam(team.id, { roleId, message });
      showToast({
        title: 'Join request sent',
        description: 'The team creator will review your profile.',
        variant: 'success',
      });
      setReloadNonce((n) => n + 1);
      return true;
    } catch (err) {
      showToast({
        title: 'Request failed',
        description: errMsg(err),
        variant: 'warning',
      });
      if (err instanceof ApiError && (err.code === 'ROLE_FULL' || err.code === 'TEAM_FULL')) {
        setReloadNonce((n) => n + 1);
      }
      return false;
    }
  };

  const handleCancelMyRequest = async () => {
    if (!team?.myJoinRequest || actionBusy) return;
    setActionBusy('cancel-request');
    try {
      await apiClient.cancelTeamRequest(team.myJoinRequest.id);
      showToast({ title: 'Join request cancelled', variant: 'success' });
      setReloadNonce((n) => n + 1);
    } catch (err) {
      showToast({
        title: 'Could not cancel request',
        description: errMsg(err),
        variant: 'warning',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleAcceptRequest = async (req: TeamJoinRequest) => {
    if (!team || actionBusy) return;
    setActionBusy(`accept-${req.id}`);
    try {
      const res = await apiClient.acceptTeamRequest(team.id, req.id);
      setTeam(res.team);
      const reqRes = await apiClient.getTeamRequests(team.id);
      setRequests(reqRes.requests);
      showToast({
        title:
          res.team.status === 'FULL'
            ? 'Member added — Team is now full!'
            : 'Member added to the team',
        variant: 'success',
      });
      void refreshData();
    } catch (err) {
      showToast({
        title: 'Could not accept request',
        description: errMsg(err),
        variant: 'warning',
      });
      if (err instanceof ApiError && (err.code === 'ROLE_FULL' || err.code === 'TEAM_FULL')) {
        setReloadNonce((n) => n + 1);
      }
    } finally {
      setActionBusy(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!team || !rejectTarget || actionBusy) return;
    setActionBusy(`reject-${rejectTarget.id}`);
    try {
      await apiClient.rejectTeamRequest(
        team.id,
        rejectTarget.id,
        rejectReason.trim() || undefined,
      );
      const reqRes = await apiClient.getTeamRequests(team.id);
      setRequests(reqRes.requests);
      setRejectTarget(null);
      setRejectReason('');
      showToast({ title: 'Join request declined' });
    } catch (err) {
      showToast({
        title: 'Could not reject request',
        description: errMsg(err),
        variant: 'warning',
      });
    } finally {
      setActionBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (error || !team) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/teams')}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Teams
        </button>
        <ErrorState
          title="Team unavailable"
          description={error || 'This team does not exist or is no longer visible.'}
          onRetry={() => setReloadNonce((n) => n + 1)}
        />
      </div>
    );
  }

  const statusMeta = STATUS_BADGE[team.status];
  const progressPct =
    team.totalRequired > 0
      ? Math.min(100, Math.round((team.totalFilled / team.totalRequired) * 100))
      : 0;
  const members = team.members ?? [];

  return (
    <div className="space-y-5 pb-20 sm:pb-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/teams')}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Teams
        </button>

        {isCreator && team.status !== 'CLOSED' && (
          <div className="flex items-center gap-2">
            <Link to={`/teams/${team.id}/edit`}>
              <Button variant="secondary" size="sm" leftIcon={<Edit3 className="h-3.5 w-3.5" />}>
                Edit
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Lock className="h-3.5 w-3.5" />}
              disabled={actionBusy !== null}
              onClick={() => setCloseConfirmOpen(true)}
            >
              {actionBusy === 'close' ? 'Closing...' : 'Close Team'}
            </Button>
          </div>
        )}
      </div>

      {/* Header card */}
      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${statusMeta.classes}`}
          >
            {statusMeta.label}
          </span>
          <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
            {team.category}
          </span>
          {team.myJoinRequest?.status === 'PENDING' && (
            <span className="inline-flex items-center rounded-full bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] px-2.5 py-0.5 text-[12px] font-medium">
              Request Pending
            </span>
          )}
          {team.amIMember && !isCreator && (
            <span className="inline-flex items-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent-border)] px-2.5 py-0.5 text-[12px] font-medium">
              Team Member
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
              {team.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-secondary)]">
              <span>
                Created by{' '}
                <Link
                  to={`/students/${team.creator.id}`}
                  className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                >
                  {team.creator.name}
                </Link>
              </span>
              <DepartmentBadge department={team.creator.department} year={team.creator.year} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isCreator && team.status === 'DRAFT' && (
              <Button
                leftIcon={<Send className="h-4 w-4" />}
                disabled={actionBusy !== null}
                onClick={handlePublish}
              >
                {actionBusy === 'publish' ? 'Publishing...' : 'Publish Team'}
              </Button>
            )}

            {!isCreator && team.amIMember && (
              <Button
                variant="secondary"
                leftIcon={<LogOut className="h-4 w-4" />}
                disabled={actionBusy !== null}
                onClick={() => setLeaveConfirmOpen(true)}
              >
                {actionBusy === 'leave' ? 'Leaving...' : 'Leave Team'}
              </Button>
            )}

            {!isCreator && !team.amIMember && team.myJoinRequest?.status === 'PENDING' && (
              <Button
                variant="secondary"
                leftIcon={<X className="h-4 w-4" />}
                disabled={actionBusy !== null}
                onClick={handleCancelMyRequest}
              >
                {actionBusy === 'cancel-request' ? 'Cancelling...' : 'Cancel Request'}
              </Button>
            )}

            {!isCreator && !team.amIMember && team.myJoinRequest?.status !== 'PENDING' && (
              <Button
                leftIcon={<UserPlus className="h-4 w-4" />}
                disabled={team.status !== 'OPEN'}
                onClick={() => setJoinSheetOpen(true)}
              >
                {team.status === 'FULL'
                  ? 'Team Full'
                  : team.status === 'CLOSED'
                    ? 'Team Closed'
                    : 'Request to Join'}
              </Button>
            )}
          </div>
        </div>

        {/* Team Progress */}
        <div className="pt-1 space-y-1.5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
              <Users className="h-4 w-4 text-[var(--text-muted)]" />
              <span className="tabular-nums">
                {team.totalFilled} / {team.totalRequired} members filled
              </span>
            </span>
            <span className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
              {Math.max(0, team.totalRequired - team.totalFilled)} open{' '}
              {team.totalRequired - team.totalFilled === 1 ? 'spot' : 'spots'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                team.status === 'FULL' ? 'bg-[var(--success)]' : 'bg-[var(--accent)]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {(team.startDate || team.deadline || team.expectedDuration) && (
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[12.5px] text-[var(--text-muted)]">
            {team.startDate && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Starts {formatShortDate(team.startDate)}
              </span>
            )}
            {team.deadline && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Deadline {formatShortDate(team.deadline)}
              </span>
            )}
            {team.expectedDuration && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {team.expectedDuration}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Navigation Tabs */}
      <div
        className={`grid gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-1 ${
          isCreator ? 'grid-cols-4' : 'grid-cols-3'
        }`}
        role="tablist"
        aria-label="Team sections"
      >
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'requirements', label: `Roles (${team.roles.length})` },
            { id: 'members', label: `Members (${members.length})` },
            ...(isCreator
              ? [
                  {
                    id: 'requests' as const,
                    label:
                      pendingRequests.length > 0
                        ? `Requests (${pendingRequests.length})`
                        : 'Requests',
                  },
                ]
              : []),
          ] as { id: DetailTab; label: string }[]
        ).map((tab) => {
          const active = effectiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-2.5 py-2 text-[12.5px] sm:text-[13px] font-medium transition-colors cursor-pointer truncate ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {effectiveTab === 'overview' && (
        <div className="space-y-4">
          <div className="surface-card p-5 space-y-4">
            <div>
              <h2 className="text-[14px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
                What we&apos;re building
              </h2>
              <p className="mt-1.5 text-[15px] text-[var(--text-primary)] leading-relaxed">
                {team.building}
              </p>
            </div>

            {team.description && (
              <div className="pt-3 border-t border-[var(--border)]">
                <h2 className="text-[14px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
                  About the team
                </h2>
                <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                  {team.description}
                </p>
              </div>
            )}
          </div>

          <div className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Role Requirements
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('requirements')}
                className="text-[13px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {team.roles.map((role) => (
                <div
                  key={role.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5"
                >
                  <span className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                    {role.name}
                  </span>
                  <span
                    className={`text-[12.5px] font-semibold tabular-nums shrink-0 ${
                      role.openCount === 0
                        ? 'text-[var(--success)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {role.filledCount}/{role.requiredCount} filled
                  </span>
                </div>
              ))}
            </div>
          </div>

          {team.myJoinRequest && !isCreator && !team.amIMember && (
            <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                  Your request for{' '}
                  <span className="font-semibold">{team.myJoinRequest.roleName}</span>
                </div>
                {team.myJoinRequest.rejectionReason && (
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    Note: {team.myJoinRequest.rejectionReason}
                  </p>
                )}
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${
                  REQUEST_STATUS_BADGE[team.myJoinRequest.status].classes
                }`}
              >
                {REQUEST_STATUS_BADGE[team.myJoinRequest.status].label}
              </span>
            </div>
          )}
        </div>
      )}

      {effectiveTab === 'requirements' && (
        <div className="space-y-3">
          {team.roles.map((role) => {
            const isFull = role.openCount === 0;
            const rolePct =
              role.requiredCount > 0
                ? Math.min(100, Math.round((role.filledCount / role.requiredCount) * 100))
                : 0;
            return (
              <div key={role.id} className="surface-card p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                      {role.name}
                    </h3>
                    <p className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                      {role.filledCount} of {role.requiredCount} positions filled
                    </p>
                  </div>

                  {isFull ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)] px-2.5 py-0.5 text-[12px] font-medium">
                      <Check className="h-3.5 w-3.5" />
                      Filled
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent-border)] px-2.5 py-0.5 text-[12px] font-medium tabular-nums">
                      {role.openCount} open
                    </span>
                  )}
                </div>

                <div className="h-1.5 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isFull ? 'bg-[var(--success)]' : 'bg-[var(--accent)]'
                    }`}
                    style={{ width: `${rolePct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {effectiveTab === 'members' && (
        <div className="space-y-3">
          {members.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No members filled yet"
              description="Accepted students and any creator role position will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="surface-card p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/students/${member.userId}`}
                        className="text-[15px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                      >
                        {member.name}
                      </Link>
                      {member.isCreator && (
                        <span className="inline-flex items-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent-border)] px-2 py-0.5 text-[11px] font-medium">
                          Creator
                        </span>
                      )}
                    </div>
                    <DepartmentBadge department={member.department} year={member.year} />
                    <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                      Role: {member.roleName}
                    </div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-2">
                    <AvailabilityBadge status={member.availability} />
                    <Link
                      to={`/students/${member.userId}`}
                      className="text-[12.5px] font-medium text-[var(--accent)] hover:underline"
                    >
                      View profile
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {effectiveTab === 'requests' && isCreator && (
        <div className="space-y-5">
          {pendingRequests.length === 0 && resolvedRequests.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="h-5 w-5" />}
              title="No join requests yet"
              description={
                team.status === 'DRAFT'
                  ? 'Publish your team so LetJoin students can request to join.'
                  : 'Incoming join requests from students will appear here.'
              }
            />
          ) : (
            <>
              {pendingRequests.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-[14px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
                    Pending Requests ({pendingRequests.length})
                  </h2>
                  {pendingRequests.map((req) => (
                    <article key={req.id} className="surface-card p-4 sm:p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/students/${req.userId}`}
                              className="text-[15.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]"
                            >
                              {req.applicant?.name ?? 'Student'}
                            </Link>
                            {req.applicant && (
                              <AvailabilityBadge status={req.applicant.availability} />
                            )}
                          </div>
                          {req.applicant && (
                            <div className="flex flex-wrap items-center gap-3">
                              <DepartmentBadge
                                department={req.applicant.department}
                                year={req.applicant.year}
                              />
                              {req.applicant.hackathonCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-secondary)]">
                                  <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" />
                                  {req.applicant.hackathonCount}{' '}
                                  {req.applicant.hackathonCount === 1 ? 'hackathon' : 'hackathons'}
                                </span>
                              )}
                            </div>
                          )}
                          <div className="text-[13px] text-[var(--text-secondary)] pt-0.5">
                            Requested role:{' '}
                            <span className="font-semibold text-[var(--text-primary)]">
                              {req.roleName}
                            </span>{' '}
                            <span className="text-[var(--text-muted)]">
                              · {formatRelativeTime(req.createdAt)}
                            </span>
                          </div>
                        </div>

                        <Link to={`/students/${req.userId}`} className="shrink-0">
                          <Button variant="secondary" size="sm">
                            View Profile
                          </Button>
                        </Link>
                      </div>

                      {req.applicant && req.applicant.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {req.applicant.skills.slice(0, 8).map((skill) => (
                            <SkillTag key={skill} label={skill} />
                          ))}
                        </div>
                      )}

                      {req.message && (
                        <p className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] px-3.5 py-2.5 text-[13.5px] text-[var(--text-secondary)]">
                          &ldquo;{req.message}&rdquo;
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-[var(--border)]">
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<X className="h-3.5 w-3.5" />}
                          disabled={actionBusy !== null}
                          onClick={() => {
                            setRejectTarget(req);
                            setRejectReason('');
                          }}
                        >
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          leftIcon={<Check className="h-3.5 w-3.5" />}
                          disabled={actionBusy !== null || team.status !== 'OPEN'}
                          onClick={() => handleAcceptRequest(req)}
                        >
                          {actionBusy === `accept-${req.id}` ? 'Accepting...' : 'Accept'}
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {resolvedRequests.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-[14px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
                    Past Requests ({resolvedRequests.length})
                  </h2>
                  {resolvedRequests.map((req) => {
                    const badge = REQUEST_STATUS_BADGE[req.status];
                    return (
                      <div
                        key={req.id}
                        className="surface-card p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/students/${req.userId}`}
                              className="text-[14.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]"
                            >
                              {req.applicant?.name ?? 'Student'}
                            </Link>
                            <span className="text-[12.5px] text-[var(--text-secondary)]">
                              · {req.roleName}
                            </span>
                          </div>
                          {req.rejectionReason && (
                            <p className="text-[12.5px] text-[var(--text-muted)]">
                              Reason: {req.rejectionReason}
                            </p>
                          )}
                        </div>

                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Request Join Sheet */}
      <RequestJoinTeamSheet
        open={joinSheetOpen}
        onClose={() => setJoinSheetOpen(false)}
        team={team}
        onSubmit={handleRequestJoin}
      />

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => {
          if (!actionBusy) setRejectTarget(null);
        }}
        title="Decline Join Request"
        description={
          rejectTarget
            ? `${rejectTarget.applicant?.name ?? 'Student'} · ${rejectTarget.roleName}`
            : undefined
        }
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={actionBusy !== null}
              onClick={() => setRejectTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={actionBusy !== null}
              onClick={handleRejectConfirm}
            >
              {rejectTarget && actionBusy === `reject-${rejectTarget.id}`
                ? 'Declining...'
                : 'Decline Request'}
            </Button>
          </>
        }
      >
        <Textarea
          label="Optional note"
          rows={3}
          maxLength={300}
          placeholder="Let the student know why (optional)..."
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
        />
      </Modal>

      {/* Confirm Close Team */}
      <ConfirmDialog
        open={closeConfirmOpen}
        onClose={() => setCloseConfirmOpen(false)}
        onConfirm={handleCloseTeam}
        title="Close this team?"
        message="Closing the team disables new join requests and notifies any pending applicants that the team is closed."
        confirmLabel="Close Team"
        destructive
      />

      {/* Confirm Leave Team */}
      <ConfirmDialog
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={handleLeaveTeam}
        title="Leave this team?"
        message="Your role position will reopen for other students and the team creator will be notified."
        confirmLabel="Leave Team"
        destructive
      />
    </div>
  );
}
