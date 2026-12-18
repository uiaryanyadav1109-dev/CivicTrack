import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ClipboardList,
  Cpu,
  FilePlus2,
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
import { CivicTrackMark } from './Navbar';

interface NavLinkItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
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
  const { profile, signOutUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const role = profile?.role ?? 'citizen';

  const links: NavLinkItem[] = [
    { label: 'Citizen Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Report an Issue', to: '/report', icon: FilePlus2 },
    { label: 'My Reports', to: '/my-reports', icon: ClipboardList },
    { label: 'Interactive Map', to: '/map', icon: MapPin },
    { label: 'Public Analytics', to: '/analytics', icon: BarChart3 },
    ...(role === 'authority' || role === 'admin'
      ? [
          { label: 'Authority Console', to: '/authority', icon: Wrench },
          { label: 'Issue Management', to: '/authority/issues', icon: ClipboardList },
          { label: 'AI Insights & Assistant', to: '/authority/ai-insights', icon: Cpu },
        ]
      : []),
    ...(role === 'admin'
      ? [
          { label: 'Admin Governance', to: '/admin', icon: Shield },
          { label: 'Executive Analytics', to: '/admin/analytics', icon: BarChart3 },
        ]
      : []),
    { label: 'Notifications', to: '/notifications', icon: Bell },
    { label: 'Profile Settings', to: '/profile', icon: UserCircle },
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
          <span className="font-display">CivicTrack</span>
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
                  className={`flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#14532D] text-white'
                      : 'text-[#64748B] hover:bg-slate-100 hover:text-[#111827]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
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
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E2E8F0] bg-white lg:block">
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
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8">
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
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
