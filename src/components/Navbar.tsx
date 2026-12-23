import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { subscribeUserNotifications } from '../services/civicService';
import { ThemeQuickPicker } from './ThemeQuickPicker';
import { LanguageSwitcher } from './LanguageSwitcher';
import { BrandLogo, BrandMark } from './BrandLogo';

export function CivicTrackMark() {
  return <BrandMark className="h-7 w-7" />;
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { firebaseUser, profile } = useAuth();
  const { t } = useLanguage();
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

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    <header
      className={`sticky top-0 z-40 border-b border-[var(--ct-border)] backdrop-blur-md transition-[background-color,box-shadow] duration-200 ${
        scrolled
          ? 'bg-[var(--ct-surface)]/95 shadow-xs'
          : 'bg-[var(--ct-surface)]/85'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand Wordmark */}
        <Link
          to="/"
          className="flex shrink-0 items-center whitespace-nowrap rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ct-ring)]"
          aria-label={`${t.brandName} ${t.brandCountry}`}
        >
          <BrandLogo variant="primary" size="sm" className="hidden sm:inline-flex" />
          <BrandLogo variant="compact" size="sm" className="sm:hidden" />
        </Link>

        {/* Primary Center Navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isHash = item.to.includes('#');
            const active = !isHash && location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`relative shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ct-ring)] ${
                  active
                    ? 'font-semibold text-[var(--ct-ink)] after:absolute after:inset-x-3 after:bottom-0.5 after:h-[2px] after:rounded-full after:bg-[var(--ct-accent)]'
                    : 'font-medium text-[var(--ct-muted)] hover:bg-[var(--color-hover-background)] hover:text-[var(--ct-ink)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeQuickPicker compact />

          <LanguageSwitcher className="hidden min-[380px]:inline-flex" />

          {firebaseUser ? (
            <>
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ct-ring)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to={dashboardHref}
                className="hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-sm font-medium text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)] lg:inline-flex"
              >
                {t.navDashboard}
              </Link>
              <Link
                to="/report"
                className="ct-btn-press ct-btn-primary hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold sm:inline-flex"
              >
                {t.navReportIssue}
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm font-medium text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)] lg:inline-flex"
              >
                {t.navLogin}
              </Link>
              <Link
                to="/register"
                className="ct-btn-press ct-btn-primary hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold sm:inline-flex"
              >
                Create Account
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
          className="ct-animate-fade-in max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[var(--ct-border)] bg-[var(--ct-surface)] px-4 py-4 ct-safe-pb lg:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const active = !item.to.includes('#') && location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm transition-colors ${
                    active
                      ? 'bg-[var(--color-selection-background)] font-semibold text-[var(--ct-ink)]'
                      : 'font-medium text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              to="/nearby"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
            >
              {t.navNearbyIssues}
            </Link>
            <Link
              to={firebaseUser ? dashboardHref : '/login'}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
            >
              {firebaseUser ? t.navDashboard : t.navLogin}
            </Link>

            <div className="mt-3 flex flex-col gap-2 border-t border-[var(--ct-border)] pt-3">
              <Link
                to="/report"
                onClick={() => setMobileOpen(false)}
                className="ct-btn-primary flex min-h-[44px] items-center justify-center rounded-lg px-4 text-sm font-semibold"
              >
                {t.navReportIssue}
              </Link>
              {!firebaseUser && (
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="ct-btn-outline flex min-h-[44px] items-center justify-center rounded-lg px-4 text-sm font-semibold"
                >
                  Create Account
                </Link>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--ct-border)] pt-3 min-[380px]:hidden">
              <span className="text-xs font-medium text-[var(--ct-muted)]">Language</span>
              <LanguageSwitcher ariaLabel="Mobile language switcher" />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
