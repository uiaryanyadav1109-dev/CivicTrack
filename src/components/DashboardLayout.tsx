import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ClipboardList,
  Compass,
  Cpu,
  FilePlus2,
  FileSpreadsheet,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  Timer,
  UserCircle,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import { subscribeUserNotifications } from '../services/civicService';
import type { NotificationItem } from '../types/civic';
import { BrandLogo } from './BrandLogo';
import { ThemeQuickPicker } from './ThemeQuickPicker';
import { HeritageBackgroundController } from './visual/indian-heritage/HeritageBackgroundController';

interface NavLinkItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

interface NavGroup {
  heading: string;
  items: NavLinkItem[];
}

export function DashboardLayout({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('civictrack_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [quickSearch, setQuickSearch] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const { firebaseUser, profile, authorityMember, signOutUser } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { colorTheme } = useThemePreferences();
  const location = useLocation();
  const navigate = useNavigate();

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('civictrack_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickSearch.trim();
    if (!trimmed) return;
    const targetBase =
      role === 'authority' || role === 'admin' ? '/authority/issues' : '/my-reports';
    navigate(`${targetBase}?q=${encodeURIComponent(trimmed)}`);
    setQuickSearch('');
  };

  useEffect(() => {
    if (!firebaseUser) {
      setUnreadCount(0);
      setRecentNotifs([]);
      return;
    }
    const unsub = subscribeUserNotifications(firebaseUser.uid, (items) => {
      setUnreadCount(items.filter((i) => !i.isRead).length);
      setRecentNotifs(items.slice(0, 4));
    });
    return () => unsub();
  }, [firebaseUser]);

  useEffect(() => {
    if (!notifOpen && !profileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [notifOpen, profileOpen]);

  const role = profile?.role ?? 'citizen';
  const roleLabel =
    role === 'admin'
      ? 'Platform Administrator'
      : role === 'authority'
      ? authorityMember?.authorityLevel === 'department_head'
        ? 'Department Head'
        : 'Field Officer'
      : 'Citizen Account';

  const navGroups: NavGroup[] = [
    {
      heading: 'Citizen Workspace',
      items: [
        { label: t.navDashboard, to: '/dashboard', icon: LayoutDashboard },
        { label: t.navReportIssue, to: '/report', icon: FilePlus2 },
        { label: t.navMyReports, to: '/my-reports', icon: ClipboardList },
        { label: 'Reports & Exports', to: '/reports', icon: FileSpreadsheet },
        { label: t.navNearbyIssues, to: '/nearby', icon: Compass },
        { label: t.navExploreIssues, to: '/map', icon: MapPin },
        { label: t.navPublicDashboard, to: '/analytics', icon: BarChart3 },
      ],
    },
    ...(role === 'authority' || role === 'admin'
      ? [
          {
            heading: 'Field & Authority Ops',
            items: [
              { label: t.navAuthorityOps, to: '/authority', icon: Wrench },
              { label: 'Field & Issue Queue', to: '/authority/issues', icon: ClipboardList },
              { label: 'SLA & Escalations', to: '/authority/sla', icon: Timer },
              { label: 'AI Insights & Assistant', to: '/authority/ai-insights', icon: Cpu },
            ],
          },
        ]
      : []),
    ...(role === 'admin'
      ? [
          {
            heading: 'Admin Governance',
            items: [
              { label: t.navAdminGovernance, to: '/admin', icon: Shield },
              { label: 'Executive Analytics', to: '/admin/analytics', icon: BarChart3 },
            ],
          },
        ]
      : []),
    {
      heading: 'Account & Support',
      items: [
        { label: t.navNotifications, to: '/notifications', icon: Bell, badge: unreadCount },
        { label: t.navHelpCenter, to: '/help', icon: HelpCircle },
        { label: t.navProfile, to: '/profile', icon: UserCircle },
      ],
    },
  ];

  const userInitials = (profile?.fullName || 'CT')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleLogout = async () => {
    await signOutUser();
    navigate('/');
  };

  const renderSidebarContent = (showCloseButton: boolean, isCollapsed = false) => (
    <div
      className={`flex h-full flex-col justify-between bg-[var(--ct-surface)] py-5 ${
        isCollapsed ? 'px-2.5' : 'px-4'
      }`}
    >
      <div>
        <div
          className={`flex items-center gap-2 ${
            isCollapsed ? 'justify-center px-0' : 'justify-between px-2'
          }`}
        >
          <Link
            to="/"
            title={`${t.brandName} ${t.brandCountry}`}
            className="flex items-center"
          >
            <BrandLogo variant={isCollapsed ? 'icon' : 'primary'} size="sm" animated />
          </Link>
          {showCloseButton ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close workspace navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[var(--ct-surface-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={toggleSidebarCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:inline-flex dark:text-slate-300 dark:hover:bg-[var(--ct-surface-subtle)]"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {isCollapsed && !showCloseButton && (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[var(--ct-surface-subtle)]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mt-5 border-t border-[var(--ct-border)] pt-4">
          <nav className="space-y-4" aria-label="Workspace navigation">
            {navGroups.map((group) => (
              <div key={group.heading}>
                {!isCollapsed && (
                  <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ct-muted)]">
                    {group.heading}
                  </p>
                )}
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        title={item.label}
                        onClick={() => setSidebarOpen(false)}
                        className={`relative flex min-h-[38px] items-center rounded-xl py-2 text-sm font-medium transition-all ${
                          isCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3'
                        } ${
                          active
                            ? 'ct-brand-gradient text-white shadow-sm'
                            : 'text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]'
                        }`}
                      >
                        <span className={`flex min-w-0 items-center ${isCollapsed ? '' : 'gap-3'}`}>
                          <Icon className="h-4 w-4 shrink-0" />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                              isCollapsed ? 'absolute right-1 top-1' : ''
                            } ${
                              active ? 'bg-white text-[var(--ct-brand)]' : 'bg-red-600 text-white'
                            }`}
                          >
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-[var(--ct-border)]">
        {!isCollapsed && (
          <div className="px-2">
            <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              {profile?.fullName ?? 'Signed-in User'}
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400">{roleLabel}</p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          title={t.navSignOut}
          className={`mt-3 flex w-full min-h-[40px] items-center rounded-lg py-2 text-sm font-medium text-[#475569] transition-colors hover:bg-slate-100 hover:text-[#DC2626] dark:text-slate-300 dark:hover:bg-[var(--ct-surface-subtle)] dark:hover:text-red-400 ${
            isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>{t.navSignOut}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="ct-aurora-bg flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[var(--ct-border)] bg-[var(--ct-surface)] transition-[width] duration-200 lg:block print:hidden ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">
          {renderSidebarContent(false, sidebarCollapsed)}
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-dvh w-72 max-w-[85vw] overflow-y-auto border-r border-[var(--ct-border)] bg-[var(--ct-surface)] ct-safe-pb">
            {renderSidebarContent(true, false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <HeritageBackgroundController variant="subtle" />
        <header className="ct-glass sticky top-0 z-30 border-b print:hidden">
          {colorTheme === 'tricolour' && <div className="ct-tricolour-strip" aria-hidden="true" />}
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace navigation"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-[#0F172A] lg:hidden dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-200"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-[#64748B] dark:text-slate-400">{breadcrumb}</p>
              <h1 className="truncate font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                {title}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <form onSubmit={handleQuickSearchSubmit} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                aria-label="Quick search complaint ID or ward"
                placeholder="Search CT-ID or ward..."
                className="ct-inset h-9 w-44 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] pl-8 pr-2.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:w-56 focus:border-[var(--ct-accent)] focus:outline-none transition-all dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100"
              />
            </form>
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-expanded={notifOpen}
                aria-label={`Notifications (${unreadCount} unread)`}
                title="Notifications"
                className="ct-neu relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ct-ink)] transition-colors hover:bg-[var(--ct-surface-subtle)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-md bg-red-600 px-1 py-0.2 font-mono text-[9px] font-bold text-white tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Recent notifications"
                  className="ct-glass ct-animate-scale-in fixed inset-x-3 top-16 z-50 max-h-[75dvh] overflow-y-auto rounded-2xl p-3.5 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
                >
                  <div className="flex items-center justify-between border-b border-[var(--ct-border)] pb-2">
                    <span className="font-display text-xs font-semibold text-[var(--ct-ink)]">
                      Notifications
                    </span>
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-semibold text-[var(--ct-accent)] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {recentNotifs.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--ct-muted)]">
                        No recent notifications.
                      </p>
                    ) : (
                      recentNotifs.map((n) => (
                        <Link
                          key={n.id}
                          to={n.issueId ? `/issues/${n.issueId}` : '/notifications'}
                          onClick={() => setNotifOpen(false)}
                          className="block rounded-xl px-2.5 py-2 text-xs transition-colors hover:bg-[var(--ct-surface-subtle)]"
                        >
                          <p className="font-semibold text-[var(--ct-ink)] line-clamp-1">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--ct-muted)] line-clamp-2">
                            {n.message}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div ref={profileRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-expanded={profileOpen}
                aria-label="User profile menu"
                title={profile?.fullName || 'Account profile'}
                className="ct-brand-gradient ct-btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white shadow-xs"
              >
                {userInitials || <UserCircle className="h-4 w-4" />}
              </button>
              {profileOpen && (
                <div
                  role="dialog"
                  aria-label="Account menu"
                  className="ct-glass ct-animate-scale-in absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl p-3 shadow-2xl"
                >
                  <div className="border-b border-[var(--ct-border)] pb-2.5">
                    <p className="truncate text-sm font-semibold text-[var(--ct-ink)]">
                      {profile?.fullName ?? 'Signed-in User'}
                    </p>
                    <p className="text-[11px] text-[var(--ct-muted)]">{roleLabel}</p>
                  </div>
                  <div className="mt-2 space-y-1 text-xs">
                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
                    >
                      <UserCircle className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
                      <span>Profile &amp; Settings</span>
                    </Link>
                    <Link
                      to="/my-reports"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
                    >
                      <ClipboardList className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
                      <span>{t.navMyReports}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        handleLogout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t.navSignOut}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            <ThemeQuickPicker compact />
            <div
              role="group"
              aria-label="Workspace language"
              className="hidden h-9 items-center rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] p-0.5 text-xs font-semibold sm:inline-flex"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-lg px-2 py-1 transition-colors ${
                  language === 'en'
                    ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                    : 'text-[var(--ct-muted)]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`rounded-lg px-2 py-1 transition-colors ${
                  language === 'hi'
                    ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                    : 'text-[var(--ct-muted)]'
                }`}
              >
                हिं
              </button>
              <button
                type="button"
                onClick={() => setLanguage('bn')}
                className={`rounded-lg px-2 py-1 transition-colors ${
                  language === 'bn'
                    ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                    : 'text-[var(--ct-muted)]'
                }`}
              >
                বাং
              </button>
            </div>
            {actions && <div className="hidden md:flex md:items-center md:gap-2">{actions}</div>}
          </div>
          </div>
        </header>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ct-border)] bg-[var(--ct-surface)]/80 px-4 py-2.5 sm:px-6 md:hidden print:hidden">
            {actions}
          </div>
        )}

        <main className="ct-animate-fade-in mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 2xl:max-w-7xl">
          {children}
        </main>

        <footer className="border-t border-[var(--ct-border)] px-4 py-4 text-xs text-[var(--ct-muted)] sm:px-6 lg:px-8 print:hidden">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} CivicTrack India · Authenticated Workspace</p>
            <div className="flex items-center gap-4">
              <Link to="/help" className="hover:text-[var(--ct-ink)]">
                Help &amp; Support
              </Link>
              <Link to="/profile" className="hover:text-[var(--ct-ink)]">
                Settings &amp; Privacy
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
