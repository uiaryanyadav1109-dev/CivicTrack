import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { Navbar } from '../components/Navbar';
import { FormField } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { requestPasswordResetAuditApi } from '../services/apiClient';

export default function ForgotPasswordPage() {
  const { sendResetEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordResetAuditApi(trimmed);
      // Always attempt Firebase reset silently so we never enumerate existing accounts
      await sendResetEmail(trimmed).catch(() => null);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process recovery request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ct-aurora-bg min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="ct-paper rounded-3xl p-6 sm:p-8">
          <BrandLogo variant="compact" size="sm" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[var(--ct-ink)]">
            Password &amp; Account Recovery
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ct-muted)]">
            Enter your registered email address. If an account exists, a single-use password reset link will be sent.
          </p>

          {submitted ? (
            <div className="mt-6 rounded-2xl border border-emerald-300/60 bg-emerald-50/60 p-5 dark:border-emerald-800/60 dark:bg-emerald-950/20">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xs leading-relaxed text-[var(--ct-ink)]">
                  <p className="font-semibold">Recovery request processed</p>
                  <p className="mt-1 text-[var(--ct-muted)]">
                    If <span className="font-mono text-[var(--ct-ink)]">{email}</span> is registered with email/password sign-in, check your inbox and spam folder for the reset link. If you normally sign in with Google, return to Sign In and choose Continue with Google.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to="/login"
                  className="ct-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  Return to Sign In
                </Link>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="rounded-xl border border-[var(--ct-border)] px-4 py-2 text-xs font-medium text-[var(--ct-ink)]"
                >
                  Try Another Email
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <FormField label="Email Address" htmlFor="recovery-email" required>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--ct-muted)]" />
                  <input
                    id="recovery-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="citizen@civictrack.in"
                    className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] py-2.5 pl-9 pr-3 text-sm text-[var(--ct-ink)]"
                  />
                </div>
              </FormField>

              <button
                type="submit"
                disabled={submitting}
                className="ct-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {submitting ? 'Sending Reset Link...' : 'Send Recovery Link'}
              </button>
            </form>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-[var(--ct-border)] pt-4 text-xs text-[var(--ct-muted)]">
            <Link to="/login" className="inline-flex items-center gap-1 hover:text-[var(--ct-ink)]">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
            <Link to="/help" className="hover:text-[var(--ct-ink)] hover:underline">
              Need help?
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
