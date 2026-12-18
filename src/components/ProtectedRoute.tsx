import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Lock, ShieldAlert, MailCheck } from 'lucide-react';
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
        className="flex min-h-screen items-center justify-center bg-[#F8FAFC]"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#14532D] border-t-transparent" />
        <span className="sr-only">Checking workspace access...</span>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-7 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-[#14532D]">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="mt-4 font-display text-xl font-semibold text-[#111827]">
              Sign in required
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
              Sign in to access your CivicTrack workspace, submit reports, or manage municipal issues.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                to={`/login?redirect=${encodeURIComponent(location.pathname)}`}
                className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#166534]"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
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
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-red-200 bg-white p-7 text-center">
            <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h1 className="mt-3 font-display text-xl font-semibold text-[#111827]">
              Account deactivated
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
              Your account is currently deactivated. Contact an administrator to restore workspace access.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (requireVerified && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-amber-200 bg-white p-7 text-center">
            <MailCheck className="mx-auto h-8 w-8 text-[#F59E0B]" />
            <h1 className="mt-3 font-display text-xl font-semibold text-[#111827]">
              Verify your email address
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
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
                className="rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#166534]"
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
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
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
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-xl border border-slate-200 bg-white p-7 text-center">
            <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h1 className="mt-3 font-display text-xl font-semibold text-[#111827]">
              Role permission required
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
              This workspace requires {allowedRoles.join(' or ')} authorization. Your current role is{' '}
              <span className="font-semibold text-[#111827]">{currentRole}</span>.
            </p>
            <Link
              to="/dashboard"
              className="mt-5 inline-block rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white"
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
