import { useCallback, useEffect, useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { FilterBar } from '../components/domain/FilterBar';
import { FilterDrawer } from '../components/domain/FilterDrawer';
import { SearchBar } from '../components/domain/SearchBar';
import { SkillTag } from '../components/domain/SkillTag';
import { StudentCard } from '../components/domain/StudentCard';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Select } from '../components/ui/Select';
import { CardSkeleton } from '../components/ui/Skeleton';
import { AVAILABILITY_OPTIONS, INTEREST_OPTIONS } from '../config/institution';
import { useApp } from '../context/AppContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { apiClient } from '../services/apiClient';
import type {
  AvailabilityStatus,
  DepartmentCode,
  InterestCategory,
  Student,
  YearOfStudy,
} from '../types/domain';

const PAGE_LIMIT = 18;

export function DiscoverPage() {
  const { institution } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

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

  const [department, setDepartment] = useState<DepartmentCode | 'All'>('All');
  const [year, setYear] = useState<YearOfStudy | 'All'>('All');
  const [selectedSkill, setSelectedSkill] = useState<string>('All');
  const [interestedIn, setInterestedIn] = useState<InterestCategory | 'All'>('All');
  const [availability, setAvailability] = useState<AvailabilityStatus | 'All'>('All');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (department !== 'All') count++;
    if (year !== 'All') count++;
    if (selectedSkill !== 'All') count++;
    if (interestedIn !== 'All') count++;
    if (availability !== 'All') count++;
    return count;
  }, [department, year, selectedSkill, interestedIn, availability]);

  const resetFilters = () => {
    setSearch('');
    setDepartment('All');
    setYear('All');
    setSelectedSkill('All');
    setInterestedIn('All');
    setAvailability('All');
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);
    setPage(1);

    apiClient
      .getStudents(
        {
          q: debouncedSearch.trim(),
          department,
          year,
          skill: selectedSkill,
          interestedIn,
          availability,
          page: 1,
          limit: PAGE_LIMIT,
        },
        controller.signal,
      )
      .then((res) => {
        setStudents(res.students);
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
  }, [debouncedSearch, department, year, selectedSkill, interestedIn, availability, reloadNonce]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const res = await apiClient.getStudents({
        q: debouncedSearch.trim(),
        department,
        year,
        skill: selectedSkill,
        interestedIn,
        availability,
        page: nextPage,
        limit: PAGE_LIMIT,
      });
      setStudents((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        const added = res.students.filter((s) => !seen.has(s.id));
        return [...prev, ...added];
      });
      setTotal(res.total);
      setHasMore(res.hasMore);
      setPage(res.page);
    } catch {
      setFetchError("We're having trouble loading more students right now.");
    } finally {
      setLoadingMore(false);
    }
  }, [
    availability,
    debouncedSearch,
    department,
    hasMore,
    interestedIn,
    loadingMore,
    page,
    selectedSkill,
    year,
  ]);

  const filterFields = (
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
    </>
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="page-title">Discover Students</h1>
        <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
          Find students across departments for your next project or collaboration.
        </p>
      </header>

      <div className="space-y-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name, skill or department"
          ariaLabel="Search students by name, skill or department"
        />

        <FilterBar
          activeFilterCount={activeFilterCount}
          onReset={resetFilters}
          onOpenMobileDrawer={() => setDrawerOpen(true)}
          rightSlot={
            <span className="text-[13px] font-medium text-[var(--text-muted)] shrink-0">
              {total} {total === 1 ? 'student' : 'students'}
            </span>
          }
        >
          {filterFields}
        </FilterBar>

        {/* Quick skill chips */}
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
      </div>

      {loading && students.length === 0 ? (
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
              <StudentCard key={student.id} student={student} />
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
                {loadingMore ? 'Loading...' : `Load more students (${students.length} of ${total})`}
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
      )}

      <FilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onReset={resetFilters}
        title="Filter Students"
      >
        {filterFields}
      </FilterDrawer>
    </div>
  );
}
