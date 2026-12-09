import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ContactModal } from '../components/domain/ContactModal';
import { OpportunityDetail } from '../components/domain/OpportunityDetail';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { ProfileSkeleton } from '../components/ui/Skeleton';
import { useApp } from '../context/AppContext';
import { collabService } from '../services/collabService';

export function OpportunityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    opportunities,
    currentUser,
    savedOpportunityIds,
    isLoadingData,
    dataError,
    refreshData,
    toggleSaveOpportunity,
    dismissOpportunity,
  } = useApp();
  const navigate = useNavigate();
  const [contactOpen, setContactOpen] = useState(false);

  const opportunity = id ? collabService.getOpportunityById(opportunities, id) : undefined;

  if (isLoadingData && !opportunity) {
    return <ProfileSkeleton />;
  }

  if (dataError && !opportunity) {
    return <ErrorState onRetry={refreshData} />;
  }

  if (!opportunity) {
    return (
      <EmptyState
        title="Opportunity not found"
        description="This opportunity may have been closed or removed."
        actionLabel="Browse Opportunities"
        onAction={() => navigate('/opportunities')}
      />
    );
  }

  const isOwner = Boolean(currentUser && opportunity.createdById === currentUser.id);
  const isSaved = savedOpportunityIds.includes(opportunity.id);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <Link
          to="/opportunities"
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Opportunities
        </Link>
      </div>

      <OpportunityDetail
        opportunity={opportunity}
        isOwner={isOwner}
        isSaved={isSaved}
        onContact={() => setContactOpen(true)}
        onToggleSave={() => toggleSaveOpportunity(opportunity.id)}
        onNotInterested={
          !isOwner
            ? () => {
                dismissOpportunity(opportunity.id);
                navigate('/opportunities');
              }
            : undefined
        }
      />

      <ContactModal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        target={opportunity.createdBy}
        opportunity={opportunity}
      />
    </div>
  );
}
