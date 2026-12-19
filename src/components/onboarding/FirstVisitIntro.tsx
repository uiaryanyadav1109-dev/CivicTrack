import { Compass, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useOnboarding } from '../../context/OnboardingContext';

export function FirstVisitIntro() {
  const { firebaseUser } = useAuth();
  const { language } = useLanguage();
  const { progress, startTour, dismissIntro } = useOnboarding();

  if (
    firebaseUser ||
    progress.introDismissed ||
    !progress.guidedToursEnabled ||
    progress.activeTourId !== null
  ) {
    return null;
  }

  const copy =
    language === 'hi'
      ? {
          eyebrow: 'पहली बार आगंतुक मार्गदर्शिका · रिपोर्ट करें. ट्रैक करें. समाधान पाएं.',
          title: 'आपका शहर. आपकी आवाज़. बेहतर नागरिक सेवाएं.',
          body: 'CivicTrack India नागरिकों को स्थानीय समस्याएं दर्ज करने, प्रगति देखने और सत्यापित नगर निकायों के साथ जुड़ने में मदद करता है। स्वचालित रूटिंग सत्यापित अधिकारी डेटा पर निर्भर करती है।',
          start: 'इंटरैक्टिव टूर शुरू करें',
          signup: 'नागरिक खाता बनाएं',
          skip: 'परिचय छोड़ें',
        }
      : language === 'bn'
        ? {
            eyebrow: 'প্রথমবার ভিজিটর গাইড · রিপোর্ট করুন. ট্র্যাক করুন. সমাধান পান.',
            title: 'আপনার শহর. আপনার কণ্ঠস্বর. উন্নত নাগরিক পরিষেবা.',
            body: 'CivicTrack India নাগরিকদের স্থানীয় সমস্যা জানাতে, অগ্রগতি দেখতে এবং যাচাইকৃত কর্তৃপক্ষের সাথে কাজ করতে সাহায্য করে।',
            start: 'ইন্টারেক্টিভ ট্যুর শুরু করুন',
            signup: 'নাগরিক অ্যাকাউন্ট তৈরি করুন',
            skip: 'পরিচিতি এড়িয়ে যান',
          }
        : {
            eyebrow: 'First-Time Visitor Guide · Report. Track. Resolve.',
            title: 'Your city. Your voice. Better civic services.',
            body: 'CivicTrack India helps citizens report local civic issues, follow progress transparently, and collaborate with participating authorities where verified jurisdiction data is configured.',
            start: 'Start Exploring',
            signup: 'Create Account',
            skip: 'Skip Introduction',
          };

  return (
    <section
      aria-label="Welcome to CivicTrack India"
      className="ct-animate-fade-in mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-selection-border)] bg-[var(--ct-surface)] p-5 shadow-sm sm:p-6">
        <button
          type="button"
          onClick={dismissIntro}
          aria-label={copy.skip}
          className="absolute right-3 top-3 rounded-lg p-1.5 text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div className="flex items-start gap-4">
            <img
              src="/src/assets/images/indian_civic_avenue_1797571626952.jpg"
              alt="Indian urban civic street"
              loading="lazy"
              className="hidden h-20 w-24 shrink-0 rounded-xl border border-[var(--ct-border)] object-cover sm:block"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <BrandLogo variant="icon" size="sm" animated />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-selection-text)]">
                  {copy.eyebrow}
                </span>
              </div>
              <h2 className="mt-2 font-display text-lg font-bold text-[var(--ct-ink)]">
                {copy.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ct-muted)]">{copy.body}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
            <button
              type="button"
              onClick={() => startTour('visitor', 0)}
              className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Compass className="h-3.5 w-3.5" />
              {copy.start}
            </button>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-4 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {copy.signup}
            </Link>
            <button
              type="button"
              onClick={dismissIntro}
              className="px-2 py-1.5 text-xs font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
            >
              {copy.skip}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
