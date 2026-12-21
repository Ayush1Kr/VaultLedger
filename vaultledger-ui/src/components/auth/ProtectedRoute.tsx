import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Loader2, Shield } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[]; // e.g., ['SuperAdmin', 'Admin']
  requireStaff?: boolean; // true = staff only, false = customer only, undefined = any authenticated
}

export function ProtectedRoute({
  children,
  allowedRoles = [],
  requireStaff,
}: ProtectedRouteProps) {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-primary-600 animate-spin" />
          <p className="text-gray-600">Verifying authentication...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check if staff access required
  if (requireStaff === true && user?.type !== 'Staff') {
    return <Navigate to="/dashboard" replace />;
  }

  // Check if customer access required
  if (requireStaff === false && user?.type !== 'Customer') {
    return <Navigate to="/staff/dashboard" replace />;
  }

  // Check allowed roles
  if (allowedRoles.length > 0 && user?.type === 'Staff' && user.role) {
    if (!allowedRoles.includes(user.role)) {
      return <Navigate to="/staff/dashboard" replace />;
    }
  }

  return <>{children}</>;
}

export function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-primary-600 animate-spin" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}