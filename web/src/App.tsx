import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { useAuth } from './auth/authContext';
import { LandingPage } from './pages/landing/LandingPage';
import { LegalPage } from './pages/legal/LegalPage';
import { LoginPage } from './pages/login/LoginPage';
import { ResetPasswordPage } from './pages/login/ResetPasswordPage';

// The editor (and its PDF compiler) loads only after sign-in, keeping the landing page light.
const StudioPage = lazy(() => import('./pages/studio/StudioPage').then((m) => ({ default: m.StudioPage })));

/** The studio is for signed-in users only. */
function RequireAuth({ children }: { children: (user: { id: string; email: string }) => ReactNode }) {
  const { session, isLoading, isRecovering } = useAuth();
  const location = useLocation();
  if (isLoading) return <div className="boot" aria-busy="true" />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // A reset link's session only unlocks the reset page until a new password is saved.
  if (isRecovering) return <Navigate to="/reset-password" replace />;
  return <>{children({ id: session.user.id, email: session.user.email ?? '' })}</>;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/privacy" element={<LegalPage kind="privacy" />} />
      <Route path="/terms" element={<LegalPage kind="terms" />} />
      <Route
        path="/app"
        element={
          <RequireAuth>
            {(user) => (
              <Suspense fallback={<div className="boot" aria-busy="true" />}>
                <StudioPage key={user.id} userId={user.id} email={user.email} />
              </Suspense>
            )}
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
