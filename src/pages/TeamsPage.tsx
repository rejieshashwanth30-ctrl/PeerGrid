import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Compass, Plus, Users } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SearchBar } from '../components/domain/SearchBar';
import { TeamCard } from '../components/domain/TeamCard';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Select } from '../components/ui/Select';
import { CardSkeleton } from '../components/ui/Skeleton';
import { TEAM_CATEGORY_OPTIONS } from '../config/institution';
import { useApp } from '../context/AppContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { apiClient } from '../services/apiClient';
import type { Team, TeamJoinRequest, TeamJoinRequestStatus } from '../types/domain';
import { mapOperationError } from '../utils/authErrors';
import { formatShortDate } from '../utils/date';

type TeamsTab = 'explore' | 'my-teams' | 'my-requests';
const TEAMS_LIMIT = 12;

const REQUEST_STATUS_META: Record<
  TeamJoinRequestStatus,
  { label: string; classes: string }
> = {
  PENDING: {
    label: 'Pending',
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

export function TeamsPage() {
  const { currentUser, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawTab = (searchParams.get('tab') || '').toLowerCase();
  const activeTab: TeamsTab =
    rawTab === 'my-teams'
      ? 'my-teams'
      : rawTab === 'my-requests'
        ? 'my-requests'
        : 'explore';

  const setActiveTab = (tab: TeamsTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'explore') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 280);
  const [category, setCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [exploreTeams, setExploreTeams] = useState<Team[]>([]);
  const [exploreTotal, setExploreTotal] = useState(0);
  const [explorePage, setExplorePage] = useState(1);
  const [exploreHasMore, setExploreHasMore] = useState(false);

  const [myTeams, setMyTeams] = useState<Team[]>([]);
  const [myRequests, setMyRequests] = useState<TeamJoinRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);

    if (activeTab === 'explore') {
      setExplorePage(1);
      apiClient
        .getTeams(
          {
            q: debouncedSearch.trim(),
            category,
            status: statusFilter,
            page: 1,
            limit: TEAMS_LIMIT,
          },
          controller.signal,
        )
        .then((res) => {
          setExploreTeams(res.teams);
          setExploreTotal(res.total);
          setExploreHasMore(res.hasMore);
          setExplorePage(res.page);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setFetchError("We're having trouble loading teams right now.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } else if (activeTab === 'my-teams') {
      apiClient
        .getMyTeams(controller.signal)
        .then((res) => setMyTeams(res.teams))
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setFetchError("We're having trouble loading your teams right now.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } else {
      apiClient
        .getMyTeamRequests(controller.signal)
        .then((res) => setMyRequests(res.requests))
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setFetchError("We're having trouble loading your team requests right now.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }

    return () => {
      controller.abort();
    };
  }, [activeTab, debouncedSearch, category, statusFilter, reloadNonce]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !exploreHasMore) return;
    setLoadingMore(true);
    try {
      const res = await apiClient.getTeams({
        q: debouncedSearch.trim(),
        category,
        status: statusFilter,
        page: explorePage + 1,
        limit: TEAMS_LIMIT,
      });
      setExploreTeams((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return [...prev, ...res.teams.filter((t) => !seen.has(t.id))];
      });
      setExploreTotal(res.total);
      setExploreHasMore(res.hasMore);
      setExplorePage(res.page);
    } catch {
      showToast({ title: 'Could not load more teams', variant: 'warning' });
    } finally {
      setLoadingMore(false);
    }
  }, [
    category,
    debouncedSearch,
    exploreHasMore,
    explorePage,
    loadingMore,
    showToast,
    statusFilter,
  ]);

  const handleCancelRequest = async (requestId: string) => {
    if (cancellingId) return;
    setCancellingId(requestId);
    try {
      await apiClient.cancelTeamRequest(requestId);
      setMyRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: 'CANCELLED' } : r)),
      );
      showToast({ title: 'Join request cancelled' });
    } catch (err) {
      showToast({
        title: 'Could not cancel request',
        description: mapOperationError((err as Error).message),
        variant: 'warning',
      });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Teams</h1>
          <p className="mt-1 text-[14.5px] text-[var(--text-secondary)]">
            Create a team room, define open roles, or request to join active teams.
          </p>
        </div>

        <Link to="/teams/new" className="shrink-0 w-full sm:w-auto">
          <Button variant="primary" size="md" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
            Create a Team
          </Button>
        </Link>
      </header>

      {/* Mobile-first Tabs */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] max-w-lg"
        role="tablist"
        aria-label="Teams sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'explore'}
          onClick={() => setActiveTab('explore')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'explore'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Explore</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'my-teams'}
          onClick={() => setActiveTab('my-teams')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'my-teams'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>My Teams</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'my-requests'}
          onClick={() => setActiveTab('my-requests')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'my-requests'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          <span>My Requests</span>
        </button>
      </div>

      {activeTab === 'explore' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_170px_150px] gap-2.5">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search teams by name, project, or role"
              ariaLabel="Search teams"
            />
            <Select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: 'All', label: 'All Categories' },
                ...TEAM_CATEGORY_OPTIONS.map((c) => ({ value: c, label: c })),
              ]}
            />
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'All', label: 'All Statuses' },
                { value: 'OPEN', label: 'Open Only' },
                { value: 'FULL', label: 'Full Teams' },
              ]}
            />
          </div>

          {loading && exploreTeams.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : fetchError && exploreTeams.length === 0 ? (
            <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
          ) : exploreTeams.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {exploreTeams.map((team) => (
                  <TeamCard
                    key={team.id}
                    team={team}
                    isMine={currentUser?.id === team.creatorId}
                  />
                ))}
              </div>
              {exploreHasMore && (
                <div className="flex justify-center pt-1">
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore
                      ? 'Loading...'
                      : `Load more teams (${exploreTeams.length} of ${exploreTotal})`}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No teams are looking for members right now."
              description="Create a team and define the roles you need to get started."
              actionLabel="Create a Team"
              onAction={() => navigate('/teams/new')}
            />
          )}
        </div>
      )}

      {activeTab === 'my-teams' && (
        loading && myTeams.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : fetchError && myTeams.length === 0 ? (
          <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
        ) : myTeams.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myTeams.map((team) => (
              <TeamCard
                key={team.id}
                team={team}
                isMine={currentUser?.id === team.creatorId}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="You haven't created or joined a team yet."
            description="Create a team to recruit members or request to join an open team."
            actionLabel="Create a Team"
            onAction={() => navigate('/teams/new')}
          />
        )
      )}

      {activeTab === 'my-requests' && (
        loading && myRequests.length === 0 ? (
          <div className="space-y-3">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : fetchError && myRequests.length === 0 ? (
          <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
        ) : myRequests.length > 0 ? (
          <div className="space-y-3">
            {myRequests.map((reqItem) => {
              const badge = REQUEST_STATUS_META[reqItem.status];
              return (
                <article
                  key={reqItem.id}
                  className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
                        Role: {reqItem.roleName}
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)]">
                        {formatShortDate(reqItem.createdAt)}
                      </span>
                    </div>

                    <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)] truncate">
                      <Link
                        to={`/teams/${reqItem.teamId}`}
                        className="hover:text-[var(--accent)] transition-colors"
                      >
                        {reqItem.teamName}
                      </Link>
                    </h2>

                    {reqItem.message && (
                      <p className="text-[13px] text-[var(--text-secondary)] line-clamp-2">
                        &ldquo;{reqItem.message}&rdquo;
                      </p>
                    )}

                    {reqItem.rejectionReason && (
                      <p className="text-[12.5px] text-[var(--text-muted)]">
                        Note: {reqItem.rejectionReason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link to={`/teams/${reqItem.teamId}`}>
                      <Button variant="secondary" size="sm">
                        View Team
                      </Button>
                    </Link>
                    {reqItem.status === 'PENDING' && (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={cancellingId === reqItem.id}
                        onClick={() => handleCancelRequest(reqItem.id)}
                      >
                        {cancellingId === reqItem.id ? 'Cancelling...' : 'Cancel Request'}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardList className="h-5 w-5" />}
            title="You haven't requested to join any teams yet."
            description="Browse open teams and request the role you'd like to contribute to."
            actionLabel="Explore Teams"
            onAction={() => setActiveTab('explore')}
          />
        )
      )}
    </div>
  );
}
