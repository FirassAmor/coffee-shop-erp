import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, useHasRole } from '@/store/authStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface RoleBasedRouteProps {
  children: React.ReactNode;
  allowedRoles: string[];
  fallbackPath?: string;
}

/**
 * RoleBasedRoute restricts access based on user roles.
 * Users with SUPER_ADMIN role always have access.
 */
export function RoleBasedRoute({
  children,
  allowedRoles,
  fallbackPath = '/unauthorized',
}: RoleBasedRouteProps) {
  const location = useLocation();
  const { isAuthenticated, isLoading, isInitialized } = useAuthStore();
  const hasRole = useHasRole(allowedRoles);

  // Show loading while checking auth
  if (!isInitialized || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Redirect to fallback if user doesn't have required role
  if (!hasRole) {
    return <Navigate to={fallbackPath} replace />;
  }

  return <>{children}</>;
}

/**
 * AdminRoute restricts access to SUPER_ADMIN users only.
 */
export function AdminRoute({ children }: { children: React.ReactNode }) {
  return (
    <RoleBasedRoute allowedRoles={['SUPER_ADMIN']}>
      {children}
    </RoleBasedRoute>
  );
}

/**
 * OwnerRoute restricts access to OWNER and SUPER_ADMIN users.
 */
export function OwnerRoute({ children }: { children: React.ReactNode }) {
  return (
    <RoleBasedRoute allowedRoles={['SUPER_ADMIN', 'OWNER']}>
      {children}
    </RoleBasedRoute>
  );
}

/**
 * ManagerRoute restricts access to MANAGER, OWNER, and SUPER_ADMIN users.
 */
export function ManagerRoute({ children }: { children: React.ReactNode }) {
  return (
    <RoleBasedRoute allowedRoles={['SUPER_ADMIN', 'OWNER', 'MANAGER']}>
      {children}
    </RoleBasedRoute>
  );
}

/**
 * StaffRoute restricts access to STAFF, MANAGER, OWNER, and SUPER_ADMIN users.
 */
export function StaffRoute({ children }: { children: React.ReactNode }) {
  return (
    <RoleBasedRoute allowedRoles={['SUPER_ADMIN', 'OWNER', 'MANAGER', 'STAFF']}>
      {children}
    </RoleBasedRoute>
  );
}

export default RoleBasedRoute;
