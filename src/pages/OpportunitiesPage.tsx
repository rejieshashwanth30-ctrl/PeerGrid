import { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, Handshake, Plus, Sparkles } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CreatePostSheet } from '../components/domain/CreatePostSheet';
import { FilterBar } from '../components/domain/FilterBar';
import { FilterDrawer } from '../components/domain/FilterDrawer';
import { OpportunityCard } from '../components/domain/OpportunityCard';
import { SearchBar } from '../components/domain/SearchBar';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Select } from '../components/ui/Select';
import { CardSkeleton } from '../components/ui/Skeleton';
import { OPPORTUNITY_AVAILABILITY_OPTIONS, OPPORTUNITY_TYPE_OPTIONS } from '../config/institution';
import { useApp } from '../context/AppContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { apiClient } from '../services/apiClient';
import type {
  DepartmentCode,
  Opportunity,
  OpportunityAvailability,
  OpportunitySort,
  OpportunityType,
  PostKind,
  YearOfStudy,
} from '../types/domain';

const PAGE_LIMIT = 12;

export function OpportunitiesPage() {
  const { institution, dismissedOpportunityIds } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialSort = (searchParams.get('sort') as OpportunitySort) || 'newest';
  const rawKind = (searchParams.get('kind') || '').toUpperCase();
  const postKind: PostKind | 'All' =
    rawKind === 'INVITE' ? 'INVITE' : rawKind === 'INTERESTED' ? 'INTERESTED' : 'All';

  const setPostKind = (nextKind: PostKind | 'All') => {
    const next = new URLSearchParams(searchParams);
    if (nextKind === 'All') {
      next.delete('kind');
    } else {
      next.set('kind', nextKind);
    }
    setSearchParams(next, { replace: true });
  };

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 280);
  const [type, setType] = useState<OpportunityType | 'All'>('All');
  const [department, setDepartment] = useState<DepartmentCode | 'All'>('All');
  const [year, setYear] = useState<YearOfStudy | 'All'>('All');
  const [selectedSkill, setSelectedSkill] = useState<string>('All');
  const [availability, setAvailability] = useState<OpportunityAvailability | 'All'>('All');
  const [sort, setSort] = useState<OpportunitySort>(initialSort);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [postSheetOpen, setPostSheetOpen] = useState(false);

  const [items, setItems] = useState<Opportunity[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (type !== 'All') count++;
    if (department !== 'All') count++;
    if (year !== 'All') count++;
    if (selectedSkill !== 'All') count++;
    if (availability !== 'All') count++;
    return count;
  }, [type, department, year, selectedSkill, availability]);

  const resetFilters = () => {
    setSearch('');
    setType('All');
    setDepartment('All');
    setYear('All');
    setSelectedSkill('All');
    setAvailability('All');
    setSort('newest');
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);
    setPage(1);

    apiClient
      .getOpportunities(
        {
          postKind,
          q: debouncedSearch.trim(),
          type,
          department,
          year,
          skill: selectedSkill,
          availability,
          sort,
          page: 1,
          limit: PAGE_LIMIT,
        },
        controller.signal,
      )
      .then((res) => {
        setItems(res.opportunities);
        setTotal(res.total);
        setHasMore(res.hasMore);
        setPage(res.page);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFetchError("We're having trouble loading this right now. Please try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [postKind, debouncedSearch, type, department, year, selectedSkill, availability, sort, reloadNonce]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const res = await apiClient.getOpportunities({
        postKind,
        q: debouncedSearch.trim(),
        type,
        department,
        year,
        skill: selectedSkill,
        availability,
        sort,
        page: nextPage,
        limit: PAGE_LIMIT,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        const added = res.opportunities.filter((o) => !seen.has(o.id));
        return [...prev, ...added];
      });
      setTotal(res.total);
      setHasMore(res.hasMore);
      setPage(res.page);
    } catch {
      setFetchError("We're having trouble loading more posts right now.");
    } finally {
      setLoadingMore(false);
    }
  }, [
    availability,
    debouncedSearch,
    department,
    hasMore,
    loadingMore,
    page,
    postKind,
    selectedSkill,
    sort,
    type,
    year,
  ]);

  const visibleOpportunities = useMemo(
    () => items.filter((o) => !dismissedOpportunityIds.includes(o.id)),
    [items, dismissedOpportunityIds],
  );

  const filterFields = (
    <>
      <Select
        label="Category"
        value={type}
        onChange={(e) => setType(e.target.value as OpportunityType | 'All')}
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
        value={availability}
        onChange={(e) => setAvailability(e.target.value as OpportunityAvailability | 'All')}
        options={[
          { value: 'All', label: 'Any Timeline' },
          ...OPPORTUNITY_AVAILABILITY_OPTIONS.map((a) => ({ value: a, label: a })),
        ]}
      />
    </>
  );

  const sortSelect = (
    <div className="w-38 sm:w-42">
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
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Invites &amp; Interested</h1>
          <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
            Find teams inviting collaborators or students ready to join opportunities.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => setPostSheetOpen(true)}
          leftIcon={<Plus className="h-4 w-4" />}
          className="shrink-0 w-full sm:w-auto"
        >
          Create Post
        </Button>
      </header>

      {/* Segmented filter tabs: All | Invites | Interested */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] max-w-md"
        role="tablist"
        aria-label="Filter by post intent"
      >
        <button
          type="button"
          role="tab"
          aria-selected={postKind === 'All'}
          onClick={() => setPostKind('All')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            postKind === 'All'
              ? 'bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={postKind === 'INVITE'}
          onClick={() => setPostKind('INVITE')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            postKind === 'INVITE'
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
          aria-selected={postKind === 'INTERESTED'}
          onClick={() => setPostKind('INTERESTED')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            postKind === 'INTERESTED'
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
          placeholder="Search by title, role, skill or department"
          ariaLabel="Search Invites and Interested posts"
        />

        <FilterBar
          activeFilterCount={activeFilterCount}
          onReset={resetFilters}
          onOpenMobileDrawer={() => setDrawerOpen(true)}
          rightSlot={sortSelect}
        >
          {filterFields}
        </FilterBar>
      </div>

      {loading && visibleOpportunities.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : fetchError && visibleOpportunities.length === 0 ? (
        <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
      ) : visibleOpportunities.length > 0 ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleOpportunities.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-1">
              <Button
                variant="secondary"
                size="md"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading...' : `Load more (${items.length} of ${total})`}
              </Button>
            </div>
          )}
        </div>
      ) : activeFilterCount > 0 || debouncedSearch.trim() ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No posts match your filters."
          description="Try adjusting your category, department, year or skill filters."
          actionLabel="Reset Filters"
          onAction={resetFilters}
        />
      ) : (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title={
            postKind === 'INTERESTED'
              ? 'No Interested posts yet.'
              : postKind === 'INVITE'
                ? 'No Invites yet.'
                : 'No posts yet.'
          }
          description="Be the first to post one."
          actionLabel={
            postKind === 'INTERESTED'
              ? 'Post Interest'
              : postKind === 'INVITE'
                ? 'Post an Invite'
                : 'Create a Post'
          }
          onAction={() =>
            postKind === 'All'
              ? setPostSheetOpen(true)
              : navigate(`/opportunities/new?kind=${postKind}`)
          }
        />
      )}

      <FilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onReset={resetFilters}
        title="Filter Posts"
      >
        {filterFields}
      </FilterDrawer>

      <CreatePostSheet open={postSheetOpen} onClose={() => setPostSheetOpen(false)} />
    </div>
  );
}
