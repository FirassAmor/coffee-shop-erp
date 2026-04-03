import { useState, useEffect, Suspense } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  Coffee,
  LayoutDashboard,
  UtensilsCrossed,
  ClipboardList,
  Grid3X3,
  ChefHat,
  Package,
  MessageSquareWarning,
  LogOut,
  Menu,
  X,
  User,
  Store,
  ChevronDown,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';

import toast from 'react-hot-toast';

import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useAuthStore } from '@/store/authStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useNotificationStore } from '@/store/notificationStore';
import { Button } from '@/components/ui/Button';
import { BillRequestAlert } from '@/components/BillRequestAlert';
import { CleaningRequestAlert } from '@/components/CleaningRequestAlert';
import { WaiterRequestAlert } from '@/components/WaiterRequestAlert';
import { NotificationDropdown } from '@/components/NotificationDropdown';
import { ClaimsBadge } from '@/components/ClaimsBadge';
import { useWebSocket } from '@/hooks/useWebSocket';
import { websocketService } from '@/services/websocketService';
import type { Notification } from '@/types';

const NAV_ITEMS = [
  { key: 'nav.dashboard', href: '/dashboard', icon: LayoutDashboard },
  { key: 'nav.menu', href: '/menu', icon: UtensilsCrossed },
  { key: 'nav.orders', href: '/orders', icon: ClipboardList },
  { key: 'nav.tables', href: '/tables', icon: Grid3X3 },
  { key: 'nav.kitchen', href: '/kitchen', icon: ChefHat },
  { key: 'nav.inventory', href: '/inventory', icon: Package },
  { key: 'nav.claims', href: '/claims', icon: MessageSquareWarning },
];

export function DashboardLayout() {
  const { t } = useTranslation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [restaurantSelectorOpen, setRestaurantSelectorOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const { currentRestaurant, restaurants, setCurrentRestaurant } = useRestaurantStore();
  const {
    startPolling,
    stopPolling,
    addNotification,
    fetchUnreadCount,
    refreshBillRequests,
    refreshWaiterRequests,
    refreshCleaningRequests,
  } = useNotificationStore();
  const navigate = useNavigate();

  // Connect WebSocket
  useWebSocket();

  // Listen for real-time notifications via WebSocket
  useEffect(() => {
    const unsubNotification = websocketService.onMessage('notification.created', (payload) => {
      const notification = payload as Notification;
      addNotification(notification);

      // Immediately refresh the relevant alert panel so it doesn't wait for the 30s poll
      if (notification.type === 'bill.requested' || notification.type === 'bill.acknowledged') {
        refreshBillRequests();
      } else if (notification.type === 'waiter.requested') {
        refreshWaiterRequests();
      } else if (notification.type === 'table.cleaning') {
        refreshCleaningRequests();
      }

      // Don't toast for types that already have dedicated floating alert panels —
      // those panels are the visual feedback. Toast only for stock alerts and other types.
      const handledByPanel =
        notification.type === 'bill.requested' ||
        notification.type === 'waiter.requested' ||
        notification.type === 'table.cleaning';

      if (
        !handledByPanel &&
        (notification.severity === 'critical' || notification.severity === 'warning')
      ) {
        toast(notification.title + ': ' + notification.message, {
          icon: notification.severity === 'critical' ? '🚨' : '⚠️',
          duration: 6000,
        });
      }
    });

    // Refresh bill requests when bill WebSocket events arrive
    const unsubBillReq = websocketService.onMessage('bill_requested', () => {
      refreshBillRequests();
    });

    const unsubBillAck = websocketService.onMessage('bill_acknowledged', () => {
      refreshBillRequests();
    });

    const unsubWaiterReq = websocketService.onMessage('waiter.requested', () => {
      refreshWaiterRequests();
    });

    const unsubWaiterAck = websocketService.onMessage('waiter.acknowledged', () => {
      refreshWaiterRequests();
    });

    // On reconnect, refetch unread count from API
    const unsubConnection = websocketService.onConnectionChange((connected) => {
      if (connected && currentRestaurant?.id) {
        void fetchUnreadCount(currentRestaurant.id);
      }
    });

    return () => {
      unsubNotification();
      unsubBillReq();
      unsubBillAck();
      unsubWaiterReq();
      unsubWaiterAck();
      unsubConnection();
    };
  }, [
    addNotification,
    fetchUnreadCount,
    refreshBillRequests,
    refreshWaiterRequests,
    refreshCleaningRequests,
    currentRestaurant?.id,
  ]);

  // Fallback polling (longer interval since WebSocket handles real-time)
  useEffect(() => {
    if (currentRestaurant?.id) {
      startPolling(currentRestaurant.id, 30000);
    }
    return () => {
      stopPolling();
    };
  }, [currentRestaurant?.id, startPolling, stopPolling]);

  const handleLogout = () => {
    void logout();
    navigate('/login');
  };

  const handleSelectRestaurant = (restaurant: typeof currentRestaurant) => {
    if (restaurant) {
      setCurrentRestaurant(restaurant);
    }
    setRestaurantSelectorOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-600 bg-opacity-75 lg:hidden"
          onClick={() => {
            setSidebarOpen(false);
          }}
        />
      )}

      {/* Mobile sidebar */}
      <div
        className={clsx(
          'fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out lg:hidden',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between h-16 px-4 border-b">
          <div className="flex items-center gap-2">
            <Coffee className="h-8 w-8 text-primary-600" />
            <span className="font-bold text-gray-900">{t('layout.appNameShort')}</span>
          </div>
          <button
            onClick={() => {
              setSidebarOpen(false);
            }}
            className="p-2 text-gray-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <nav className="px-2 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.key}
              to={item.href}
              onClick={() => {
                setSidebarOpen(false);
              }}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                )
              }
            >
              <item.icon className="h-5 w-5" />
              {t(item.key)}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-1 bg-white border-r border-gray-200">
          <div className="flex items-center h-16 px-4 border-b">
            <div className="flex items-center gap-2">
              <Coffee className="h-8 w-8 text-primary-600" />
              <span className="font-bold text-gray-900">{t('layout.appName')}</span>
            </div>
          </div>
          <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.key}
                to={item.href}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  )
                }
              >
                <item.icon className="h-5 w-5" />
                {t(item.key)}
              </NavLink>
            ))}
          </nav>
          <div className="p-4 border-t">
            <div className="flex items-center gap-3 mb-3">
              <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                <User className="h-5 w-5 text-primary-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="w-full" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              {t('common.logout')}
            </Button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <div className="sticky top-0 z-30 flex items-center h-16 bg-white border-b border-gray-200 px-4 lg:px-8">
          <button
            onClick={() => {
              setSidebarOpen(true);
            }}
            className="p-2 text-gray-500 lg:hidden"
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* Restaurant Selector */}
          <div className="relative ml-4">
            <button
              onClick={() => {
                setRestaurantSelectorOpen(!restaurantSelectorOpen);
              }}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Store className="h-4 w-4" />
              <span className="max-w-[200px] truncate">
                {currentRestaurant?.name ?? t('common.selectRestaurant')}
              </span>
              <ChevronDown
                className={clsx(
                  'h-4 w-4 transition-transform',
                  restaurantSelectorOpen && 'rotate-180'
                )}
              />
            </button>

            {restaurantSelectorOpen && (
              <div className="absolute top-full left-0 mt-1 w-64 max-w-[calc(100vw-2rem)] bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                {restaurants.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-500">
                    {t('common.noRestaurantsFound')}
                  </div>
                ) : (
                  restaurants.map((restaurant) => (
                    <button
                      key={restaurant.id}
                      onClick={() => {
                        handleSelectRestaurant(restaurant);
                      }}
                      className={clsx(
                        'w-full px-4 py-2 text-left text-sm hover:bg-gray-100 transition-colors',
                        currentRestaurant?.id === restaurant.id && 'bg-primary-50 text-primary-700'
                      )}
                    >
                      {restaurant.name}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="flex-1" />
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <ClaimsBadge />
            <NotificationDropdown />
            <span className="text-sm text-gray-500">
              {user?.firstName} {user?.lastName}
            </span>
          </div>
        </div>

        {/* Page content */}
        <main className="p-4 lg:p-8">
          <Suspense
            fallback={
              <div className="flex items-center justify-center min-h-[60vh]">
                <LoadingSpinner size="lg" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Floating alerts */}
      <div className="fixed top-20 right-4 z-50 w-96 max-w-[calc(100vw-2rem)] space-y-3">
        <WaiterRequestAlert />
        <BillRequestAlert />
        <CleaningRequestAlert />
      </div>
    </div>
  );
}
