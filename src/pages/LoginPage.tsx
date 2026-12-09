import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { isAllowedInstitutionEmail, isValidEmailFormat, normalizeEmail } from '../utils/emailDomain';

export function LoginPage() {
  const {
    institution,
    isAuthenticated,
    currentUser,
    authChecking,
    authRestrictionError,
    clearAuthRestrictionError,
    signInWithSupabase,
    signInWithGoogle,
  } = useApp();
  const { resolvedTheme, toggleLightDark } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!authChecking && isAuthenticated && currentUser) {
    return <Navigate to={currentUser.onboardingCompleted ? '/' : '/onboarding'} replace />;
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeEmail(email);

    if (!isValidEmailFormat(normalized)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isAllowedInstitutionEmail(normalized, institution.emailDomain)) {
      setError('PeerGrid is currently available only to SKCET students.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError('');
    clearAuthRestrictionError();
    setSubmitting(true);
    const result = await signInWithSupabase(normalized, password);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error || 'Could not sign in.');
      return;
    }

    navigate(result.onboardingCompleted ? '/' : '/onboarding', { replace: true });
  };

  const handleGoogleContinue = async () => {
    setError('');
    clearAuthRestrictionError();
    const result = await signInWithGoogle();
    if (!result.ok) {
      setError(result.error || 'Could not start Google sign-in.');
    }
  };

  const displayedError = error || authRestrictionError;

  return (
    <div className="min-h-dvh bg-[var(--background)] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="surface-card p-6 sm:p-8 space-y-6">
          {/* Logo & Header */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold text-[16px]">
                  P
                </div>
                <span className="text-[17px] font-semibold text-[var(--text-primary)]">
                  PeerGrid
                </span>
                <span className="inline-flex items-center rounded-md bg-[var(--surface-secondary)] border border-[var(--border)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
                  {institution.code}
                </span>
              </div>

              <button
                type="button"
                onClick={toggleLightDark}
                aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4.5 w-4.5" aria-hidden="true" />
                ) : (
                  <Moon className="h-4.5 w-4.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <h1 className="text-[24px] sm:text-[26px] font-bold text-[var(--text-primary)] tracking-tight pt-2">
              Welcome back
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              Sign in with your SKCET email to discover students and opportunities.
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-4" noValidate>
            <Input
              label="Email"
              type="email"
              placeholder={`yourname@${institution.emailDomain}`}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
                if (authRestrictionError) clearAuthRestrictionError();
              }}
              autoComplete="email"
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              autoComplete="current-password"
              required
            />

            {displayedError && (
              <p className="text-[13px] text-[var(--danger)]">{displayedError}</p>
            )}

            <div className="pt-1">
              <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
                {submitting ? 'Signing In...' : 'Sign In'}
              </Button>
            </div>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-[var(--border)]" />
            </div>
            <div className="relative flex justify-center text-[12px]">
              <span className="bg-[var(--surface)] px-2.5 text-[var(--text-muted)]">or</span>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            fullWidth
            disabled={submitting}
            onClick={handleGoogleContinue}
            leftIcon={
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            }
          >
            Continue with Google
          </Button>

          <p className="text-center text-[13.5px] text-[var(--text-secondary)]">
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="font-medium text-[var(--accent)] hover:underline">
              Create one
            </Link>
          </p>
        </div>

        <p className="text-center text-[12.5px] text-[var(--text-muted)]">
          {institution.fullName} · Student Collaboration Network
        </p>
      </div>
    </div>
  );
}
