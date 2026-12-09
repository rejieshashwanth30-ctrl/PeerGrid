import { useMemo } from 'react';
import {
  ArrowRight,
  Compass,
  FileText,
  FlaskConical,
  FolderKanban,
  Handshake,
  Plus,
  Search,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { OpportunityCard } from '../components/domain/OpportunityCard';
import { WebPushPrompt } from '../components/domain/WebPushPrompt';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { RevealSection } from '../components/ui/RevealSection';
import { HomeSkeleton } from '../components/ui/Skeleton';
import { useApp } from '../context/AppContext';
import { collabService } from '../services/collabService';
import { getGreeting } from '../utils/date';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Tell us what you need',
    description: "Choose whether you're looking for a collaborator or team member.",
  },
  {
    step: '02',
    title: 'Discover the right students',
    description: 'Browse students and opportunities across departments and years.',
  },
  {
    step: '03',
    title: 'Connect and collaborate',
    description: 'Contact the student directly and start working together.',
  },
];

const BUILT_FOR_ITEMS = [
  {
    title: 'Hackathons',
    description: 'Find teammates across departments and years.',
    icon: Trophy,
  },
  {
    title: 'Research',
    description: 'Find students with complementary skills.',
    icon: FlaskConical,
  },
  {
    title: 'Projects',
    description: 'Find someone who can help complete your project team.',
    icon: FolderKanban,
  },
  {
    title: 'Collaborations',
    description: 'Connect with students interested in building and learning together.',
    icon: Users,
  },
];

export function HomePage() {
  const {
    currentUser,
    opportunities,
    dismissedOpportunityIds,
    isLoadingData,
    dataError,
    refreshData,
  } = useApp();
  const navigate = useNavigate();

  const firstName = useMemo(() => {
    if (!currentUser?.name) return 'there';
    const parts = currentUser.name.trim().split(/\s+/);
    if (parts.length >= 2 && parts[0].toLowerCase() === 'rejiesh') {
      return parts[1];
    }
    return parts[0] || 'there';
  }, [currentUser]);

  const greeting = getGreeting();

  const activeOpportunities = useMemo(
    () =>
      opportunities.filter(
        (opp) => opp.status === 'active' && !dismissedOpportunityIds.includes(opp.id),
      ),
    [opportunities, dismissedOpportunityIds],
  );

  const recentOpportunities = useMemo(() => {
    return collabService
      .filterOpportunities(activeOpportunities, { sort: 'newest' }, currentUser)
      .slice(0, 4);
  }, [activeOpportunities, currentUser]);

  if (isLoadingData && opportunities.length === 0 && !currentUser) {
    return <HomeSkeleton />;
  }

  return (
    <div className="space-y-7">
      {/* Compact Portal Greeting */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="page-title">
            {greeting}, {firstName}.
          </h1>
        </div>

        <Link to="/opportunities/new" className="shrink-0">
          <Button variant="primary" size="md" leftIcon={<Plus className="h-4 w-4" />}>
            Post an Opportunity
          </Button>
        </Link>
      </header>

      {/* Web Push Prompt (subtle, non-intrusive) */}
      <WebPushPrompt />

      {/* 1. Starting Selection: What are you looking for? */}
      <RevealSection>
        <section aria-labelledby="looking-for-heading" className="space-y-3.5">
          <div>
            <h2 id="looking-for-heading" className="section-title">
              What are you looking for?
            </h2>
            <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
              Find students for your next project, research, hackathon or collaboration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Link
              to="/opportunities?sort=relevant"
              className="surface-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3 border-[var(--accent-border)]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-[var(--text-primary)]">
                    <span className="h-8 w-8 rounded-md bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
                      <Handshake className="h-4 w-4" aria-hidden="true" />
                    </span>
                    Collaborate
                  </span>
                  <ArrowRight className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  Find students from other departments or years for a project, research or technical
                  collaboration.
                </p>
              </div>
            </Link>

            <Link
              to="/opportunities"
              className="surface-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-[var(--text-primary)]">
                    <span className="h-8 w-8 rounded-md bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                    </span>
                    Team Member
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-[var(--text-muted)] shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  Find students who are looking to join a hackathon, project or team.
                </p>
              </div>
            </Link>

            <Link
              to="/discover"
              className="surface-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-[var(--text-primary)]">
                    <span className="h-8 w-8 rounded-md bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                      <Search className="h-4 w-4" aria-hidden="true" />
                    </span>
                    Find a Student
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-[var(--text-muted)] shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  Browse students by department, year, skill and availability.
                </p>
              </div>
            </Link>
          </div>
        </section>
      </RevealSection>

      {/* 2. New Opportunities */}
      <RevealSection delayMs={50}>
        <section aria-labelledby="new-opps-heading" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="new-opps-heading"
              className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              New Opportunities
            </h2>
            <Link
              to="/opportunities"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent)] hover:underline shrink-0"
            >
              Browse all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {dataError && opportunities.length === 0 ? (
            <ErrorState onRetry={refreshData} />
          ) : recentOpportunities.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recentOpportunities.map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp} compact />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Nothing here yet."
              description="New collaboration opportunities will appear here when students post them."
              actionLabel="Discover Students"
              onAction={() => navigate('/discover')}
            />
          )}
        </section>
      </RevealSection>

      {/* 3. Quick Actions */}
      <RevealSection delayMs={70}>
        <section aria-labelledby="quick-actions-heading" className="space-y-3.5">
          <h2
            id="quick-actions-heading"
            className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
          >
            Quick Actions
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Link
              to="/discover"
              className="surface-card-interactive p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-[var(--surface-secondary)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                  <Compass className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    Find a Student
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)] truncate">
                    Filter by skill &amp; dept
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/opportunities/new"
              className="surface-card-interactive p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-[var(--accent-subtle)] text-[var(--accent)] flex items-center justify-center shrink-0">
                  <Plus className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    Post an Opportunity
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)] truncate">
                    Recruit team members
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/my-posts"
              className="surface-card-interactive p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-[var(--surface-secondary)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                  <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    View My Posts
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)] truncate">
                    Manage active posts
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </RevealSection>

      {/* 4. How PeerGrid Works */}
      <RevealSection>
        <section
          aria-labelledby="how-it-works-heading"
          className="pt-4 border-t border-[var(--border)] space-y-3.5"
        >
          <h2 id="how-it-works-heading" className="section-title">
            How PeerGrid works
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div key={item.step} className="surface-card p-4 sm:p-5 space-y-1.5">
                <span className="inline-block text-[12px] font-semibold text-[var(--accent)] tabular-nums">
                  {item.step}
                </span>
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </RevealSection>

      {/* 5. Why we built PeerGrid */}
      <RevealSection>
        <section
          aria-labelledby="why-built-heading"
          className="surface-card p-5 sm:p-6 space-y-2.5 bg-[var(--surface-subtle)]"
        >
          <h2 id="why-built-heading" className="section-title">
            Why we built PeerGrid
          </h2>
          <div className="space-y-2 text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            <p>
              Finding the right teammate in college should not depend only on friends, WhatsApp
              groups or knowing someone from another department.
            </p>
            <p>
              PeerGrid makes it easier for students to discover people who are available and
              interested in working together — whether it&apos;s for a hackathon, research, project
              or collaboration.
            </p>
          </div>
        </section>
      </RevealSection>

      {/* 6. Who is it for? */}
      <RevealSection>
        <section aria-labelledby="built-for-heading" className="space-y-3.5">
          <h2 id="built-for-heading" className="section-title">
            Built for students who want to build together.
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {BUILT_FOR_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="surface-card p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      className="h-4 w-4 text-[var(--text-muted)] shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </RevealSection>

      {/* 7. About Us */}
      <RevealSection>
        <section
          aria-labelledby="about-us-heading"
          className="surface-card p-5 sm:p-6 space-y-2.5"
        >
          <h2 id="about-us-heading" className="section-title">
            About Us
          </h2>
          <div className="space-y-2 text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            <p>
              PeerGrid is a student collaboration platform created to make it easier for college
              students to find the right people for projects, research, hackathons and
              collaborations.
            </p>
            <p>
              We believe great ideas often need people with different skills — and finding those
              people should be simple.
            </p>
          </div>
        </section>
      </RevealSection>
    </div>
  );
}
