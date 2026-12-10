import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConnectSheet } from '../components/domain/ConnectSheet';
import { OpportunityDetail } from '../components/domain/OpportunityDetail';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { ProfileSkeleton } from '../components/ui/Skeleton';
import { useApp } from '../context/AppContext';
import { apiClient, ApiError } from '../services/apiClient';
import { collabService } from '../services/collabService';
import type { Opportunity } from '../types/domain';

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
    deleteOpportunity,
  } = useApp();
  const navigate = useNavigate();
  const [contactOpen, setContactOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const cachedOpportunity = id ? collabService.getOpportunityById(opportunities, id) : undefined;
  const [fetchedOpportunity, setFetchedOpportunity] = useState<Opportunity | null>(null);
  const [loadingItem, setLoadingItem] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!id || cachedOpportunity) {
      setLoadingItem(false);
      setNotFound(false);
      setFetchError(false);
      return;
    }

    const controller = new AbortController();
    setLoadingItem(true);
    setNotFound(false);
    setFetchError(false);

    apiClient
      .getOpportunityById(id, controller.signal)
      .then((res) => {
        setFetchedOpportunity(res.opportunity);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setFetchError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingItem(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [id, cachedOpportunity, reloadNonce]);

  const opportunity = cachedOpportunity ?? fetchedOpportunity ?? undefined;

  if ((isLoadingData || loadingItem) && !opportunity) {
    return <ProfileSkeleton />;
  }

  if ((dataError || fetchError) && !opportunity) {
    return (
      <ErrorState
        onRetry={() => {
          refreshData();
          setReloadNonce((n) => n + 1);
        }}
      />
    );
  }

  if (notFound || !opportunity) {
    return (
      <EmptyState
        title="Post not found"
        description="This post may have been closed or removed."
        actionLabel="Browse Invites & Interested"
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
          Back to Invites &amp; Interested
        </Link>
      </div>

      <OpportunityDetail
        opportunity={opportunity}
        isOwner={isOwner}
        isSaved={isSaved}
        onContact={() => setContactOpen(true)}
        onToggleSave={() => toggleSaveOpportunity(opportunity.id)}
        onDelete={isOwner ? () => setConfirmDeleteOpen(true) : undefined}
        onNotInterested={
          !isOwner
            ? () => {
                dismissOpportunity(opportunity.id);
                navigate('/opportunities');
              }
            : undefined
        }
      />

      <ConnectSheet
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        target={opportunity.createdBy}
        opportunity={opportunity}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => {
          if (!deleting) setConfirmDeleteOpen(false);
        }}
        onConfirm={async () => {
          if (deleting) return;
          setDeleting(true);
          const ok = await deleteOpportunity(opportunity.id);
          setDeleting(false);
          setConfirmDeleteOpen(false);
          if (ok) {
            navigate('/my-posts', { replace: true });
          }
        }}
        title="Delete post permanently?"
        message="This permanently removes your post from PeerGrid and cannot be undone."
        confirmLabel={deleting ? 'Deleting...' : 'Delete Post'}
        destructive
      />
    </div>
  );
}
