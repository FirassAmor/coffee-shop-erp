import { Navigate, Outlet } from 'react-router-dom';
import { useAdminStore } from '../store/adminStore';

export function AdminGuard() {
  const isAuthenticated = useAdminStore((s) => s.isAuthenticated);
  const token = useAdminStore((s) => s.token);
  const tokenExpiresAt = useAdminStore((s) => s.tokenExpiresAt);

  const isExpired = tokenExpiresAt ? new Date(tokenExpiresAt) <= new Date() : true;

  if (!isAuthenticated || !token || isExpired) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
}

export default AdminGuard;
