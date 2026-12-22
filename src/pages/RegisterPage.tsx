import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
  User,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { BrandLogo } from '../components/BrandLogo';
import { HeritageBackgroundController } from '../components/visual/indian-heritage/HeritageBackgroundController';
import { FormField } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { validateRegistrationApi } from '../services/apiClient';
import { isValidIndianMobile, normalizeIndianMobile } from '../utils/indiaGeo';

type SignupRoleChoice = 'citizen' | 'authority' | 'field_officer' | 'department_head';

const SIGNUP_ROLE_CARDS: Array<{
  id: SignupRoleChoice;
  title: string;
  eligibility: string;
  description: string;
  icon: typeof User;
}> = [
  {
    id: 'citizen',
    title: 'Citizen',
    eligibility: 'Public self-registration',
    description: 'Report civic issues, track complaints, and confirm or dispute repairs.',
    icon: User,
  },
  {
    id: 'authority',
    title: 'Authority Officer',
    eligibility: 'Requires admin verification',
    description: 'Request municipal/organization onboarding to manage verified ward complaints.',
    icon: Building2,
  },
  {
    id: 'field_officer',
    title: 'Field Officer',
    eligibility: 'Requires organization invite',
    description: 'Join an authorized department via invitation to log inspections and evidence.',
    icon: Wrench,
  },
  {
    id: 'department_head',
    title: 'Department Head',
    eligibility: 'Requires authorized appointment',
    description: 'Supervise department queues, officer workload, and SLA escalations.',
    icon: ShieldCheck,
  },
];

export default function RegisterPage() {
  const {
    signInWithGoogle,
    registerWithEmail,
    updateProfileData,
    loading,
    error,
    clearError,
  } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectAfter = searchParams.get('redirect');

  const [selectedRole, setSelectedRole] = useState<SignupRoleChoice>('citizen');
  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  const handleGoogleRegister = async () => {
    clearError();
    setFormError(null);
    try {
      await signInWithGoogle();
      pushToast({ title: 'Account ready', variant: 'success' });
      navigate('/dashboard');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Google sign-up failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim().includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    const cleanPhone = phone.trim();
    if (cleanPhone && !isValidIndianMobile(cleanPhone)) {
      setFormError('Enter a valid 10-digit Indian mobile number (+91) or leave it blank.');
      return;
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setFormError('Please accept the CivicTrack Terms of Service and Privacy Policy.');
      return;
    }

    try {
      await validateRegistrationApi({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: cleanPhone ? normalizeIndianMobile(cleanPhone) : '',
        password,
        acceptedTerms,
      });
      await registerWithEmail({ fullName, email, password });
      if (cleanPhone) {
        await updateProfileData({
          fullName: fullName.trim(),
          phone: normalizeIndianMobile(cleanPhone),
        }).catch(() => null);
      }
      setRegistrationComplete(true);
      pushToast({
        title: 'Account created',
        message: 'A verification link has been sent to your email address.',
        variant: 'success',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const displayError = formError || error;
  const passwordStrongEnough = password.length >= 8;
  const passwordsMatch = Boolean(confirmPassword && password === confirmPassword);

  return (
    <div className="ct-aurora-bg min-h-screen">
      <Navbar />
      <main className="ct-animate-fade-in mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid items-stretch gap-6 lg:grid-cols-12">
          {/* Atmospheric Aurora & Onboarding Panel */}
          <div className="ct-brand-gradient relative hidden flex-col justify-between overflow-hidden rounded-3xl p-8 text-white shadow-xl lg:col-span-5 lg:flex">
            <HeritageBackgroundController variant="auth" />
            <div className="ct-aurora-orb pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-14 -left-10 h-52 w-52 rounded-full bg-violet-300/20 blur-2xl" />
            <div className="relative z-10">
              <BrandLogo variant="tagline" surface="dark" size="lg" />
              <h2 className="mt-5 font-display text-3xl font-bold leading-tight">
                {language === 'hi'
                  ? 'अपने शहर की समस्याएं सीधे दर्ज करें'
                  : 'Join citizens improving neighborhood infrastructure.'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/85">
                {language === 'hi'
                  ? 'ईमेल सत्यापन के बाद आप शिकायतें दर्ज कर सकते हैं और समाधान की पुष्टि कर सकते हैं।'
                  : 'Create a verified Citizen account in seconds. Authority and Department Head roles are provisioned separately by platform administrators.'}
              </p>
            </div>
            <div className="relative z-10 space-y-3 rounded-2xl border border-white/20 bg-black/20 p-4 backdrop-blur-md">
              <div className="flex items-center gap-2.5 text-xs font-medium text-white/95">
                <UserCheck className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>Instant Citizen tracking &amp; after-repair verification</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs font-medium text-white/95">
                <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-300" />
                <span>Role-based authority onboarding via admin invites</span>
              </div>
            </div>
          </div>

          <div className="ct-paper rounded-3xl p-6 sm:p-8 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-selection-text)]">
                Step {step} of 2 · {step === 1 ? 'Select Account Type' : 'Account & Verification'}
              </span>
              {step === 2 && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)] hover:underline"
                >
                  Change Role
                </button>
              )}
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--ct-ink)]">
              {language === 'hi' ? 'CivicTrack भारत खाता बनाएं' : 'Create a CivicTrack India account'}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ct-muted)]">
              {language === 'hi'
                ? 'नए खाते नागरिक अनुमतियों के साथ बनते हैं। अधिकारी भूमिका केवल व्यवस्थापक द्वारा दी जाती है।'
                : 'Public registration creates a Citizen account. Authority, Field Officer, and Department Head access require verification or invitation.'}
            </p>

          {step === 1 ? (
            <div className="mt-6 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {SIGNUP_ROLE_CARDS.map((card) => {
                  const Icon = card.icon;
                  const active = selectedRole === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedRole(card.id)}
                      aria-pressed={active}
                      className={`rounded-2xl border p-4 text-left transition ${
                        active
                          ? 'ct-selected'
                          : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] hover:border-[var(--color-selection-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ct-ink)]">
                          <Icon className="h-4 w-4 text-[var(--color-selection-icon)]" />
                          {card.title}
                        </span>
                        <span className="rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--ct-muted)]">
                          {card.eligibility}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[var(--ct-muted)]">{card.description}</p>
                    </button>
                  );
                })}
              </div>

              {selectedRole !== 'citizen' && (
                <div className="rounded-xl border border-amber-300/60 bg-amber-50/50 p-3.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/20 dark:text-amber-200">
                  {selectedRole === 'authority'
                    ? 'Authority Officer accounts start as Citizen accounts until you submit organization details and receive administrator verification.'
                    : 'Field Officers and Department Heads cannot self-grant privileges. Create your account with your invited email and accept your organization invitation after verification.'}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep(2)}
                className="ct-btn-press ct-brand-gradient min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110"
              >
                Continue as {SIGNUP_ROLE_CARDS.find((c) => c.id === selectedRole)?.title}
              </button>
            </div>
          ) : (
            <>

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
            onClick={handleGoogleRegister}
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
            <span>{language === 'hi' ? 'Google से पंजीकरण करें' : 'Sign up with Google'}</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#1F2E2A]" />
            <span>{language === 'hi' ? 'या ईमेल से पंजीकरण करें' : 'or register with email'}</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-[#1F2E2A]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {registrationComplete ? (
              <div className="rounded-2xl border border-emerald-300/60 bg-emerald-50/60 p-6 text-center dark:border-emerald-800/60 dark:bg-emerald-950/20">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                <h2 className="mt-3 font-display text-lg font-bold text-[var(--ct-ink)]">
                  Citizen Account Created
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ct-muted)]">
                  We sent a verification link to <strong className="font-mono text-[var(--ct-ink)]">{email}</strong>.
                  Verify your email before submitting municipal complaints.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        redirectAfter && redirectAfter.startsWith('/') && !redirectAfter.startsWith('//')
                          ? redirectAfter
                          : selectedRole === 'authority'
                            ? '/settings/account'
                            : '/citizen/dashboard'
                      )
                    }
                    className="ct-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    {selectedRole === 'authority'
                      ? 'Continue to Authority Onboarding'
                      : 'Continue to Dashboard'}
                  </button>
                  <Link
                    to="/account/status"
                    className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-4 py-2 text-xs font-semibold text-[var(--ct-ink)]"
                  >
                    Check Verification Status
                  </Link>
                </div>
              </div>
            ) : (
              <>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={language === 'hi' ? 'पूरा नाम' : 'Full Name'} htmlFor="reg-name" required>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9] dark:focus:border-[var(--ct-accent)]"
                />
              </FormField>

              <FormField label="Preferred Language" htmlFor="reg-lang">
                <select
                  id="reg-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'en' | 'hi' | 'bn')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
                >
                  <option value="en">English (India)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="bn">বাংলা (Bengali)</option>
                </select>
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={language === 'hi' ? 'ईमेल पता' : 'Email Address'} htmlFor="reg-email" required>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav.sharma@civictrack.in"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9] dark:focus:border-[var(--ct-accent)]"
                />
              </FormField>

              <FormField label="Mobile Number (Optional)" htmlFor="reg-phone" hint="10-digit +91 mobile">
                <input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
                />
              </FormField>
            </div>

            <FormField
              label={language === 'hi' ? 'पासवर्ड' : 'Password'}
              htmlFor="reg-password"
              required
              hint={language === 'hi' ? 'न्यूनतम 6 अक्षर (8+ अनुशंसित)' : 'Minimum 6 characters (8+ recommended)'}
            >
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
              {password.length > 0 && (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    passwordStrongEnough
                      ? 'text-[var(--ct-accent)] dark:text-[var(--ct-accent)]'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {passwordStrongEnough
                    ? 'Good password length'
                    : password.length >= 6
                    ? 'Meets minimum length (6+); 8+ characters recommended'
                    : `${6 - password.length} more character(s) needed`}
                </p>
              )}
            </FormField>

            <FormField
              label={language === 'hi' ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'}
              htmlFor="reg-confirm"
              required
            >
              <div className="relative">
                <input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9] dark:focus:border-[var(--ct-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirmPassword.length > 0 && (
                <p
                  className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium ${
                    passwordsMatch
                      ? 'text-[var(--ct-accent)] dark:text-[var(--ct-accent)]'
                      : 'text-[#DC2626] dark:text-red-400'
                  }`}
                >
                  {passwordsMatch && <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
                </p>
              )}
            </FormField>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3 text-xs text-[var(--ct-muted)]">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-control-checked)]"
              />
              <span>
                I accept the CivicTrack India{' '}
                <Link to="/transparency" className="font-semibold text-[var(--ct-accent)] hover:underline">
                  Public Transparency &amp; Retention Policy
                </Link>{' '}
                and understand that submitted civic complaints are retained for municipal accountability.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="ct-btn-press ct-brand-gradient min-h-[44px] w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              {loading
                ? language === 'hi'
                  ? 'खाता बन रहा है...'
                  : 'Creating account...'
                : language === 'hi'
                ? 'नागरिक खाता बनाएं'
                : 'Create Citizen Account'}
            </button>
              </>
            )}
          </form>

          <p className="mt-6 text-center text-sm text-[var(--ct-muted)]">
            {language === 'hi' ? 'पहले से खाता है? ' : 'Already registered? '}
            <Link to="/login" className="font-semibold text-[var(--ct-accent)] hover:underline">
              {language === 'hi' ? 'साइन इन करें' : 'Sign in'}
            </Link>
          </p>
            </>
          )}
        </div>
        </div>
      </main>
    </div>
  );
}
