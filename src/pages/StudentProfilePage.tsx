import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ContactModal } from '../components/domain/ContactModal';
import { StudentProfile } from '../components/domain/StudentProfile';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { ProfileSkeleton } from '../components/ui/Skeleton';
import { useApp } from '../context/AppContext';
import { collabService } from '../services/collabService';

export function StudentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { students, currentUser, isLoadingData, dataError, refreshData } = useApp();
  const navigate = useNavigate();
  const [contactOpen, setContactOpen] = useState(false);

  const isOwnProfile = !id || (currentUser !== null && id === currentUser.id);

  const student = useMemo(() => {
    if (isOwnProfile && currentUser) {
      return {
        id: currentUser.id,
        institutionId: currentUser.institutionId,
        name: currentUser.name,
        email: currentUser.email,
        phone: currentUser.phone,
        department: currentUser.department,
        year: currentUser.year,
        skills: currentUser.skills,
        interestedIn: currentUser.interestedIn,
        availability: currentUser.availability,
        bio: currentUser.bio,
        contactPreferences: currentUser.contactPreferences,
        createdAt: currentUser.createdAt,
      };
    }
    return id ? collabService.getStudentById(students, id) : undefined;
  }, [id, isOwnProfile, currentUser, students]);

  if (isLoadingData && !student) {
    return <ProfileSkeleton />;
  }

  if (dataError && !student) {
    return <ErrorState onRetry={refreshData} />;
  }

  if (!student) {
    return (
      <EmptyState
        title="Student not found"
        description="This student profile may have been removed or is unavailable."
        actionLabel="Back to Discover"
        onAction={() => navigate('/discover')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {!isOwnProfile && (
        <div>
          <Link
            to="/discover"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Discover
          </Link>
        </div>
      )}

      <StudentProfile
        student={student}
        isOwnProfile={isOwnProfile}
        onContact={!isOwnProfile ? () => setContactOpen(true) : undefined}
      />

      <ContactModal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        target={student}
      />
    </div>
  );
}
