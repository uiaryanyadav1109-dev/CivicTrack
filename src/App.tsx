import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { OnboardingProvider } from './context/OnboardingContext';
import { ThemePreferencesProvider } from './context/ThemePreferencesContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandLogo } from './components/BrandLogo';
import { ProtectedRoute } from './components/ProtectedRoute';
import { CustomCursor } from './components/CustomCursor';
import { RouteTransitionShell } from './components/MotionPrimitives';
import { WalkthroughOverlay } from './components/onboarding/WalkthroughOverlay';

import LandingPage from './pages/LandingPage';

// Lazy-loaded route chunks reduce initial bundle download and isolate heavy map/admin modules
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const AccountStatusPage = lazy(() => import('./pages/AccountStatusPage'));
const DeleteAccountPage = lazy(() => import('./pages/DeleteAccountPage'));
const CitizenDashboardPage = lazy(() => import('./pages/CitizenDashboardPage'));
const ReportIssuePage = lazy(() => import('./pages/ReportIssuePage'));
const MyReportsPage = lazy(() => import('./pages/MyReportsPage'));
const IssueDetailsPage = lazy(() => import('./pages/IssueDetailsPage'));
const InteractiveMapPage = lazy(() => import('./pages/InteractiveMapPage'));
const NearbyIssuesPage = lazy(() => import('./pages/NearbyIssuesPage'));
const CivicHelpPage = lazy(() => import('./pages/CivicHelpPage'));
const AuthorityDashboardPage = lazy(() => import('./pages/AuthorityDashboardPage'));
const IssueManagementPage = lazy(() => import('./pages/IssueManagementPage'));
const AiInsightsDashboardPage = lazy(() => import('./pages/AiInsightsDashboardPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const SlaDashboardPage = lazy(() => import('./pages/SlaDashboardPage'));
const ReportsCentrePage = lazy(() => import('./pages/ReportsCentrePage'));
const PublicAnalyticsPage = lazy(() => import('./pages/PublicAnalyticsPage'));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));

function RouteLoadingFallback() {
  return (
    <div className="ct-aurora-bg flex min-h-screen items-center justify-center px-4">
      <div className="ct-glass flex flex-col items-center gap-3 rounded-2xl px-6 py-5 text-sm font-medium text-[var(--ct-ink)]">
        <BrandLogo variant="tagline" size="md" animated />
        <div className="flex items-center gap-2 text-xs text-[var(--ct-muted)]">
          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--ct-accent)] border-t-transparent" />
          <span>Loading workspace...</span>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemePreferencesProvider>
        <CustomCursor />
        <ToastProvider>
          <AuthProvider>
            <LanguageProvider>
              <OnboardingProvider>
                <BrowserRouter>
                  <WalkthroughOverlay />
                  <Suspense fallback={<RouteLoadingFallback />}>
                    <RouteTransitionShell>
                      <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/account/status" element={<AccountStatusPage />} />
                  <Route
                    path="/account/delete"
                    element={
                      <ProtectedRoute>
                        <DeleteAccountPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/map" element={<InteractiveMapPage />} />
                  <Route path="/nearby" element={<NearbyIssuesPage />} />
                  <Route path="/help" element={<CivicHelpPage />} />
                  <Route path="/analytics" element={<PublicAnalyticsPage />} />
                  <Route path="/transparency" element={<PublicAnalyticsPage />} />
                  <Route path="/issues/:id" element={<IssueDetailsPage />} />
                  <Route
                    path="/report"
                    element={
                      <ProtectedRoute requireVerified>
                        <ReportIssuePage />
                      </ProtectedRoute>
                    }
                  />

                {/* Authenticated Citizen & Shared Account Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <CitizenDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/citizen/dashboard"
                  element={
                    <ProtectedRoute>
                      <CitizenDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-reports"
                  element={
                    <ProtectedRoute>
                      <MyReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-complaints"
                  element={
                    <ProtectedRoute>
                      <MyReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <ProtectedRoute>
                      <ReportsCentrePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <UserProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <UserProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings/:section"
                  element={
                    <ProtectedRoute>
                      <UserProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Authority & Admin Routes */}
                <Route
                  path="/authority"
                  element={
                    <ProtectedRoute allowedRoles={['authority', 'admin']} requireVerified>
                      <AuthorityDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/authority/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['authority', 'admin']} requireVerified>
                      <AuthorityDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/field-officer/dashboard"
                  element={
                    <ProtectedRoute
                      allowedRoles={['authority', 'admin']}
                      allowedAuthorityLevels={['field_officer', 'officer', 'authority_officer', 'department_head']}
                      requireVerified
                    >
                      <AuthorityDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/department/dashboard"
                  element={
                    <ProtectedRoute
                      allowedRoles={['authority', 'admin']}
                      allowedAuthorityLevels={['department_head', 'authority_officer']}
                      requireVerified
                    >
                      <AuthorityDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/authority/issues"
                  element={
                    <ProtectedRoute allowedRoles={['authority', 'admin']} requireVerified>
                      <IssueManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/authority/ai-insights"
                  element={
                    <ProtectedRoute allowedRoles={['authority', 'admin']} requireVerified>
                      <AiInsightsDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/sla"
                  element={
                    <ProtectedRoute allowedRoles={['authority', 'admin']} requireVerified>
                      <SlaDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/authority/sla"
                  element={
                    <ProtectedRoute allowedRoles={['authority', 'admin']} requireVerified>
                      <SlaDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/sla"
                  element={
                    <ProtectedRoute allowedRoles={['admin']} requireVerified>
                      <SlaDashboardPage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Governance & Executive Analytics Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']} requireVerified>
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['admin']} requireVerified>
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/analytics"
                  element={
                    <ProtectedRoute allowedRoles={['admin']} requireVerified>
                      <AdminDashboardPage initialTab="analytics" />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    </RouteTransitionShell>
                  </Suspense>
            </BrowserRouter>
            </OnboardingProvider>
          </LanguageProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemePreferencesProvider>
    </ErrorBoundary>
  );
}
