import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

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
  const { firebaseUser, profile } = useAuth();
  const location = useLocation();

  const dashboardHref =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'authority'
      ? '/authority'
      : '/dashboard';

  const navItems = [
    { label: 'Explore Map', to: '/map' },
    { label: 'Transparency', to: '/analytics' },
    { label: 'Report Issue', to: '/report' },
    ...(firebaseUser
      ? [{ label: 'Dashboard', to: dashboardHref }]
      : [{ label: 'Sign In', to: '/login' }]),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
        >
          <CivicTrackMark />
          <span className="font-display">CivicTrack</span>
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#14532D] ${
                  active
                    ? 'text-[#14532D] underline decoration-[#10B981] decoration-2 underline-offset-8'
                    : 'text-[#64748B]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/report"
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#166534]"
          >
            Report an Issue
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-[#111827] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#111827] hover:bg-slate-50"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/report"
              onClick={() => setMobileOpen(false)}
              className="mt-2 flex min-h-[44px] items-center justify-center rounded-lg bg-[#14532D] px-4 text-sm font-medium text-white"
            >
              Report an Issue
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
