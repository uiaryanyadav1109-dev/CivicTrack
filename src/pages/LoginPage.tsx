import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { FormField, Modal } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { sanitizeRedirectPath } from '../utils/civicLogic';

export default function LoginPage() {
  const { signInWithGoogle, signInWithEmail, sendResetEmail, loading, error, clearError } =
    useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = sanitizeRedirectPath(searchParams.get('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    clearError();
    setFormError(null);
    try {
      await signInWithGoogle();
      pushToast({ title: 'Signed in to CivicTrack', variant: 'success' });
      navigate(redirectTarget);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setFormError(null);
    if (!email.trim() || !password) {
      setFormError('Enter both your email address and password.');
      return;
    }
    try {
      await signInWithEmail(email, password);
      pushToast({ title: 'Welcome back', variant: 'success' });
      navigate(redirectTarget);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    try {
      await sendResetEmail(resetEmail);
      setResetOpen(false);
      pushToast({
        title: 'Password reset sent',
        message: `Check ${resetEmail} for reset instructions.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not send reset email',
        message: err instanceof Error ? err.message : 'Please verify the email address.',
        variant: 'error',
      });
    }
  };

  const displayError = formError || error;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-14 sm:py-20">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#111827]">Sign in to CivicTrack</h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Access citizen reporting, status tracking, and municipal resolution tools.
          </p>

          {displayError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-[#DC2626]"
            >
              {displayError}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#111827] transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <span>Continue with Google</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-[#64748B]">
            <div className="h-px flex-1 bg-slate-200" />
            <span>or sign in with email</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <FormField label="Email address" htmlFor="login-email" required>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="citizen@city.gov"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" required>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setResetOpen(true);
                }}
                className="text-xs font-medium text-[#14532D] hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] w-full rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#64748B]">
            New to CivicTrack?{' '}
            <Link to="/register" className="font-semibold text-[#14532D] hover:underline">
              Create a citizen account
            </Link>
          </p>
        </div>
      </main>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Reset your password">
        <form onSubmit={handlePasswordReset} className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Enter the email address associated with your CivicTrack account and we will send a
            password reset link.
          </p>
          <FormField label="Email address" htmlFor="reset-email" required>
            <input
              id="reset-email"
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#111827]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#166534]"
            >
              Send Reset Link
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
