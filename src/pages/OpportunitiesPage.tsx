import { useMemo, useState } from 'react';
import { Briefcase, Plus } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
import { collabService } from '../services/collabService';
import type {
  DepartmentCode,
  OpportunityAvailability,
  OpportunitySort,
  OpportunityType,
  YearOfStudy,
} from '../types/domain';

export function OpportunitiesPage() {
  const {
    opportunities,
    institution,
    currentUser,
    dismissedOpportunityIds,
    isLoadingData,
    dataError,
    refreshData,
  } = useApp();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialSort = (searchParams.get('sort') as OpportunitySort) || 'newest';

  const [search, setSearch] = useState('');
  const [type, setType] = useState<OpportunityType | 'All'>('All');
  const [department, setDepartment] = useState<DepartmentCode | 'All'>('All');
  const [year, setYear] = useState<YearOfStudy | 'All'>('All');
  const [selectedSkill, setSelectedSkill] = useState<string>('All');
  const [availability, setAvailability] = useState<OpportunityAvailability | 'All'>('All');
  const [sort, setSort] = useState<OpportunitySort>(initialSort);
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  const filteredOpportunities = useMemo(() => {
    const visible = opportunities.filter((o) => !dismissedOpportunityIds.includes(o.id));
    return collabService.filterOpportunities(
      visible,
      {
        search,
        type,
        department,
        year,
        skills: selectedSkill === 'All' ? [] : [selectedSkill],
        availability,
        sort,
      },
      currentUser,
    );
  }, [
    opportunities,
    dismissedOpportunityIds,
    search,
    type,
    department,
    year,
    selectedSkill,
    availability,
    sort,
    currentUser,
  ]);

  const filterFields = (
    <>
      <Select
        label="Type"
        value={type}
        onChange={(e) => setType(e.target.value as OpportunityType | 'All')}
        options={[
          { value: 'All', label: 'All Types' },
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
        aria-label="Sort opportunities"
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
          <h1 className="page-title">Opportunities</h1>
          <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
            Find students looking for collaborators and team members.
          </p>
        </div>

        <Link to="/opportunities/new" className="shrink-0">
          <Button variant="primary" size="md" leftIcon={<Plus className="h-4 w-4" />}>
            Post Opportunity
          </Button>
        </Link>
      </header>

      <div className="space-y-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by title, role, skill or department"
          ariaLabel="Search opportunities"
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

      {isLoadingData && opportunities.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : dataError && opportunities.length === 0 ? (
        <ErrorState onRetry={refreshData} />
      ) : filteredOpportunities.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredOpportunities.map((opp) => (
            <OpportunityCard key={opp.id} opportunity={opp} />
          ))}
        </div>
      ) : activeFilterCount > 0 || search.trim() ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No opportunities match your filters."
          description="Try adjusting your type, department, year or skill filters."
          actionLabel="Reset Filters"
          onAction={resetFilters}
        />
      ) : (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="Nothing here yet."
          description="New collaboration opportunities will appear here when students post them."
          actionLabel="Discover Students"
          onAction={() => navigate('/discover')}
        />
      )}

      <FilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onReset={resetFilters}
        title="Filter Opportunities"
      >
        {filterFields}
      </FilterDrawer>
    </div>
  );
}
