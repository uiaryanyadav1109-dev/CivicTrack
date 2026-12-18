import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import { subscribeUserNotifications } from '../services/civicService';

export function CivicTrackMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="#14532D" />
      <path
        d="M14 6.5C10.96 6.5 8.5 8.96 8.5 12C8.5 16.12 14 21.5 14 21.5C14 21.5 19.5 16.12 19.5 12C19.5 8.96 17.04 6.5 14 6.5Z"
        stroke="#10B981"
        strokeWidth="2"
      />
      <circle cx="14" cy="12" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { firebaseUser, profile } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { themePreference, resolvedTheme, cycleTheme } = useThemePreferences();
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

  const themeLabel =
    themePreference === 'system'
      ? `Theme: System (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`
      : themePreference === 'dark'
      ? 'Theme: Dark'
      : 'Theme: Light';

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur dark:border-[#1F2E2A] dark:bg-[#0B1110]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Wordmark */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-slate-100"
        >
          <CivicTrackMark />
          <span>
            {t.brandName} {t.brandCountry}
          </span>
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
                className={`shrink-0 whitespace-nowrap text-sm font-medium transition-colors hover:text-[#14532D] dark:hover:text-emerald-400 ${
                  active
                    ? 'text-[#14532D] underline decoration-[#10B981] decoration-2 underline-offset-8 dark:text-emerald-400'
                    : 'text-[#475569] dark:text-slate-300'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions: Theme, Language, Notifications, Auth, Primary CTA */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`${themeLabel}. Switch color theme`}
            title={themeLabel}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#243631] dark:bg-[#111917] dark:text-slate-200 dark:hover:bg-[#16211E]"
          >
            {themePreference === 'system' ? (
              <Monitor className="h-4 w-4" />
            ) : resolvedTheme === 'dark' ? (
              <Moon className="h-4 w-4 text-emerald-400" />
            ) : (
              <Sun className="h-4 w-4 text-amber-600" />
            )}
          </button>

          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex h-9 shrink-0 items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold dark:border-[#243631] dark:bg-[#111917]"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`whitespace-nowrap rounded-md px-2 py-1 transition-colors ${
                language === 'en'
                  ? 'bg-white text-[#14532D] shadow-xs dark:bg-[#1A2623] dark:text-emerald-400'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`whitespace-nowrap rounded-md px-2 py-1 transition-colors ${
                language === 'hi'
                  ? 'bg-white text-[#14532D] shadow-xs dark:bg-[#1A2623] dark:text-emerald-400'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              हिं
            </button>
          </div>

          {firebaseUser ? (
            <>
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#243631] dark:bg-[#111917] dark:text-slate-200 dark:hover:bg-[#16211E]"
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
                className="hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 lg:inline-flex dark:border-[#243631] dark:bg-[#111917] dark:text-slate-100 dark:hover:bg-[#16211E]"
              >
                {t.navDashboard}
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 lg:inline-flex dark:border-[#243631] dark:bg-[#111917] dark:text-slate-100 dark:hover:bg-[#16211E]"
            >
              {t.navLogin}
            </Link>
          )}

          <Link
            to="/report"
            className="hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#14532D] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] sm:inline-flex dark:bg-emerald-700 dark:hover:bg-emerald-600"
          >
            {t.navReportIssue}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-[#0F172A] lg:hidden dark:border-[#243631] dark:bg-[#111917] dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden dark:border-[#1F2E2A] dark:bg-[#0B1110]">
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
                      ? 'bg-emerald-50 text-[#14532D] dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#16211E]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              to="/nearby"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#16211E]"
            >
              {t.navNearbyIssues}
            </Link>
            <Link
              to={firebaseUser ? dashboardHref : '/login'}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#16211E]"
            >
              {firebaseUser ? t.navDashboard : t.navLogin}
            </Link>
            <Link
              to="/report"
              onClick={() => setMobileOpen(false)}
              className="mt-2 flex min-h-[44px] items-center justify-center rounded-lg bg-[#14532D] px-4 text-sm font-semibold text-white hover:bg-[#166534] dark:bg-emerald-700"
            >
              {t.navReportIssue}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
