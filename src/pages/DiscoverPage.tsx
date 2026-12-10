import { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, Handshake, Plus, Sparkles, Users, UsersRound } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ConnectSheet } from '../components/domain/ConnectSheet';
import { FilterBar } from '../components/domain/FilterBar';
import { FilterDrawer } from '../components/domain/FilterDrawer';
import { OpportunityCard } from '../components/domain/OpportunityCard';
import { SearchBar } from '../components/domain/SearchBar';
import { SkillTag } from '../components/domain/SkillTag';
import { StudentCard } from '../components/domain/StudentCard';
import { TeamCard } from '../components/domain/TeamCard';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Select } from '../components/ui/Select';
import { CardSkeleton } from '../components/ui/Skeleton';
import {
  AVAILABILITY_OPTIONS,
  INTEREST_OPTIONS,
  OPPORTUNITY_AVAILABILITY_OPTIONS,
  OPPORTUNITY_TYPE_OPTIONS,
  TEAM_CATEGORY_OPTIONS,
} from '../config/institution';
import { useApp } from '../context/AppContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { apiClient } from '../services/apiClient';
import type {
  AvailabilityStatus,
  DepartmentCode,
  InterestCategory,
  Opportunity,
  OpportunityAvailability,
  OpportunitySort,
  OpportunityType,
  Student,
  Team,
  YearOfStudy,
} from '../types/domain';

type DiscoverTab = 'students' | 'teams' | 'invites' | 'interested';
const STUDENTS_LIMIT = 18;
const POSTS_LIMIT = 12;
const TEAMS_LIMIT = 12;

export function DiscoverPage() {
  const { currentUser, institution, dismissedOpportunityIds } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawTab = (searchParams.get('tab') || '').toLowerCase();
  const activeTab: DiscoverTab =
    rawTab === 'teams'
      ? 'teams'
      : rawTab === 'invites'
        ? 'invites'
        : rawTab === 'interested'
          ? 'interested'
          : 'students';

  const setActiveTab = (tab: DiscoverTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'students') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    setSearchParams(next, { replace: true });
  };

  const search = searchParams.get('q') ?? '';
  const debouncedSearch = useDebouncedValue(search, 280);

  const setSearch = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set('q', value);
    } else {
      next.delete('q');
    }
    setSearchParams(next, { replace: true });
  };

  // Shared filters
  const [department, setDepartment] = useState<DepartmentCode | 'All'>('All');
  const [year, setYear] = useState<YearOfStudy | 'All'>('All');
  const [selectedSkill, setSelectedSkill] = useState<string>('All');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Student-only filters
  const [interestedIn, setInterestedIn] = useState<InterestCategory | 'All'>('All');
  const [availability, setAvailability] = useState<AvailabilityStatus | 'All'>('All');
  const [minHackathons, setMinHackathons] = useState<number>(0);

  // Post-only filters
  const [postType, setPostType] = useState<OpportunityType | 'All'>('All');
  const [postAvailability, setPostAvailability] = useState<OpportunityAvailability | 'All'>('All');
  const [sort, setSort] = useState<OpportunitySort>('newest');

  // Student results
  const [students, setStudents] = useState<Student[]>([]);
  const [studentsTotal, setStudentsTotal] = useState(0);
  const [studentsPage, setStudentsPage] = useState(1);
  const [studentsHasMore, setStudentsHasMore] = useState(false);
  const [connectTarget, setConnectTarget] = useState<Student | null>(null);

  // Post results (Invites / Interested)
  const [posts, setPosts] = useState<Opportunity[]>([]);
  const [postsTotal, setPostsTotal] = useState(0);
  const [postsPage, setPostsPage] = useState(1);
  const [postsHasMore, setPostsHasMore] = useState(false);

  // Team filters & results
  const [teamCategory, setTeamCategory] = useState<string>('All');
  const [teamStatus, setTeamStatus] = useState<string>('All');
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamsTotal, setTeamsTotal] = useState(0);
  const [teamsPage, setTeamsPage] = useState(1);
  const [teamsHasMore, setTeamsHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const activeFilterCount = useMemo(() => {
    if (activeTab === 'teams') {
      let count = 0;
      if (teamCategory !== 'All') count++;
      if (teamStatus !== 'All') count++;
      return count;
    }
    let count = 0;
    if (department !== 'All') count++;
    if (year !== 'All') count++;
    if (selectedSkill !== 'All') count++;
    if (activeTab === 'students') {
      if (interestedIn !== 'All') count++;
      if (availability !== 'All') count++;
      if (minHackathons > 0) count++;
    } else {
      if (postType !== 'All') count++;
      if (postAvailability !== 'All') count++;
    }
    return count;
  }, [
    activeTab,
    availability,
    department,
    interestedIn,
    minHackathons,
    postAvailability,
    postType,
    selectedSkill,
    teamCategory,
    teamStatus,
    year,
  ]);

  const resetFilters = () => {
    setSearch('');
    setDepartment('All');
    setYear('All');
    setSelectedSkill('All');
    setInterestedIn('All');
    setAvailability('All');
    setMinHackathons(0);
    setPostType('All');
    setPostAvailability('All');
    setTeamCategory('All');
    setTeamStatus('All');
    setSort('newest');
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);

    if (activeTab === 'students') {
      setStudentsPage(1);
      apiClient
        .getStudents(
          {
            q: debouncedSearch.trim(),
            department,
            year,
            skill: selectedSkill,
            interestedIn,
            availability,
            minHackathons: minHackathons > 0 ? minHackathons : undefined,
            page: 1,
            limit: STUDENTS_LIMIT,
          },
          controller.signal,
        )
        .then((res) => {
          setStudents(res.students);
          setStudentsTotal(res.total);
          setStudentsHasMore(res.hasMore);
          setStudentsPage(res.page);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setFetchError("We're having trouble loading this right now. Please try again.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } else if (activeTab === 'teams') {
      setTeamsPage(1);
      apiClient
        .getTeams(
          {
            q: debouncedSearch.trim(),
            category: teamCategory,
            status: teamStatus,
            page: 1,
            limit: TEAMS_LIMIT,
          },
          controller.signal,
        )
        .then((res) => {
          setTeams(res.teams);
          setTeamsTotal(res.total);
          setTeamsHasMore(res.hasMore);
          setTeamsPage(res.page);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setFetchError("We're having trouble loading this right now. Please try again.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } else {
      setPostsPage(1);
      apiClient
        .getOpportunities(
          {
            postKind: activeTab === 'invites' ? 'INVITE' : 'INTERESTED',
            q: debouncedSearch.trim(),
            type: postType,
            department,
            year,
            skill: selectedSkill,
            availability: postAvailability,
            sort,
            page: 1,
            limit: POSTS_LIMIT,
          },
          controller.signal,
        )
        .then((res) => {
          setPosts(res.opportunities);
          setPostsTotal(res.total);
          setPostsHasMore(res.hasMore);
          setPostsPage(res.page);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setFetchError("We're having trouble loading this right now. Please try again.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }

    return () => {
      controller.abort();
    };
  }, [
    activeTab,
    availability,
    debouncedSearch,
    department,
    interestedIn,
    minHackathons,
    postAvailability,
    postType,
    reloadNonce,
    selectedSkill,
    sort,
    teamCategory,
    teamStatus,
    year,
  ]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore) return;
    if (activeTab === 'students') {
      if (!studentsHasMore) return;
      setLoadingMore(true);
      try {
        const res = await apiClient.getStudents({
          q: debouncedSearch.trim(),
          department,
          year,
          skill: selectedSkill,
          interestedIn,
          availability,
          minHackathons: minHackathons > 0 ? minHackathons : undefined,
          page: studentsPage + 1,
          limit: STUDENTS_LIMIT,
        });
        setStudents((prev) => {
          const seen = new Set(prev.map((s) => s.id));
          return [...prev, ...res.students.filter((s) => !seen.has(s.id))];
        });
        setStudentsTotal(res.total);
        setStudentsHasMore(res.hasMore);
        setStudentsPage(res.page);
      } catch {
        setFetchError("We're having trouble loading more students right now.");
      } finally {
        setLoadingMore(false);
      }
    } else if (activeTab === 'teams') {
      if (!teamsHasMore) return;
      setLoadingMore(true);
      try {
        const res = await apiClient.getTeams({
          q: debouncedSearch.trim(),
          category: teamCategory,
          status: teamStatus,
          page: teamsPage + 1,
          limit: TEAMS_LIMIT,
        });
        setTeams((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          return [...prev, ...res.teams.filter((t) => !seen.has(t.id))];
        });
        setTeamsTotal(res.total);
        setTeamsHasMore(res.hasMore);
        setTeamsPage(res.page);
      } catch {
        setFetchError("We're having trouble loading more teams right now.");
      } finally {
        setLoadingMore(false);
      }
    } else {
      if (!postsHasMore) return;
      setLoadingMore(true);
      try {
        const res = await apiClient.getOpportunities({
          postKind: activeTab === 'invites' ? 'INVITE' : 'INTERESTED',
          q: debouncedSearch.trim(),
          type: postType,
          department,
          year,
          skill: selectedSkill,
          availability: postAvailability,
          sort,
          page: postsPage + 1,
          limit: POSTS_LIMIT,
        });
        setPosts((prev) => {
          const seen = new Set(prev.map((o) => o.id));
          return [...prev, ...res.opportunities.filter((o) => !seen.has(o.id))];
        });
        setPostsTotal(res.total);
        setPostsHasMore(res.hasMore);
        setPostsPage(res.page);
      } catch {
        setFetchError("We're having trouble loading more posts right now.");
      } finally {
        setLoadingMore(false);
      }
    }
  }, [
    activeTab,
    availability,
    debouncedSearch,
    department,
    interestedIn,
    loadingMore,
    minHackathons,
    postAvailability,
    postType,
    postsHasMore,
    postsPage,
    selectedSkill,
    sort,
    studentsHasMore,
    studentsPage,
    teamCategory,
    teamStatus,
    teamsHasMore,
    teamsPage,
    year,
  ]);

  const visiblePosts = useMemo(
    () => posts.filter((o) => !dismissedOpportunityIds.includes(o.id)),
    [posts, dismissedOpportunityIds],
  );

  const studentFilterFields = (
    <>
      <Select
        label="Department"
        value={department}
        onChange={(e) => setDepartment(e.target.value as DepartmentCode | 'All')}
        options={[
          { value: 'All', label: 'All Departments' },
          ...institution.departments.map((d) => ({ value: d, label: d })),
        ]}
      />
      <Select
        label="Year"
        value={year}
        onChange={(e) => setYear(e.target.value as YearOfStudy | 'All')}
        options={[
          { value: 'All', label: 'All Years' },
          ...institution.years.map((y) => ({ value: y, label: `${y} Year` })),
        ]}
      />
      <Select
        label="Skills"
        value={selectedSkill}
        onChange={(e) => setSelectedSkill(e.target.value)}
        options={[
          { value: 'All', label: 'All Skills' },
          ...institution.skillsCatalog.map((s) => ({ value: s, label: s })),
        ]}
      />
      <Select
        label="Interested In"
        value={interestedIn}
        onChange={(e) => setInterestedIn(e.target.value as InterestCategory | 'All')}
        options={[
          { value: 'All', label: 'Any Interest' },
          ...INTEREST_OPTIONS.map((i) => ({ value: i, label: i })),
        ]}
      />
      <Select
        label="Availability"
        value={availability}
        onChange={(e) => setAvailability(e.target.value as AvailabilityStatus | 'All')}
        options={[
          { value: 'All', label: 'All Statuses' },
          ...AVAILABILITY_OPTIONS.map((a) => ({ value: a, label: a })),
        ]}
      />
      <Select
        label="Hackathons"
        value={String(minHackathons)}
        onChange={(e) => setMinHackathons(Number(e.target.value))}
        options={[
          { value: '0', label: 'Any Experience' },
          { value: '1', label: '1+ Hackathons' },
          { value: '3', label: '3+ Hackathons' },
        ]}
      />
    </>
  );

  const postFilterFields = (
    <>
      <Select
        label="Category"
        value={postType}
        onChange={(e) => setPostType(e.target.value as OpportunityType | 'All')}
        options={[
          { value: 'All', label: 'All Categories' },
          ...OPPORTUNITY_TYPE_OPTIONS.map((t) => ({ value: t, label: t })),
        ]}
      />
      <Select
        label="Department"
        value={department}
        onChange={(e) => setDepartment(e.target.value as DepartmentCode | 'All')}
        options={[
          { value: 'All', label: 'All Departments' },
          ...institution.departments.map((d) => ({ value: d, label: d })),
        ]}
      />
      <Select
        label="Year"
        value={year}
        onChange={(e) => setYear(e.target.value as YearOfStudy | 'All')}
        options={[
          { value: 'All', label: 'All Years' },
          ...institution.years.map((y) => ({ value: y, label: `${y} Year` })),
        ]}
      />
      <Select
        label="Skills"
        value={selectedSkill}
        onChange={(e) => setSelectedSkill(e.target.value)}
        options={[
          { value: 'All', label: 'All Skills' },
          ...institution.skillsCatalog.map((s) => ({ value: s, label: s })),
        ]}
      />
      <Select
        label="Availability"
        value={postAvailability}
        onChange={(e) => setPostAvailability(e.target.value as OpportunityAvailability | 'All')}
        options={[
          { value: 'All', label: 'Any Timeline' },
          ...OPPORTUNITY_AVAILABILITY_OPTIONS.map((a) => ({ value: a, label: a })),
        ]}
      />
    </>
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">Discover</h1>
        <p className="mt-1 text-[14.5px] text-[var(--text-secondary)]">
          Browse students, active Invites, and Interested peers across SKCET departments.
        </p>
      </header>

      {/* Mobile-first Segmented Control */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] max-w-xl"
        role="tablist"
        aria-label="Discover mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'students'}
          onClick={() => setActiveTab('students')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'students'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Students</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'teams'}
          onClick={() => setActiveTab('teams')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'teams'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <UsersRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Teams</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'invites'}
          onClick={() => setActiveTab('invites')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'invites'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Invites</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'interested'}
          onClick={() => setActiveTab('interested')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'interested'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Interested</span>
        </button>
      </div>

      <div className="space-y-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder={
            activeTab === 'students'
              ? 'Search students by name, skill or department'
              : activeTab === 'teams'
                ? 'Search teams by name, role or topic'
                : `Search ${activeTab === 'invites' ? 'Invites' : 'Interested posts'} by title, skill or department`
          }
          ariaLabel="Search discovery results"
        />

        <FilterBar
          activeFilterCount={activeFilterCount}
          onReset={resetFilters}
          onOpenMobileDrawer={() => setDrawerOpen(true)}
          rightSlot={
            activeTab === 'students' ? (
              <span className="text-[13px] font-medium text-[var(--text-muted)] shrink-0">
                {studentsTotal} {studentsTotal === 1 ? 'student' : 'students'}
              </span>
            ) : activeTab === 'teams' ? (
              <Link to="/teams/new" className="shrink-0">
                <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                  Create a Team
                </Button>
              </Link>
            ) : (
              <div className="w-36 sm:w-40">
                <Select
                  aria-label="Sort posts"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as OpportunitySort)}
                  options={[
                    { value: 'newest', label: 'Sort: Newest' },
                    { value: 'relevant', label: 'Sort: Most Relevant' },
                    { value: 'expiring_soon', label: 'Sort: Expiring Soon' },
                  ]}
                />
              </div>
            )
          }
        >
          {activeTab === 'students' ? (
            studentFilterFields
          ) : activeTab === 'teams' ? (
            <>
              <Select
                label="Category"
                value={teamCategory}
                onChange={(e) => setTeamCategory(e.target.value)}
                options={[
                  { value: 'All', label: 'All Categories' },
                  ...TEAM_CATEGORY_OPTIONS.map((c) => ({ value: c, label: c })),
                ]}
              />
              <Select
                label="Status"
                value={teamStatus}
                onChange={(e) => setTeamStatus(e.target.value)}
                options={[
                  { value: 'All', label: 'Open & Full' },
                  { value: 'OPEN', label: 'Open Only' },
                  { value: 'FULL', label: 'Full Teams' },
                ]}
              />
            </>
          ) : (
            postFilterFields
          )}
        </FilterBar>

        {activeTab !== 'teams' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {(['All', 'AI/ML', 'Flutter', 'Python', 'React', 'UI/UX', 'IoT', 'Robotics'] as const).map(
              (skill) => (
                <SkillTag
                  key={skill}
                  label={skill === 'All' ? 'All Skills' : skill}
                  selected={selectedSkill === skill}
                  onClick={() => setSelectedSkill(selectedSkill === skill ? 'All' : skill)}
                />
              ),
            )}
          </div>
        )}
      </div>

      {activeTab === 'students' ? (
        loading && students.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : fetchError && students.length === 0 ? (
          <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
        ) : students.length > 0 ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {students.map((student) => (
                <StudentCard
                  key={student.id}
                  student={student}
                  onConnect={(target) => setConnectTarget(target)}
                />
              ))}
            </div>

            {studentsHasMore && (
              <div className="flex justify-center pt-1">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore
                    ? 'Loading...'
                    : `Load more students (${students.length} of ${studentsTotal})`}
                </Button>
              </div>
            )}
          </div>
        ) : activeFilterCount > 0 || debouncedSearch.trim() ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No students found."
            description="Try changing your filters."
            actionLabel="Reset Filters"
            onAction={resetFilters}
          />
        ) : (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No students found."
            description="Students from SKCET who complete their profile will appear here."
          />
        )
      ) : activeTab === 'teams' ? (
        loading && teams.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : fetchError && teams.length === 0 ? (
          <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
        ) : teams.length > 0 ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {teams.map((team) => (
                <TeamCard
                  key={team.id}
                  team={team}
                  isMine={currentUser?.id === team.creatorId}
                />
              ))}
            </div>

            {teamsHasMore && (
              <div className="flex justify-center pt-1">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Loading...' : `Load more teams (${teams.length} of ${teamsTotal})`}
                </Button>
              </div>
            )}
          </div>
        ) : activeFilterCount > 0 || debouncedSearch.trim() ? (
          <EmptyState
            icon={<UsersRound className="h-5 w-5" />}
            title="No teams match your filters."
            description="Try adjusting your category, status, or search query."
            actionLabel="Reset Filters"
            onAction={resetFilters}
          />
        ) : (
          <EmptyState
            icon={<UsersRound className="h-5 w-5" />}
            title="No active teams yet."
            description="Create a team and define the roles you need to get started."
            actionLabel="Create a Team"
            onAction={() => navigate('/teams/new')}
          />
        )
      ) : loading && visiblePosts.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : fetchError && visiblePosts.length === 0 ? (
        <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
      ) : visiblePosts.length > 0 ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visiblePosts.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp} />
            ))}
          </div>

          {postsHasMore && (
            <div className="flex justify-center pt-1">
              <Button
                variant="secondary"
                size="md"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading...' : `Load more (${posts.length} of ${postsTotal})`}
              </Button>
            </div>
          )}
        </div>
      ) : activeFilterCount > 0 || debouncedSearch.trim() ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title={`No ${activeTab === 'invites' ? 'Invites' : 'Interested posts'} match your filters.`}
          description="Try adjusting your filters or search query."
          actionLabel="Reset Filters"
          onAction={resetFilters}
        />
      ) : (
        <EmptyState
          icon={activeTab === 'invites' ? <Handshake className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          title={activeTab === 'invites' ? 'No active Invites yet.' : 'No Interested posts yet.'}
          description={
            activeTab === 'invites'
              ? 'Be the first to invite collaborators for a hackathon, research, or project.'
              : 'Let Invite creators know what opportunities you want to join.'
          }
          actionLabel={activeTab === 'invites' ? 'Post an Invite' : 'Post Interest'}
          onAction={() =>
            navigate(`/opportunities/new?kind=${activeTab === 'invites' ? 'INVITE' : 'INTERESTED'}`)
          }
        />
      )}

      <FilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onReset={resetFilters}
        title={
          activeTab === 'students'
            ? 'Filter Students'
            : activeTab === 'teams'
              ? 'Filter Teams'
              : 'Filter Posts'
        }
      >
        {activeTab === 'students' ? (
          studentFilterFields
        ) : activeTab === 'teams' ? (
          <>
            <Select
              label="Category"
              value={teamCategory}
              onChange={(e) => setTeamCategory(e.target.value)}
              options={[
                { value: 'All', label: 'All Categories' },
                ...TEAM_CATEGORY_OPTIONS.map((c) => ({ value: c, label: c })),
              ]}
            />
            <Select
              label="Status"
              value={teamStatus}
              onChange={(e) => setTeamStatus(e.target.value)}
              options={[
                { value: 'All', label: 'Open & Full' },
                { value: 'OPEN', label: 'Open Only' },
                { value: 'FULL', label: 'Full Teams' },
              ]}
            />
          </>
        ) : (
          postFilterFields
        )}
      </FilterDrawer>

      <ConnectSheet
        open={Boolean(connectTarget)}
        onClose={() => setConnectTarget(null)}
        target={connectTarget}
      />
    </div>
  );
}
