import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Lock, MailCheck, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { UserRole } from '../types/civic';
import { Navbar } from './Navbar';

export function ProtectedRoute({
  allowedRoles,
  requireVerified = false,
  children,
}: {
  allowedRoles?: UserRole[];
  requireVerified?: boolean;
  children: React.ReactNode;
}) {
  const { authReady, firebaseUser, profile, resendVerification, refreshSession } = useAuth();
  const { pushToast } = useToast();
  const location = useLocation();

  if (!authReady) {
    return (
      <div
        role="status"
        aria-label="Checking workspace access"
        className="flex min-h-screen items-center justify-center bg-[var(--ct-canvas)] dark:bg-slate-950"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-selection-border)] border-t-transparent dark:border-emerald-400" />
        <span className="sr-only">Checking workspace access...</span>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[var(--ct-canvas)] dark:bg-slate-950">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-[var(--ct-border)] bg-white p-7 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:bg-[var(--color-selection-background)] dark:text-[var(--ct-accent)]">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="mt-4 font-display text-xl font-semibold text-[#111827] dark:text-slate-100">
              Sign in required
            </h1>
            <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
              Sign in to access your CivicTrack workspace, submit reports, or manage municipal issues.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                to={`/login?redirect=${encodeURIComponent(location.pathname)}`}
                className="rounded-lg bg-[var(--ct-brand)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (profile && !profile.isActive) {
    return (
      <div className="min-h-screen bg-[var(--ct-canvas)] dark:bg-slate-950">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-red-200 bg-white p-7 text-center dark:border-red-900 dark:bg-slate-900">
            <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626] dark:text-red-400" />
            <h1 className="mt-3 font-display text-xl font-semibold text-[#111827] dark:text-slate-100">
              Account deactivated
            </h1>
            <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
              Your account is currently deactivated. Contact an administrator to restore workspace access.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (requireVerified && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[var(--ct-canvas)] dark:bg-slate-950">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-amber-200 bg-white p-7 text-center dark:border-amber-800 dark:bg-slate-900">
            <MailCheck className="mx-auto h-8 w-8 text-[#F59E0B]" />
            <h1 className="mt-3 font-display text-xl font-semibold text-[#111827] dark:text-slate-100">
              Verify your email address
            </h1>
            <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
              CivicTrack requires a verified email before submitting or updating municipal reports.
              Check your inbox for the verification link.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  await refreshSession();
                  pushToast({ title: 'Session refreshed', variant: 'info' });
                }}
                className="rounded-lg bg-[var(--ct-brand)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)]"
              >
                I have verified my email
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resendVerification();
                  pushToast({
                    title: 'Verification email sent',
                    message: 'Please check your inbox and spam folder.',
                    variant: 'success',
                  });
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Resend verification email
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentRole = profile?.role ?? 'citizen';
  if (allowedRoles && !allowedRoles.includes(currentRole)) {
    return (
      <div className="min-h-screen bg-[var(--ct-canvas)] dark:bg-slate-950">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-slate-200 bg-white p-7 text-center dark:border-slate-800 dark:bg-slate-900">
            <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626] dark:text-red-400" />
            <h1 className="mt-3 font-display text-xl font-semibold text-[#111827] dark:text-slate-100">
              Role permission required
            </h1>
            <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
              This workspace requires {allowedRoles.join(' or ')} authorization. Your current role is{' '}
              <span className="font-semibold text-[#111827] dark:text-slate-100">{currentRole}</span>.
            </p>
            <Link
              to="/dashboard"
              className="mt-5 inline-block rounded-lg bg-[var(--ct-brand)] px-5 py-2.5 text-sm font-medium text-white dark:bg-[var(--ct-brand)]"
            >
              Return to Citizen Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
