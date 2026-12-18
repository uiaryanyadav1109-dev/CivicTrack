import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { FormField } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

export default function RegisterPage() {
  const { signInWithGoogle, registerWithEmail, loading, error, clearError } = useAuth();
  const { language } = useLanguage();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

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
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    try {
      await registerWithEmail({ fullName, email, password });
      pushToast({
        title: 'Account created',
        message: 'A verification link has been sent to your email address.',
        variant: 'success',
      });
      navigate('/dashboard');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const displayError = formError || error;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#111827]">
            {language === 'hi' ? 'CivicTrack भारत खाता बनाएं' : 'Create a CivicTrack India account'}
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            {language === 'hi'
              ? 'नए खाते नागरिक अनुमतियों के साथ बनते हैं। अधिकारी भूमिका केवल व्यवस्थापक द्वारा दी जाती है।'
              : 'New accounts register with standard Citizen permissions. Administrators assign Municipal Authority roles.'}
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
            onClick={handleGoogleRegister}
            className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#111827] hover:bg-slate-50 disabled:opacity-50"
          >
            {language === 'hi' ? 'Google से पंजीकरण करें' : 'Sign up with Google'}
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-[#64748B]">
            <div className="h-px flex-1 bg-slate-200" />
            <span>{language === 'hi' ? 'या ईमेल से पंजीकरण करें' : 'or register with email'}</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label={language === 'hi' ? 'पूरा नाम' : 'Full Name'} htmlFor="reg-name" required>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <FormField label={language === 'hi' ? 'ईमेल पता' : 'Email Address'} htmlFor="reg-email" required>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav.sharma@civictrack.in"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <FormField
              label={language === 'hi' ? 'पासवर्ड' : 'Password'}
              htmlFor="reg-password"
              required
              hint={language === 'hi' ? 'न्यूनतम 6 अक्षर' : 'Minimum 6 characters'}
            >
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <FormField
              label={language === 'hi' ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'}
              htmlFor="reg-confirm"
              required
            >
              <input
                id="reg-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] w-full rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              {loading
                ? language === 'hi'
                  ? 'खाता बन रहा है...'
                  : 'Creating account...'
                : language === 'hi'
                ? 'नागरिक खाता बनाएं'
                : 'Create Citizen Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#64748B]">
            {language === 'hi' ? 'पहले से खाता है? ' : 'Already registered? '}
            <Link to="/login" className="font-semibold text-[#14532D] hover:underline">
              {language === 'hi' ? 'साइन इन करें' : 'Sign in'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
