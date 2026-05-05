import { Suspense, lazy, useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import { useAuthStore } from '@/store/authStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ErrorBoundary } from '@/components/ErrorBoundary';

// Lazy load pages for code splitting
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/features/auth/pages/RegisterPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const MenuPage = lazy(() => import('@/features/menu/pages/MenuPage'));
const OrdersPage = lazy(() => import('@/features/orders/pages/OrdersPage'));
const TablesPage = lazy(() => import('@/features/tables/pages/TablesPage'));
const KitchenPage = lazy(() => import('@/features/kitchen/pages/KitchenPage'));
const NotFoundPage = lazy(() => import('@/components/pages/NotFoundPage'));
const ServerErrorPage = lazy(() => import('@/components/pages/ServerErrorPage'));

// Inventory pages
const InventoryDashboardPage = lazy(
  () => import('@/features/inventory/pages/InventoryDashboardPage')
);
const IngredientListPage = lazy(() => import('@/features/inventory/pages/IngredientListPage'));
const IngredientCreatePage = lazy(() => import('@/features/inventory/pages/IngredientCreatePage'));
const IngredientEditPage = lazy(() => import('@/features/inventory/pages/IngredientEditPage'));
const IngredientDetailPage = lazy(() => import('@/features/inventory/pages/IngredientDetailPage'));
const SupplyListPage = lazy(() => import('@/features/inventory/pages/SupplyListPage'));
const SupplyCreatePage = lazy(() => import('@/features/inventory/pages/SupplyCreatePage'));
const SupplyEditPage = lazy(() => import('@/features/inventory/pages/SupplyEditPage'));
const SupplyDetailPage = lazy(() => import('@/features/inventory/pages/SupplyDetailPage'));
const MovementHistoryPage = lazy(() => import('@/features/inventory/pages/MovementHistoryPage'));

// Claims page
const ClaimsPage = lazy(() => import('@/features/claims/pages/ClaimsPage'));

// Public pages (for customers scanning QR)
const PublicMenuPage = lazy(() => import('@/features/menu/pages/PublicMenuPage'));
const CheckoutPage = lazy(() => import('@/features/menu/pages/CheckoutPage'));
const CustomerOrderPage = lazy(() => import('@/features/order/pages/CustomerOrderPage'));
const OrderSuccessPage = lazy(() => import('@/features/order/pages/OrderSuccessPage'));
const QRCodePage = lazy(() => import('@/features/tables/pages/QRCodePage'));
const QRCodePrintPage = lazy(() => import('@/features/tables/pages/QRCodePrintPage'));

// Admin pages (super admin portal)
const AdminLoginPage = lazy(() => import('@/admin/pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('@/admin/pages/AdminDashboardPage'));
const RestaurantListPage = lazy(() => import('@/admin/pages/RestaurantListPage'));
const RestaurantDetailPage = lazy(() => import('@/admin/pages/RestaurantDetailPage'));
const AuditLogPage = lazy(() => import('@/admin/pages/AuditLogPage'));
const UserListPage = lazy(() => import('@/admin/pages/UserListPage'));
const UserDetailPage = lazy(() => import('@/admin/pages/UserDetailPage'));
const AdminGuard = lazy(() => import('@/admin/components/AdminGuard'));
const AdminLayout = lazy(() => import('@/admin/components/AdminLayout'));

function SuspenseFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  );
}

function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const initialize = useAuthStore((state) => state.initialize);
  const fetchMyRestaurants = useRestaurantStore((state) => state.fetchMyRestaurants);

  // Initialize auth state on app startup
  useEffect(() => {
    const initApp = async () => {
      try {
        await initialize();
      } catch (error) {
        console.error('Failed to initialize auth:', error);
      } finally {
        setIsInitialized(true);
      }
    };
    void initApp();
  }, [initialize]);

  // Fetch restaurants when authenticated (skip on admin pages)
  useEffect(() => {
    if (isAuthenticated && isInitialized && !window.location.pathname.startsWith('/admin')) {
      void fetchMyRestaurants();
    }
  }, [isAuthenticated, isInitialized, fetchMyRestaurants]);

  // Show loading while initializing
  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {/* Skip navigation link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-primary-700 focus:rounded-lg focus:shadow-lg focus:font-medium focus:text-sm"
      >
        Skip to main content
      </a>

      <Suspense fallback={<SuspenseFallback />}>
        <main id="main-content">
          <Routes>
            {/* Public routes (customer QR scanning) */}
            <Route path="/menu/:slug" element={<PublicMenuPage />} />
            <Route path="/menu/:slug/:qrCode" element={<PublicMenuPage />} />
            <Route path="/checkout/:slug/:qrCode" element={<CheckoutPage />} />
            <Route path="/table/:qrCode" element={<PublicMenuPage />} />
            <Route path="/order/:slug/:tableId" element={<CustomerOrderPage />} />
            <Route path="/order/:slug/:tableId/success" element={<OrderSuccessPage />} />

            {/* Auth routes */}
            <Route element={<AuthLayout />}>
              <Route
                path="/login"
                element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />}
              />
              <Route
                path="/register"
                element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <RegisterPage />}
              />
            </Route>

            {/* Protected routes */}
            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/menu" element={<MenuPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/tables" element={<TablesPage />} />
              <Route path="/tables/:id/qr-code" element={<QRCodePage />} />
              <Route path="/tables/qr-print" element={<QRCodePrintPage />} />
              <Route path="/kitchen" element={<KitchenPage />} />
              <Route path="/claims" element={<ClaimsPage />} />

              {/* Inventory routes */}
              <Route path="/inventory" element={<InventoryDashboardPage />} />
              <Route path="/inventory/ingredients" element={<IngredientListPage />} />
              <Route path="/inventory/ingredients/new" element={<IngredientCreatePage />} />
              <Route path="/inventory/ingredients/:id" element={<IngredientDetailPage />} />
              <Route path="/inventory/ingredients/:id/edit" element={<IngredientEditPage />} />
              <Route path="/inventory/supplies" element={<SupplyListPage />} />
              <Route path="/inventory/supplies/new" element={<SupplyCreatePage />} />
              <Route path="/inventory/supplies/:id" element={<SupplyDetailPage />} />
              <Route path="/inventory/supplies/:id/edit" element={<SupplyEditPage />} />
              <Route path="/inventory/movements" element={<MovementHistoryPage />} />
            </Route>

            {/* Admin routes — completely separate auth from ERP */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route element={<AdminGuard />}>
              <Route element={<AdminLayout />}>
                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                <Route path="/admin/restaurants" element={<RestaurantListPage />} />
                <Route path="/admin/restaurants/:id" element={<RestaurantDetailPage />} />
                <Route path="/admin/users" element={<UserListPage />} />
                <Route path="/admin/users/:id" element={<UserDetailPage />} />
                <Route path="/admin/audit-logs" element={<AuditLogPage />} />
              </Route>
            </Route>
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

            {/* Redirects */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* Error pages */}
            <Route path="/error" element={<ServerErrorPage />} />

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </Suspense>
    </ErrorBoundary>
  );
}

export default App;
