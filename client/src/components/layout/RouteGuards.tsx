import { Navigate, useLocation } from "react-router-dom";
import { type ReactNode } from "react";
import { useAuth } from "../../context/AuthContext";
import { FullSpinner } from "../shared/states";

/** Gates protected routes; redirects unauthenticated users to /login. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <FullSpinner label="Loading your workspace…" />
      </div>
    );
  }

  if (!isAuthenticated) {
    // Preserve intended destination so we can bounce back after login.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}

/** Keeps already-authenticated users out of /login and /register. */
export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <FullSpinner />
      </div>
    );
  }
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
