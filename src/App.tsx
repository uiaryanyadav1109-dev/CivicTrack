import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CitizenDashboardPage from './pages/CitizenDashboardPage';
import ReportIssuePage from './pages/ReportIssuePage';
import MyReportsPage from './pages/MyReportsPage';
import IssueDetailsPage from './pages/IssueDetailsPage';
import InteractiveMapPage from './pages/InteractiveMapPage';
import AuthorityDashboardPage from './pages/AuthorityDashboardPage';
import IssueManagementPage from './pages/IssueManagementPage';
import AiInsightsDashboardPage from './pages/AiInsightsDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import PublicAnalyticsPage from './pages/PublicAnalyticsPage';
import UserProfilePage from './pages/UserProfilePage';
import NotificationsPage from './pages/NotificationsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/map" element={<InteractiveMapPage />} />
              <Route path="/analytics" element={<PublicAnalyticsPage />} />
              <Route path="/issues/:id" element={<IssueDetailsPage />} />
              <Route path="/report" element={<ReportIssuePage />} />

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
                path="/my-reports"
                element={
                  <ProtectedRoute>
                    <MyReportsPage />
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

              {/* Admin Governance Route */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']} requireVerified>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
