import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import { subscribeUserNotifications } from '../services/civicService';
import { ThemeQuickPicker } from './ThemeQuickPicker';
import { BrandLogo, BrandMark } from './BrandLogo';

export function CivicTrackMark() {
  return <BrandMark className="h-7 w-7" animated />;
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { firebaseUser, profile } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { colorTheme } = useThemePreferences();
  const location = useLocation();

  useEffect(() => {
    if (!firebaseUser) {
      setUnreadCount(0);
      return;
    }
    const unsubscribe = subscribeUserNotifications(firebaseUser.uid, (items) => {
      setUnreadCount(items.filter((n) => !n.isRead).length);
    });
    return () => unsubscribe();
  }, [firebaseUser]);

  const dashboardHref =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'authority'
      ? '/authority'
      : '/dashboard';

  const navItems = [
    { label: t.navHowItWorks, to: '/#how-it-works' },
    { label: t.navExploreIssues, to: '/map' },
    { label: t.navAuthorities, to: '/#authorities' },
    { label: t.navPublicDashboard, to: '/analytics' },
    { label: t.navHelpCenter, to: '/help' },
  ];

  return (
    <header className="ct-glass sticky top-0 z-40 border-b">
      {colorTheme === 'tricolour' && <div className="ct-tricolour-strip" aria-hidden="true" />}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-8">
        {/* Brand Wordmark */}
        <Link
          to="/"
          className="flex shrink-0 items-center whitespace-nowrap"
          aria-label={`${t.brandName} ${t.brandCountry}`}
        >
          <BrandLogo variant="primary" size="sm" animated className="hidden sm:inline-flex" />
          <BrandLogo variant="compact" size="sm" animated className="sm:hidden" />
        </Link>

        {/* Primary Center Navigation (single row, 5 concise items) */}
        <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isHash = item.to.includes('#');
            const active = !isHash && location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'ct-selected border font-semibold'
                    : 'text-[var(--ct-muted)] hover:bg-[var(--color-hover-background)] hover:text-[var(--ct-ink)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions: Theme, Language, Notifications, Auth, Primary CTA */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeQuickPicker compact />

          <div
            role="group"
            aria-label="Language switcher"
            className="hidden h-9 shrink-0 items-center rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] p-0.5 text-xs font-semibold min-[380px]:inline-flex"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`whitespace-nowrap rounded-lg px-2 py-1 transition-colors ${
                language === 'en'
                  ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                  : 'text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`whitespace-nowrap rounded-lg px-2 py-1 transition-colors ${
                language === 'hi'
                  ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                  : 'text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
              }`}
            >
              हिं
            </button>
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              className={`whitespace-nowrap rounded-lg px-2 py-1 transition-colors ${
                language === 'bn'
                  ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                  : 'text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
              }`}
            >
              বাং
            </button>
          </div>

          {firebaseUser ? (
            <>
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="ct-neu relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to={dashboardHref}
                className="ct-neu hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3 text-sm font-medium text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)] lg:inline-flex"
              >
                {t.navDashboard}
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="ct-neu hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3 text-sm font-medium text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)] lg:inline-flex"
              >
                {t.navLogin}
              </Link>
              <Link
                to="/register"
                className="ct-btn-press ct-brand-gradient hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 sm:inline-flex"
              >
                Create Account
              </Link>
            </>
          )}

          {firebaseUser && (
            <Link
              to="/report"
              className="ct-btn-press ct-brand-gradient hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 sm:inline-flex"
            >
              {t.navReportIssue}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-[#0F172A] lg:hidden dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-4 ct-safe-pb lg:hidden dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const active = !item.to.includes('#') && location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:bg-[var(--color-selection-background)] dark:text-[var(--color-selection-text)]'
                      : 'text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              to="/nearby"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
            >
              {t.navNearbyIssues}
            </Link>
            <Link
              to={firebaseUser ? dashboardHref : '/login'}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
            >
              {firebaseUser ? t.navDashboard : t.navLogin}
            </Link>
            <Link
              to="/report"
              onClick={() => setMobileOpen(false)}
              className="ct-brand-gradient mt-2 flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-semibold text-white shadow-sm"
            >
              {t.navReportIssue}
            </Link>
            {!firebaseUser && (
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="ct-neu mt-1.5 flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-semibold text-[var(--ct-ink)]"
              >
                Create Account
              </Link>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-[var(--ct-border)] pt-3 min-[380px]:hidden">
              <span className="text-xs font-medium text-[var(--ct-muted)]">Language</span>
              <div
                role="group"
                aria-label="Mobile language switcher"
                className="inline-flex h-9 items-center rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] p-0.5 text-xs font-semibold"
              >
                {(['en', 'hi', 'bn'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      language === lang
                        ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                        : 'text-[var(--ct-muted)]'
                    }`}
                  >
                    {lang === 'en' ? 'EN' : lang === 'hi' ? 'हिं' : 'বাং'}
                  </button>
                ))}
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
