import { useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { FilterBar } from '../components/domain/FilterBar';
import { FilterDrawer } from '../components/domain/FilterDrawer';
import { SearchBar } from '../components/domain/SearchBar';
import { SkillTag } from '../components/domain/SkillTag';
import { StudentCard } from '../components/domain/StudentCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Select } from '../components/ui/Select';
import { CardSkeleton } from '../components/ui/Skeleton';
import { AVAILABILITY_OPTIONS, INTEREST_OPTIONS } from '../config/institution';
import { useApp } from '../context/AppContext';
import { collabService } from '../services/collabService';
import type {
  AvailabilityStatus,
  DepartmentCode,
  InterestCategory,
  YearOfStudy,
} from '../types/domain';

export function DiscoverPage() {
  const { students, institution, isLoadingData, dataError, refreshData } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('q') ?? '';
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

  const filteredStudents = useMemo(() => {
    return collabService.filterStudents(students, {
      search,
      department,
      year,
      skills: selectedSkill === 'All' ? [] : [selectedSkill],
      interestedIn,
      availability,
    });
  }, [students, search, department, year, selectedSkill, interestedIn, availability]);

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
          { value: 'All', label: 'Any Availability' },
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
            !isLoadingData ? (
              <span className="text-[13px] text-[var(--text-muted)] whitespace-nowrap">
                {filteredStudents.length} {filteredStudents.length === 1 ? 'student' : 'students'}
              </span>
            ) : null
          }
        >
          {filterFields}
        </FilterBar>

        {/* Quick skill chips for fast 1-click filtering */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[12px] font-medium text-[var(--text-muted)] shrink-0 mr-1">
            Popular:
          </span>
          {['AI/ML', 'Python', 'Flutter', 'UI/UX', 'IoT', 'Robotics', 'Web Development'].map(
            (skill) => (
              <SkillTag
                key={skill}
                label={skill}
                selected={selectedSkill === skill}
                onClick={() => setSelectedSkill(selectedSkill === skill ? 'All' : skill)}
              />
            ),
          )}
        </div>
      </div>

      {isLoadingData && students.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : dataError && students.length === 0 ? (
        <ErrorState onRetry={refreshData} />
      ) : filteredStudents.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStudents.map((student) => (
            <StudentCard key={student.id} student={student} />
          ))}
        </div>
      ) : activeFilterCount > 0 || search.trim() ? (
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
