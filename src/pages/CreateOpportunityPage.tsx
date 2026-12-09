import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CreateOpportunityForm } from '../components/domain/CreateOpportunityForm';
import { EmptyState } from '../components/ui/EmptyState';
import { useApp } from '../context/AppContext';
import type { CreateOpportunityPayload } from '../types/domain';

export function CreateOpportunityPage() {
  const { id } = useParams<{ id: string }>();
  const { opportunities, currentUser, createOpportunity, updateOpportunity } = useApp();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const isEditMode = Boolean(id);
  const existing = id ? opportunities.find((o) => o.id === id) : undefined;

  if (isEditMode && !existing) {
    return (
      <EmptyState
        title="Opportunity not found"
        description="The opportunity you tried to edit could not be found."
        actionLabel="Back to My Posts"
        onAction={() => navigate('/my-posts')}
      />
    );
  }

  if (isEditMode && existing && currentUser && existing.createdById !== currentUser.id) {
    return (
      <EmptyState
        title="Permission denied"
        description="You can only edit opportunities that you created."
        actionLabel="Back to Opportunities"
        onAction={() => navigate('/opportunities')}
      />
    );
  }

  const handleSubmit = async (payload: CreateOpportunityPayload) => {
    setSubmitting(true);
    if (isEditMode && existing) {
      const ok = await updateOpportunity(existing.id, {
        title: payload.title,
        type: payload.type,
        lookingFor: payload.lookingFor,
        roleNeeded: payload.roleNeeded,
        preferredDepartment: payload.preferredDepartment,
        preferredYear: payload.preferredYear,
        skills: payload.skills,
        description: payload.description,
        availability: payload.availability,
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
          {isEditMode ? 'Edit Opportunity' : 'Post an Opportunity'}
        </h1>
        <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
          {isEditMode
            ? 'Update what role or collaborator you are looking for.'
            : 'Describe who you need so relevant students across departments can reach out.'}
        </p>
      </div>

      <CreateOpportunityForm
        initialOpportunity={existing}
        onSubmit={handleSubmit}
        onCancel={() => navigate(-1)}
        submitLabel={isEditMode ? 'Save Changes' : 'Post Opportunity'}
        isSubmitting={submitting}
      />
    </div>
  );
}
