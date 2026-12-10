import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { IosInstallModal } from './components/domain/IosInstallModal';
import { AppShell } from './components/layout/AppShell';
import { ErrorState } from './components/ui/ErrorState';
import { HomeSkeleton } from './components/ui/Skeleton';
import { Toast } from './components/ui/Toast';
import { AppProvider, useApp } from './context/AppContext';
import { PwaProvider } from './context/PwaContext';
import { ThemeProvider } from './context/ThemeContext';
import { CreateOpportunityPage } from './pages/CreateOpportunityPage';
import { CreateTeamPage } from './pages/CreateTeamPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { HelpPage } from './pages/HelpPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MyPostsPage } from './pages/MyPostsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { SignupPage } from './pages/SignupPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { TeamDetailPage } from './pages/TeamDetailPage';
import { TeamsPage } from './pages/TeamsPage';

function ProtectedShell() {
  const { authChecking, isAuthenticated, currentUser, profileSyncStatus, retryProfileSync } = useApp();

  if (authChecking) {
    return (
      <div className="min-h-dvh bg-[var(--background)] px-4 sm:px-6 lg:px-8 py-8">
        <div className="mx-auto max-w-5xl">
          <HomeSkeleton />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!currentUser && profileSyncStatus === 'PROFILE_SYNC_FAILED') {
    return (
      <div className="min-h-dvh bg-[var(--background)] flex items-center justify-center px-4">
        <div className="max-w-md w-full">
          <ErrorState
            title="Profile setup incomplete"
            description="Your account is authenticated, but we couldn't reach the database right now."
            onRetry={() => retryProfileSync()}
          />
        </div>
      </div>
    );
  }

  if (currentUser && !currentUser.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

function AppRoutes() {
  const { toasts, dismissToast } = useApp();

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />

        <Route element={<ProtectedShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/teams/new" element={<CreateTeamPage />} />
          <Route path="/teams/:teamId" element={<TeamDetailPage />} />
          <Route path="/teams/:teamId/edit" element={<CreateTeamPage />} />
          <Route path="/students/:id" element={<StudentProfilePage />} />
          <Route path="/opportunities" element={<OpportunitiesPage />} />
          <Route path="/opportunities/new" element={<CreateOpportunityPage />} />
          <Route path="/opportunities/:id" element={<OpportunityDetailPage />} />
          <Route path="/opportunities/:id/edit" element={<CreateOpportunityPage />} />
          <Route path="/my-posts" element={<MyPostsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<StudentProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/help" element={<HelpPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toast toasts={toasts} onDismiss={dismissToast} />
      <IosInstallModal />
    </>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <PwaProvider>
        <BrowserRouter>
          <AppProvider>
            <AppRoutes />
          </AppProvider>
        </BrowserRouter>
      </PwaProvider>
    </ThemeProvider>
  );
}

export default App;
