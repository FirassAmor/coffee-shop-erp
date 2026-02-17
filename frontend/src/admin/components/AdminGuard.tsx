import { Navigate, Outlet } from 'react-router-dom';
import { useAdminStore } from '../store/adminStore';

export function AdminGuard() {
  const isAuthenticated = useAdminStore((s) => s.isAuthenticated);
  const token = useAdminStore((s) => s.token);

  if (!isAuthenticated || !token) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
}

export default AdminGuard;
