import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CreateOpportunityForm } from '../components/domain/CreateOpportunityForm';
import { EmptyState } from '../components/ui/EmptyState';
import { ProfileSkeleton } from '../components/ui/Skeleton';
import { useApp } from '../context/AppContext';
import { apiClient, ApiError } from '../services/apiClient';
import type { CreateOpportunityPayload, Opportunity, PostKind } from '../types/domain';

export function CreateOpportunityPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { opportunities, currentUser, createOpportunity, updateOpportunity } = useApp();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const rawKind = searchParams.get('kind')?.toUpperCase();
  const initialPostKind: PostKind = rawKind === 'INTERESTED' ? 'INTERESTED' : 'INVITE';

  const isEditMode = Boolean(id);
  const cached = id ? opportunities.find((o) => o.id === id) : undefined;
  const [fetched, setFetched] = useState<Opportunity | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(Boolean(isEditMode && !cached));
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!isEditMode || !id || cached) {
      setLoadingExisting(false);
      return;
    }

    const controller = new AbortController();
    setLoadingExisting(true);
    setNotFound(false);

    apiClient
      .getOpportunityById(id, controller.signal)
      .then((res) => setFetched(res.opportunity))
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingExisting(false);
      });

    return () => {
      controller.abort();
    };
  }, [id, isEditMode, cached]);

  const existing = cached ?? fetched ?? undefined;

  if (isEditMode && loadingExisting && !existing) {
    return <ProfileSkeleton />;
  }

  if (isEditMode && (notFound || !existing)) {
    return (
      <EmptyState
        title="Post not found"
        description="The post you tried to edit could not be found."
        actionLabel="Back to My Posts"
        onAction={() => navigate('/my-posts')}
      />
    );
  }

  if (isEditMode && existing && currentUser && existing.createdById !== currentUser.id) {
    return (
      <EmptyState
        title="Permission denied"
        description="You can only edit posts that you created."
        actionLabel="Back to Invites & Interested"
        onAction={() => navigate('/opportunities')}
      />
    );
  }

  const handleSubmit = async (payload: CreateOpportunityPayload) => {
    if (submitting) return;
    setSubmitting(true);
    if (isEditMode && existing) {
      const ok = await updateOpportunity(existing.id, {
        postKind: payload.postKind,
        title: payload.title,
        type: payload.type,
        lookingFor: payload.lookingFor,
        roleNeeded: payload.roleNeeded,
        preferredDepartment: payload.preferredDepartment,
        preferredYear: payload.preferredYear,
        skills: payload.skills,
        description: payload.description,
        pastExperience: payload.pastExperience,
        availability: payload.availability,
        positionsAvailable: payload.positionsAvailable,
      });
      setSubmitting(false);
      if (ok) {
        navigate(`/opportunities/${existing.id}`);
      }
    } else {
      const created = await createOpportunity(payload);
      setSubmitting(false);
      if (created) {
        navigate(`/opportunities/${created.id}`);
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <Link
          to={isEditMode ? '/my-posts' : '/opportunities'}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
        <h1 className="page-title mt-2">
          {isEditMode
            ? `Edit ${existing?.postKind === 'INTERESTED' ? 'Interest' : 'Invite'}`
            : 'Create Post'}
        </h1>
        <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
          {isEditMode
            ? 'Update your post details so relevant students see accurate info.'
            : 'Create an Invite to recruit collaborators, or post Interested so teams can find you.'}
        </p>
      </div>

      <CreateOpportunityForm
        key={isEditMode ? existing?.id : initialPostKind}
        initialOpportunity={existing}
        initialPostKind={initialPostKind}
        onSubmit={handleSubmit}
        onCancel={() => navigate(-1)}
        submitLabel={isEditMode ? 'Save Changes' : undefined}
        isSubmitting={submitting}
      />
    </div>
  );
}
