import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { Spinner } from './components/ui';
import StudentSidebar from './components/layout/StudentSidebar';
import ErrorBoundary from './components/common/ErrorBoundary';
import { purgeLegacyLocalCaches } from './services';

// Public Pages
const LandingPage = React.lazy(() => import('./pages/public/LandingPage'));
const BatchesPage = React.lazy(() => import('./pages/public/BatchesPage'));
const BatchDetailPage = React.lazy(() => import('./pages/public/BatchDetailPage'));
const GalleryPage = React.lazy(() => import('./pages/public/GalleryPage'));
const LoginPage = React.lazy(() => import('./pages/auth/LoginPage'));
const SignupPage = React.lazy(() => import('./pages/auth/SignupPage'));

// Student Portal Pages
const StudentDashboard = React.lazy(() => import('./pages/student/StudentDashboard'));
const MyBatchesPage = React.lazy(() => import('./pages/student/MyBatchesPage'));
const StudentBatchPage = React.lazy(() => import('./pages/student/StudentBatchPage'));
const LiveClassesPage = React.lazy(() => import('./pages/student/LiveClassesPage'));
const StudyMaterialPage = React.lazy(() => import('./pages/student/StudyMaterialPage'));
const TestsPage = React.lazy(() => import('./pages/student/TestsPage'));
const TestTakePage = React.lazy(() => import('./pages/student/TestTakePage'));
const TestResultPage = React.lazy(() => import('./pages/student/TestResultPage'));
const NotificationsPage = React.lazy(() => import('./pages/student/NotificationsPage'));
const DoubtsPage = React.lazy(() => import('./pages/student/DoubtsPage'));
const ProfilePage = React.lazy(() => import('./pages/student/ProfilePage'));
const LecturePlayer = React.lazy(() => import('./pages/student/LecturePlayer'));
const AiStudyPlanPage = React.lazy(() => import('./pages/student/AiStudyPlanPage'));
const AiQuizPage = React.lazy(() => import('./pages/student/AiQuizPage'));
const AiNotesPage = React.lazy(() => import('./pages/student/AiNotesPage'));
const AiVivaPage = React.lazy(() => import('./pages/student/AiVivaPage'));
const AiActivityPage = React.lazy(() => import('./pages/student/AiActivityPage'));

// Admin Portal Pages
const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
const AdminLiveStudioPage = React.lazy(() => import('./pages/admin/AdminLiveStudioPage'));
const AdminUsersPage = React.lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminStudentDetailPage = React.lazy(() => import('./pages/admin/AdminStudentDetailPage'));
const AdminBatchesPage = React.lazy(() => import('./pages/admin/AdminBatchesPage'));
const AdminSubjectsPage = React.lazy(() => import('./pages/admin/AdminSubjectsPage'));
const AdminGalleryPage = React.lazy(() => import('./pages/admin/AdminGalleryPage'));
const AdminContentManagerPage = React.lazy(() => import('./pages/admin/AdminContentManagerPage'));
const AdminDoubtsPage = React.lazy(() => import('./pages/admin/AdminDoubtsPage'));
const AdminAnnouncementsPage = React.lazy(() => import('./pages/admin/AdminAnnouncementsPage'));
const AdminSettingsPage = React.lazy(() => import('./pages/admin/AdminSettingsPage'));

const NotFoundPage = React.lazy(() => import('./pages/error/ErrorPages').then(m => ({ default: m.NotFoundPage })));
const ForbiddenPage = React.lazy(() => import('./pages/error/ErrorPages').then(m => ({ default: m.ForbiddenPage })));

const LoadingScreen: React.FC = () => (
  <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
    <div style={{ textAlign: 'center' }}>
      <Spinner size={40} />
      <p style={{ color: 'var(--text-muted)', marginTop: 16, fontSize: 14 }}>Loading Ambition Academy...</p>
    </div>
  </div>
);

// ──────────────── STRICT ROLE-ISOLATED ROUTE GUARDS ────────────────
// Students CANNOT access /admin/*
const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, loading, isAdmin } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user || !profile) return <Navigate to="/login" replace />;
  if (!isAdmin) return <ForbiddenPage variant="student-to-admin" />;
  return <>{children}</>;
};

// Admins CANNOT access /student/*
const StudentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, loading, isAdmin } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user || !profile) return <Navigate to="/login" replace />;
  if (isAdmin) return <ForbiddenPage variant="admin-to-student" />;
  return <>{children}</>;
};

// Auth pages redirect logged-in users strictly to their own portal
const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, loading, isAdmin } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user && profile) {
    return <Navigate to={isAdmin ? '/admin' : '/student'} replace />;
  }
  return <>{children}</>;
};

const StudentLayout: React.FC<{ children: React.ReactNode; fullscreen?: boolean }> = ({ children, fullscreen }) => {
  if (fullscreen) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)', flexDirection: 'column' }}>
        {children}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
      <StudentSidebar />
      <main style={{ flex: 1, minWidth: 0, overflow: 'auto' }}>
        {children}
      </main>
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const { loading } = useAuth();
  if (loading) return <LoadingScreen />;

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        {/* Public Marketing Pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/batches" element={<BatchesPage />} />
        <Route path="/batches/:slug" element={<BatchDetailPage />} />
        <Route path="/courses" element={<BatchesPage />} />
        <Route path="/gallery" element={<GalleryPage />} />

        {/* Auth (auto-redirects authenticated users to their isolated portal) */}
        <Route path="/login" element={<GuestOnlyRoute><LoginPage /></GuestOnlyRoute>} />
        <Route path="/signup" element={<GuestOnlyRoute><SignupPage /></GuestOnlyRoute>} />

        {/* ──────── STUDENT PORTAL (Admins Strictly Blocked) ──────── */}
        <Route path="/student" element={<StudentRoute><StudentLayout><StudentDashboard /></StudentLayout></StudentRoute>} />
        <Route path="/student/batches" element={<StudentRoute><StudentLayout><MyBatchesPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/batch/:batchId" element={<StudentRoute><StudentLayout><StudentBatchPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/classes" element={<StudentRoute><StudentLayout><LiveClassesPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/lectures" element={<StudentRoute><StudentLayout><LiveClassesPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/tests" element={<StudentRoute><StudentLayout><TestsPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/tests/:testId" element={<StudentRoute><StudentLayout fullscreen><TestTakePage /></StudentLayout></StudentRoute>} />
        <Route path="/student/tests/:testId/result" element={<StudentRoute><StudentLayout><TestResultPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/study-material" element={<StudentRoute><StudentLayout><StudyMaterialPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/dpp" element={<StudentRoute><StudentLayout><TestsPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/gallery" element={<StudentRoute><StudentLayout><GalleryPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/doubts" element={<StudentRoute><StudentLayout><DoubtsPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/notifications" element={<StudentRoute><StudentLayout><NotificationsPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/profile" element={<StudentRoute><StudentLayout><ProfilePage /></StudentLayout></StudentRoute>} />
        <Route path="/student/lecture/:lectureId" element={<StudentRoute><StudentLayout fullscreen><LecturePlayer /></StudentLayout></StudentRoute>} />
        <Route path="/student/ai" element={<StudentRoute><StudentLayout><AiStudyPlanPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/ai/study-plan" element={<StudentRoute><StudentLayout><AiStudyPlanPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/ai/quiz" element={<StudentRoute><StudentLayout><AiQuizPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/ai/notes" element={<StudentRoute><StudentLayout><AiNotesPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/ai/viva" element={<StudentRoute><StudentLayout><AiVivaPage /></StudentLayout></StudentRoute>} />
        <Route path="/student/activity" element={<StudentRoute><StudentLayout><AiActivityPage /></StudentLayout></StudentRoute>} />

        {/* ──────── ADMIN PORTAL (Students Strictly Blocked) ──────── */}
        <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
        <Route path="/admin/live-studio" element={<AdminRoute><AdminLiveStudioPage /></AdminRoute>} />
        <Route path="/admin/users" element={<AdminRoute><AdminUsersPage /></AdminRoute>} />
        <Route path="/admin/students/:studentId" element={<AdminRoute><AdminStudentDetailPage /></AdminRoute>} />
        <Route path="/admin/batches" element={<AdminRoute><AdminBatchesPage /></AdminRoute>} />
        <Route path="/admin/subjects" element={<AdminRoute><AdminSubjectsPage /></AdminRoute>} />
        <Route path="/admin/classes" element={<AdminRoute><AdminContentManagerPage defaultTab="classes" /></AdminRoute>} />
        <Route path="/admin/lectures" element={<AdminRoute><AdminContentManagerPage defaultTab="lectures" /></AdminRoute>} />
        <Route path="/admin/study-material" element={<AdminRoute><AdminContentManagerPage defaultTab="notes" /></AdminRoute>} />
        <Route path="/admin/dpp" element={<AdminRoute><AdminContentManagerPage defaultTab="dpp" /></AdminRoute>} />
        <Route path="/admin/tests" element={<AdminRoute><AdminContentManagerPage defaultTab="dpp" /></AdminRoute>} />
        <Route path="/admin/gallery" element={<AdminRoute><AdminGalleryPage /></AdminRoute>} />
        <Route path="/admin/doubts" element={<AdminRoute><AdminDoubtsPage /></AdminRoute>} />
        <Route path="/admin/announcements" element={<AdminRoute><AdminAnnouncementsPage /></AdminRoute>} />
        <Route path="/admin/settings" element={<AdminRoute><AdminSettingsPage /></AdminRoute>} />

        {/* Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};

const App: React.FC = () => {
  useEffect(() => {
    purgeLegacyLocalCaches();
  }, []);

  return (
  <ErrorBoundary>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: 'var(--card)',
                color: 'var(--text)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
                fontSize: '13px',
                fontWeight: 600,
              },
              success: { iconTheme: { primary: '#10B981', secondary: 'white' } },
              error: { iconTheme: { primary: '#EF4444', secondary: 'white' } },
            }}
          />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </ErrorBoundary>
  );
};

export default App;
