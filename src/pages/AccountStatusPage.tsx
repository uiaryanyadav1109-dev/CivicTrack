import React from 'react';
import { CheckCircle2, Clock, MailCheck, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AccountStatusPage() {
  const { firebaseUser, profile, resendVerification, refreshSession, signOutUser } = useAuth();
  const { pushToast } = useToast();

  const dashboardHref =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'authority'
        ? '/authority'
        : '/dashboard';

  return (
    <div className="ct-aurora-bg min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="ct-paper rounded-3xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[var(--ct-ink)]">
            Account &amp; Verification Status
          </h1>
          <p className="mt-1 text-sm text-[var(--ct-muted)]">
            Review your current CivicTrack authentication state, email verification, and role status.
          </p>

          {!firebaseUser ? (
            <div className="mt-6 rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-5 text-center">
              <Clock className="mx-auto h-8 w-8 text-[var(--ct-muted)]" />
              <p className="mt-3 text-sm font-semibold text-[var(--ct-ink)]">No Active Session</p>
              <p className="mt-1 text-xs text-[var(--ct-muted)]">
                Your session may have expired or you have signed out.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Link to="/login" className="ct-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">
                  Sign In
                </Link>
                <Link
                  to="/forgot-password"
                  className="rounded-xl border border-[var(--ct-border)] px-4 py-2 text-xs font-medium text-[var(--ct-ink)]"
                >
                  Recover Account
                </Link>
              </div>
            </div>
          ) : profile && !profile.isActive ? (
            <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50/60 p-5 dark:border-red-900/60 dark:bg-red-950/20">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                <div className="text-xs">
                  <p className="font-semibold text-red-700 dark:text-red-300">
                    Account Deactivated / Suspended
                  </p>
                  <p className="mt-1 text-[var(--ct-muted)]">
                    Access to your CivicTrack workspace is currently suspended. Contact platform support or an administrator if you need reactivation.
                  </p>
                  <button
                    type="button"
                    onClick={signOutUser}
                    className="mt-3 rounded-lg border border-red-300 px-3 py-1.5 font-semibold text-red-700 dark:border-red-800 dark:text-red-300"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ct-ink)]">Email Verification</span>
                  {firebaseUser.emailVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      <MailCheck className="h-3.5 w-3.5" />
                      Verification Required
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-xs text-[var(--ct-muted)]">{firebaseUser.email}</p>

                {!firebaseUser.emailVerified && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await resendVerification();
                        pushToast({ title: 'Verification email sent', variant: 'success' });
                      }}
                      className="ct-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      Resend Verification Email
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await refreshSession();
                        pushToast({ title: 'Verification status refreshed', variant: 'info' });
                      }}
                      className="rounded-lg border border-[var(--ct-border)] px-3 py-1.5 text-xs font-medium text-[var(--ct-ink)]"
                    >
                      I Verified My Email
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ct-ink)]">Role &amp; Workspace</span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-selection-text)]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {profile?.role || 'citizen'}
                  </span>
                </div>
                {profile?.organizationName && (
                  <p className="mt-1 text-xs text-[var(--ct-muted)]">
                    Organization: {profile.organizationName}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <Link
                  to="/settings"
                  className="rounded-xl border border-[var(--ct-border)] px-4 py-2 text-xs font-medium text-[var(--ct-ink)]"
                >
                  Open Settings
                </Link>
                <Link
                  to={dashboardHref}
                  className="ct-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  Go to Dashboard
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
