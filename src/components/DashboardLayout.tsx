import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ClipboardList,
  Compass,
  Cpu,
  FilePlus2,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  Sun,
  UserCircle,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import { subscribeUserNotifications } from '../services/civicService';
import { CivicTrackMark } from './Navbar';

interface NavLinkItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  badge?: number;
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
  const { firebaseUser, profile, authorityMember, signOutUser } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { themePreference, resolvedTheme, cycleTheme } = useThemePreferences();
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
      return;
    }
    const unsub = subscribeUserNotifications(firebaseUser.uid, (items) => {
      setUnreadCount(items.filter((i) => !i.isRead).length);
    });
    return () => unsub();
  }, [firebaseUser]);

  const role = profile?.role ?? 'citizen';
  const roleLabel =
    role === 'admin'
      ? 'Platform Administrator'
      : role === 'authority'
      ? authorityMember?.authorityLevel === 'department_head'
        ? 'Department Head'
        : 'Field Officer'
      : 'Citizen Account';

  const links: NavLinkItem[] = [
    { label: t.navDashboard, to: '/dashboard', icon: LayoutDashboard },
    { label: t.navReportIssue, to: '/report', icon: FilePlus2 },
    { label: t.navMyReports, to: '/my-reports', icon: ClipboardList },
    { label: t.navNearbyIssues, to: '/nearby', icon: Compass },
    { label: t.navExploreIssues, to: '/map', icon: MapPin },
    { label: t.navPublicDashboard, to: '/analytics', icon: BarChart3 },
    ...(role === 'authority' || role === 'admin'
      ? [
          { label: t.navAuthorityOps, to: '/authority', icon: Wrench },
          { label: 'Field & Issue Queue', to: '/authority/issues', icon: ClipboardList },
          { label: 'AI Insights & Assistant', to: '/authority/ai-insights', icon: Cpu },
        ]
      : []),
    ...(role === 'admin'
      ? [
          { label: t.navAdminGovernance, to: '/admin', icon: Shield },
          { label: 'Executive Analytics', to: '/admin/analytics', icon: BarChart3 },
        ]
      : []),
    { label: t.navNotifications, to: '/notifications', icon: Bell, badge: unreadCount },
    { label: t.navHelpCenter, to: '/help', icon: HelpCircle },
    { label: t.navProfile, to: '/profile', icon: UserCircle },
  ];

  const handleLogout = async () => {
    await signOutUser();
    navigate('/');
  };

  const themeLabel =
    themePreference === 'system'
      ? `Theme: System (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`
      : themePreference === 'dark'
      ? 'Theme: Dark'
      : 'Theme: Light';

  const renderSidebarContent = (showCloseButton: boolean, isCollapsed = false) => (
    <div
      className={`flex h-full flex-col justify-between bg-white py-5 dark:bg-[#111917] ${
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
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-slate-100"
          >
            <CivicTrackMark />
            {!isCollapsed && (
              <span>
                {t.brandName} {t.brandCountry}
              </span>
            )}
          </Link>
          {showCloseButton ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close workspace navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#16211E]"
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
                className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:inline-flex dark:text-slate-300 dark:hover:bg-[#16211E]"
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#16211E]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mt-5 border-t border-slate-100 pt-4 dark:border-[#1F2E2A]">
          {!isCollapsed && (
            <p className="px-2 text-xs font-semibold text-[#64748B] dark:text-slate-400">
              Workspace
            </p>
          )}
          <nav className="mt-2 space-y-1" aria-label="Workspace navigation">
            {links.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  onClick={() => setSidebarOpen(false)}
                  className={`relative flex min-h-[40px] items-center rounded-lg py-2 text-sm font-medium transition-colors ${
                    isCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3'
                  } ${
                    active
                      ? 'bg-[#14532D] text-white dark:bg-emerald-700'
                      : 'text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-[#16211E] dark:hover:text-white'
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
                        active ? 'bg-white text-[#14532D]' : 'bg-red-600 text-white'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-[#1F2E2A]">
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
          className={`mt-3 flex w-full min-h-[40px] items-center rounded-lg py-2 text-sm font-medium text-[#475569] transition-colors hover:bg-slate-100 hover:text-[#DC2626] dark:text-slate-300 dark:hover:bg-[#16211E] dark:hover:text-red-400 ${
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
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#0B1110]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E2E8F0] bg-white transition-[width] duration-200 lg:block dark:border-[#1F2E2A] dark:bg-[#111917] print:hidden ${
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
          <aside className="relative z-10 w-72 max-w-[85vw] overflow-y-auto border-r border-slate-200 bg-white dark:border-[#1F2E2A] dark:bg-[#111917]">
            {renderSidebarContent(true, false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8 dark:border-[#1F2E2A] dark:bg-[#0B1110]/95 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace navigation"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-[#0F172A] lg:hidden dark:border-[#243631] dark:bg-[#111917] dark:text-slate-200"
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
                className="h-9 w-44 rounded-lg border border-slate-200 bg-[#F8FAFC] pl-8 pr-2.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:w-56 focus:border-[#14532D] focus:outline-none transition-all dark:border-[#243631] dark:bg-[#111917] dark:text-slate-100"
              />
            </form>
            <Link
              to="/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              title="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#243631] dark:bg-[#111917] dark:text-slate-200 dark:hover:bg-[#16211E]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-md bg-red-600 px-1 py-0.2 font-mono text-[9px] font-bold text-white tabular-nums">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
            <Link
              to="/profile"
              aria-label="Account profile"
              title={profile?.fullName || 'Account profile'}
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F172A] transition-colors hover:bg-slate-50 sm:inline-flex dark:border-[#243631] dark:bg-[#111917] dark:text-slate-200 dark:hover:bg-[#16211E]"
            >
              <UserCircle className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`${themeLabel}. Switch color theme`}
              title={themeLabel}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#243631] dark:bg-[#111917] dark:text-slate-200 dark:hover:bg-[#16211E]"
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
              aria-label="Workspace language"
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold dark:border-[#243631] dark:bg-[#111917]"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-md px-2 py-1 transition-colors ${
                  language === 'en'
                    ? 'bg-white text-[#14532D] shadow-xs dark:bg-[#1A2623] dark:text-emerald-400'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`rounded-md px-2 py-1 transition-colors ${
                  language === 'hi'
                    ? 'bg-white text-[#14532D] shadow-xs dark:bg-[#1A2623] dark:text-emerald-400'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                हिं
              </button>
            </div>
            {actions}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
