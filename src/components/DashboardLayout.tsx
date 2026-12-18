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
  Shield,
  UserCircle,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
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
  const [unreadCount, setUnreadCount] = useState(0);
  const { firebaseUser, profile, signOutUser } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <Link
          to="/"
          className="flex items-center gap-2.5 px-2 text-lg font-bold tracking-tight text-[#111827]"
        >
          <CivicTrackMark />
          <span className="font-display">
            {t.brandName} <span className="text-sm font-semibold text-[#14532D]">{t.brandCountry}</span>
          </span>
        </Link>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <p className="px-2 text-xs font-medium text-[#64748B]">Workspace</p>
          <nav className="mt-2 space-y-1" aria-label="Workspace navigation">
            {links.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex min-h-[40px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#14532D] text-white'
                      : 'text-[#64748B] hover:bg-slate-100 hover:text-[#111827]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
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

      <div className="border-t border-slate-200 pt-4">
        <div className="px-2">
          <p className="truncate text-sm font-semibold text-[#111827]">
            {profile?.fullName ?? 'Signed-in User'}
          </p>
          <p className="text-xs capitalize text-[#64748B]">{role} account</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#64748B] hover:bg-slate-100 hover:text-[#DC2626]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{t.navSignOut}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E2E8F0] bg-white lg:block print:hidden">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close workspace navigation"
              className="absolute right-3 top-4 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace navigation"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-[#111827] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-[#64748B]">{breadcrumb}</p>
              <h1 className="truncate font-display text-lg font-semibold text-[#111827]">
                {title}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Workspace language"
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-md px-2 py-1 ${
                  language === 'en' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`rounded-md px-2 py-1 ${
                  language === 'hi' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#64748B]'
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
