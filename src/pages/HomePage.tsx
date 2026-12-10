import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Compass,
  FileText,
  FlaskConical,
  FolderKanban,
  Handshake,
  Plus,
  Search,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CreatePostSheet } from '../components/domain/CreatePostSheet';
import { OpportunityCard } from '../components/domain/OpportunityCard';
import { TeamCard } from '../components/domain/TeamCard';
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
    title: 'Post an Invite or Interest',
    description: 'Share who you need for a team, or let Invite creators know what you want to join.',
  },
  {
    step: '02',
    title: 'Discover across departments',
    description: 'Browse students, Invites, and Interested peers across all SKCET departments.',
  },
  {
    step: '03',
    title: 'Connect directly',
    description: 'Review skills and hackathon experience, then tap Connect via Call, WhatsApp, or note.',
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
    teams,
    dismissedOpportunityIds,
    isLoadingData,
    dataError,
    refreshData,
  } = useApp();
  const navigate = useNavigate();
  const [postSheetOpen, setPostSheetOpen] = useState(false);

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

  const recentInvites = useMemo(() => {
    const invites = activeOpportunities.filter((o) => o.postKind !== 'INTERESTED');
    return collabService.filterOpportunities(invites, { sort: 'newest' }, currentUser).slice(0, 4);
  }, [activeOpportunities, currentUser]);

  const recentInterested = useMemo(() => {
    const interested = activeOpportunities.filter((o) => o.postKind === 'INTERESTED');
    return collabService.filterOpportunities(interested, { sort: 'newest' }, currentUser).slice(0, 4);
  }, [activeOpportunities, currentUser]);

  const openTeams = useMemo(
    () =>
      teams
        .filter((team) => team.status === 'OPEN' || team.status === 'FULL')
        .slice(0, 4),
    [teams],
  );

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

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <Link to="/teams/new" className="flex-1 sm:flex-initial">
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              Create a Team
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="md"
            onClick={() => setPostSheetOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
            className="flex-1 sm:flex-initial"
          >
            Create Post
          </Button>
        </div>
      </header>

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
              to="/opportunities?kind=INVITE&sort=relevant"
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
                  Explore Invites across departments for projects, research or hackathons.
                </p>
              </div>
            </Link>

            <Link
              to="/discover?tab=interested"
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
                  Find Interested students who are actively looking to join a team.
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
                  Browse SKCET students by skills, hackathon experience, and availability.
                </p>
              </div>
            </Link>
          </div>
        </section>
      </RevealSection>

      {/* 2. Open Teams */}
      <RevealSection delayMs={30}>
        <section aria-labelledby="open-teams-heading" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="open-teams-heading"
              className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              Open Teams
            </h2>
            <Link
              to="/teams"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent)] hover:underline shrink-0"
            >
              Explore teams
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {openTeams.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {openTeams.map((team) => (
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
              title="No open teams yet."
              description="Define roles and member counts to start recruiting your team across SKCET."
              actionLabel="Create a Team"
              onAction={() => navigate('/teams/new')}
            />
          )}
        </section>
      </RevealSection>

      {/* 3. New Invites */}
      <RevealSection delayMs={40}>
        <section aria-labelledby="new-invites-heading" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="new-invites-heading"
              className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              New Invites
            </h2>
            <Link
              to="/opportunities?kind=INVITE"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent)] hover:underline shrink-0"
            >
              Browse invites
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {dataError && opportunities.length === 0 ? (
            <ErrorState onRetry={refreshData} />
          ) : recentInvites.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recentInvites.map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp} compact />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No invites yet."
              description="Invites from students looking for teammates will appear here."
              actionLabel="Post an Invite"
              onAction={() => navigate('/opportunities/new?kind=INVITE')}
            />
          )}
        </section>
      </RevealSection>

      {/* 3. Interested Students */}
      <RevealSection delayMs={60}>
        <section aria-labelledby="interested-posts-heading" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="interested-posts-heading"
              className="text-[12.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              Interested Students
            </h2>
            <Link
              to="/opportunities?kind=INTERESTED"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent)] hover:underline shrink-0"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentInterested.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recentInterested.map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp} compact />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No interested posts yet."
              description="Let Invite creators know what opportunities you want to join."
              actionLabel="Post Interest"
              onAction={() => navigate('/opportunities/new?kind=INTERESTED')}
            />
          )}
        </section>
      </RevealSection>

      {/* 4. Quick Actions */}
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
                    Filter by skill &amp; hackathons
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setPostSheetOpen(true)}
              className="surface-card-interactive p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-[var(--accent-subtle)] text-[var(--accent)] flex items-center justify-center shrink-0">
                  <Plus className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    Create a Post
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)] truncate">
                    Invite or I&apos;m Interested
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            </button>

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

      {/* 5. How LetJoin Works */}
      <RevealSection>
        <section
          aria-labelledby="how-it-works-heading"
          className="pt-4 border-t border-[var(--border)] space-y-3.5"
        >
          <h2 id="how-it-works-heading" className="section-title">
            How LetJoin works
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

      {/* 6. Why we built LetJoin */}
      <RevealSection>
        <section
          aria-labelledby="why-built-heading"
          className="surface-card p-5 sm:p-6 space-y-2.5 bg-[var(--surface-subtle)]"
        >
          <h2 id="why-built-heading" className="section-title">
            Why we built LetJoin
          </h2>
          <div className="space-y-2 text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            <p>
              Finding the right teammate in college should not depend only on friends, WhatsApp
              groups or knowing someone from another department.
            </p>
            <p>
              LetJoin makes it easier for students to discover people who are available and
              interested in working together — whether it&apos;s for a hackathon, research, project
              or collaboration.
            </p>
          </div>
        </section>
      </RevealSection>

      {/* 7. Who is it for? */}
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

      {/* 8. About Us */}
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
              LetJoin is a student collaboration platform created to make it easier for college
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

      <CreatePostSheet open={postSheetOpen} onClose={() => setPostSheetOpen(false)} />
    </div>
  );
}
