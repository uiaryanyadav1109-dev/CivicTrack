import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { BrandLogo } from '../components/BrandLogo';
import { HeritageBackgroundController } from '../components/visual/indian-heritage/HeritageBackgroundController';
import { FormField, Modal } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { fetchAuthMeApi, requestPasswordResetAuditApi } from '../services/apiClient';
import { sanitizeRedirectPath } from '../utils/civicLogic';

export default function LoginPage() {
  const { signInWithGoogle, signInWithEmail, sendResetEmail, loading, error, clearError } =
    useAuth();
  const { language } = useLanguage();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = sanitizeRedirectPath(searchParams.get('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const resolvePostLoginRoute = async (): Promise<string> => {
    const rawRedirect = searchParams.get('redirect');
    if (rawRedirect) return redirectTarget;
    try {
      const me = await fetchAuthMeApi();
      return me.dashboardRoute || '/dashboard';
    } catch {
      return '/dashboard';
    }
  };

  const handleGoogleLogin = async () => {
    clearError();
    setFormError(null);
    try {
      await signInWithGoogle();
      const dest = await resolvePostLoginRoute();
      pushToast({ title: 'Signed in to CivicTrack India', variant: 'success' });
      navigate(dest);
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
      const dest = await resolvePostLoginRoute();
      pushToast({ title: 'Welcome back', variant: 'success' });
      navigate(dest);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    try {
      await requestPasswordResetAuditApi(resetEmail.trim()).catch(() => null);
      await sendResetEmail(resetEmail).catch(() => null);
      setResetOpen(false);
      pushToast({
        title: 'Password reset requested',
        message: 'If an account matches this email address, reset instructions have been sent.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not process reset request',
        message: err instanceof Error ? err.message : 'Please verify the email address.',
        variant: 'error',
      });
    }
  };

  const displayError = formError || error;

  return (
    <div className="ct-aurora-bg min-h-screen">
      <Navbar />
      <main className="ct-animate-fade-in mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid items-stretch gap-6 lg:grid-cols-12">
          {/* Atmospheric Aurora & Editorial Brand Panel */}
          <div className="ct-brand-gradient relative hidden flex-col justify-between overflow-hidden rounded-3xl p-8 text-white shadow-xl lg:col-span-5 lg:flex">
            <HeritageBackgroundController variant="auth" />
            <div className="ct-aurora-orb pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-14 -left-10 h-52 w-52 rounded-full bg-cyan-300/20 blur-2xl" />
            <div className="relative z-10">
              <BrandLogo variant="tagline" surface="dark" size="lg" />
              <h2 className="mt-5 font-display text-3xl font-bold leading-tight">
                {language === 'hi'
                  ? 'नागरिक रिपोर्टिंग और पारदर्शी समाधान'
                  : 'Transparent civic reporting across every Indian ward.'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                {language === 'hi'
                  ? 'अपनी शिकायतों को ट्रैक करें, फ़ोटो साक्ष्य देखें और नगर निगम टीमों के साथ जुड़ें।'
                  : 'Submit geo-tagged reports, track 15-stage municipal SLAs, and verify completed repairs with before-and-after evidence.'}
              </p>
            </div>
            <div className="relative z-10 space-y-3 rounded-2xl border border-white/20 bg-black/20 p-4 backdrop-blur-md">
              <div className="flex items-center gap-2.5 text-xs font-medium text-white/95">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>Verified Firebase Auth &amp; DPDP-isolated PII</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs font-medium text-white/95">
                <MapPin className="h-4 w-4 shrink-0 text-cyan-300" />
                <span>Ward, PIN &amp; ULB jurisdiction routing</span>
              </div>
            </div>
          </div>

          {/* Paper / Glass Sign-in Form */}
          <div className="ct-paper rounded-3xl p-6 sm:p-8 lg:col-span-7">
            <h1 className="font-display text-2xl font-bold text-[var(--ct-ink)]">
              {language === 'hi' ? 'CivicTrack भारत में साइन इन करें' : 'Sign in to CivicTrack India'}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ct-muted)]">
              {language === 'hi'
                ? 'नागरिक रिपोर्टिंग, शिकायत ट्रैकिंग और शहरी निकाय समाधान कार्यप्रवाह।'
                : 'Access citizen reporting, ward complaint tracking, and municipal resolution workflows.'}
            </p>

          {displayError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
            >
              {displayError}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[var(--ct-surface-subtle)]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.25 0-6.01-2.2-7-5.15H1v3.14C3.02 21.18 7.21 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5 14.02c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.16H1C.36 7.44 0 8.88 0 10.38c0 1.5.36 2.94 1 4.22l4-3.58Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.79 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.02 2.82 1 6.84l4 3.14c.99-2.95 3.75-5.23 7-5.23Z"
              />
            </svg>
            <span>{language === 'hi' ? 'Google से जारी रखें' : 'Continue with Google'}</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#1F2E2A]" />
            <span>{language === 'hi' ? 'या ईमेल से साइन इन करें' : 'or sign in with email'}</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#1F2E2A]" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <FormField label={language === 'hi' ? 'ईमेल पता' : 'Email address'} htmlFor="login-email" required>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="citizen@civictrack.in"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9] dark:focus:border-[var(--ct-accent)]"
              />
            </FormField>

            <FormField label={language === 'hi' ? 'पासवर्ड' : 'Password'} htmlFor="login-password" required>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9] dark:focus:border-[var(--ct-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </FormField>

            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="text-[var(--ct-muted)] hover:text-[var(--ct-ink)] hover:underline">
                Account recovery
              </Link>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setResetOpen(true);
                }}
                className="font-medium text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
              >
                {language === 'hi' ? 'पासवर्ड भूल गए?' : 'Forgot password?'}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="ct-btn-press ct-brand-gradient min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              {loading
                ? language === 'hi'
                  ? 'साइन इन हो रहा है...'
                  : 'Signing in...'
                : language === 'hi'
                ? 'साइन इन करें'
                : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--ct-muted)]">
            {language === 'hi' ? 'CivicTrack पर नए हैं? ' : 'New to CivicTrack India? '}
            <Link to="/register" className="font-semibold text-[var(--ct-accent)] hover:underline">
              {language === 'hi' ? 'नागरिक खाता बनाएं' : 'Create a citizen account'}
            </Link>
          </p>
        </div>
        </div>
      </main>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Reset your password">
        <form onSubmit={handlePasswordReset} className="space-y-4">
          <p className="text-sm text-[#475569] dark:text-slate-400">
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:text-[#F1F5F9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
            >
              Send Reset Link
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
