import React, { useMemo, useState } from 'react';
import { Moon, ShieldCheck, Sun } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { isAllowedInstitutionEmail, normalizeEmail } from '../utils/emailDomain';

export function SignupPage() {
  const {
    institution,
    isAuthenticated,
    currentUser,
    authChecking,
    authRestrictionError,
    clearAuthRestrictionError,
    signUpWithSupabase,
    signInWithGoogle,
  } = useApp();
  const { resolvedTheme, toggleLightDark } = useTheme();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const liveEmailError = useMemo(() => {
    const trimmed = email.trim();
    if (!trimmed) return '';
    // Immediate feedback once the user finishes typing a domain (contains @ and .) or blurs
    if ((emailTouched || (trimmed.includes('@') && trimmed.includes('.'))) && !isAllowedInstitutionEmail(trimmed, institution.emailDomain)) {
      return `Please use your SKCET email address ending with @${institution.emailDomain}.`;
    }
    return '';
  }, [email, emailTouched, institution.emailDomain]);

  if (!authChecking && isAuthenticated && currentUser) {
    return <Navigate to={currentUser.onboardingCompleted ? '/' : '/onboarding'} replace />;
  }

  const displayedEmailError = fieldErrors.email || liveEmailError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    const normalizedEmail = normalizeEmail(email);

    if (fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name.';
    }
    if (!isAllowedInstitutionEmail(normalizedEmail, institution.emailDomain)) {
      errors.email = `Please use your SKCET email address ending with @${institution.emailDomain}.`;
    }
    if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setEmailTouched(true);
      return;
    }

    setFieldErrors({});
    setFormError('');
    clearAuthRestrictionError();
    setSubmitting(true);

    const result = await signUpWithSupabase(fullName, normalizedEmail, password);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error || "We couldn't complete your sign-up. Please try again.");
      return;
    }

    navigate(result.onboardingCompleted ? '/' : '/onboarding', { replace: true });
  };

  const handleGoogleContinue = async () => {
    setFormError('');
    clearAuthRestrictionError();
    const result = await signInWithGoogle();
    if (!result.ok) {
      setFormError(result.error || 'Could not start Google sign-in.');
    }
  };

  const bannerError = formError || authRestrictionError;

  return (
    <div className="min-h-dvh bg-[var(--background)] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="surface-card p-6 sm:p-8 space-y-5">
          {/* Logo & Header */}
          <div className="space-y-2">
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

            <div className="pt-2 space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {institution.code} Students Only
              </span>
              <h1 className="text-[24px] sm:text-[26px] font-bold text-[var(--text-primary)] tracking-tight">
                Create your account
              </h1>
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                Join PeerGrid and find students to build with.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <Input
              label="Full Name"
              placeholder="e.g. Ashwanth V"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
              }}
              error={fieldErrors.fullName}
              autoComplete="name"
              required
            />

            <Input
              label="Email"
              type="email"
              placeholder={`yourname@${institution.emailDomain}`}
              hint="Use your official SKCET student email address."
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                if (authRestrictionError) clearAuthRestrictionError();
              }}
              onBlur={() => setEmailTouched(true)}
              error={displayedEmailError}
              autoComplete="email"
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
              }}
              error={fieldErrors.password}
              autoComplete="new-password"
              required
            />

            <Input
              label="Confirm Password"
              type="password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                }
              }}
              error={fieldErrors.confirmPassword}
              autoComplete="new-password"
              required
            />

            {bannerError && <p className="text-[13px] text-[var(--danger)]">{bannerError}</p>}

            <div className="pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={submitting || Boolean(liveEmailError)}
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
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
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-[var(--accent)] hover:underline">
              Sign in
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
