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
  const [mobileSelectorOpen, setMobileSelectorOpen] = useState(false);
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
    <div className="min-h-screen bg-gray-50/80">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => {
            setSidebarOpen(false);
          }}
        />
      )}

      {/* Mobile sidebar */}
      <div
        className={clsx(
          'fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-white shadow-2xl transform transition-transform duration-300 ease-in-out lg:hidden',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Mobile sidebar logo */}
        <div className="flex items-center justify-between h-16 px-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-sm">
              <Coffee className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="font-bold text-gray-900 tracking-tight">
              {t('layout.appNameShort')}
            </span>
          </div>
          <button
            onClick={() => {
              setSidebarOpen(false);
            }}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {/* Mobile sidebar — restaurant selector */}
        <div className="px-3 pt-3 pb-1 border-b border-gray-100">
          <button
            onClick={() => {
              setMobileSelectorOpen(!mobileSelectorOpen);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 transition-all"
          >
            <div className="h-5 w-5 rounded-md bg-amber-100 flex items-center justify-center flex-shrink-0">
              <Store className="h-3 w-3 text-amber-600" />
            </div>
            <span className="flex-1 truncate text-left">
              {currentRestaurant?.name ?? t('common.selectRestaurant')}
            </span>
            <ChevronDown
              className={clsx(
                'h-3.5 w-3.5 text-gray-400 flex-shrink-0 transition-transform',
                mobileSelectorOpen && 'rotate-180'
              )}
            />
          </button>
          {mobileSelectorOpen && (
            <div className="mt-1 rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden">
              {restaurants.map((restaurant) => (
                <button
                  key={restaurant.id}
                  onClick={() => {
                    handleSelectRestaurant(restaurant);
                    setMobileSelectorOpen(false);
                  }}
                  className={clsx(
                    'w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors',
                    currentRestaurant?.id === restaurant.id
                      ? 'bg-amber-50 text-amber-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-50'
                  )}
                >
                  <div
                    className={clsx(
                      'h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold',
                      currentRestaurant?.id === restaurant.id
                        ? 'bg-amber-200 text-amber-700'
                        : 'bg-gray-100 text-gray-500'
                    )}
                  >
                    {restaurant.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="truncate">{restaurant.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.key}
              to={item.href}
              onClick={() => {
                setSidebarOpen(false);
              }}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group',
                  isActive
                    ? 'bg-amber-50 text-amber-700 font-semibold'
                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={clsx(
                      'flex items-center justify-center w-8 h-8 rounded-lg transition-all',
                      isActive
                        ? 'bg-amber-100 text-amber-600'
                        : 'text-gray-400 group-hover:bg-gray-200 group-hover:text-gray-600'
                    )}
                  >
                    <item.icon className="h-4.5 w-4.5" />
                  </span>
                  {t(item.key)}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Mobile sidebar — user info + logout */}
        <div className="p-3 border-t border-gray-100">
          <div className="flex items-center gap-3 px-2 py-2 mb-1 rounded-xl bg-gray-50">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center flex-shrink-0 shadow-sm">
              <User className="h-4.5 w-4.5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate leading-tight">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-gray-400 capitalize">{user?.role.toLowerCase()}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-gray-500 hover:bg-red-50 hover:text-red-600 transition-all"
          >
            <LogOut className="h-4 w-4" />
            {t('common.logout')}
          </button>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-1 bg-white border-r border-gray-100 shadow-sm">
          {/* Logo */}
          <div className="flex items-center h-16 px-5 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-md">
                <Coffee className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-gray-900 leading-tight text-sm">
                  {t('layout.appName')}
                </p>
                <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider leading-none">
                  ERP
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.key}
                to={item.href}
                className={({ isActive }) =>
                  clsx(
                    'group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all relative',
                    isActive
                      ? 'bg-amber-50 text-amber-700 font-semibold'
                      : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-amber-500" />
                    )}
                    <span
                      className={clsx(
                        'flex items-center justify-center w-8 h-8 rounded-lg transition-all flex-shrink-0',
                        isActive
                          ? 'bg-amber-100 text-amber-600'
                          : 'text-gray-400 group-hover:bg-gray-100 group-hover:text-gray-600'
                      )}
                    >
                      <item.icon className="h-4.5 w-4.5" />
                    </span>
                    {t(item.key)}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* User section */}
          <div className="p-3 border-t border-gray-100">
            <div className="flex items-center gap-3 px-2 py-2 mb-1 rounded-xl bg-gray-50">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                <User className="h-4.5 w-4.5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate leading-tight">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-xs text-gray-400 truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-gray-500 hover:bg-red-50 hover:text-red-600 transition-all"
            >
              <LogOut className="h-4 w-4" />
              {t('common.logout')}
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <div className="sticky top-0 z-20 flex items-center h-16 bg-white/95 backdrop-blur-sm border-b border-gray-100 px-4 lg:px-6 gap-3">
          {/* Mobile menu toggle */}
          <button
            onClick={() => {
              setSidebarOpen(true);
            }}
            className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 transition-colors lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Restaurant Selector — desktop only */}
          <div className="relative hidden lg:block">
            <button
              onClick={() => {
                setRestaurantSelectorOpen(!restaurantSelectorOpen);
              }}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-200 transition-all max-w-[120px] sm:max-w-[180px] lg:max-w-[220px]"
            >
              <div className="h-5 w-5 rounded-md bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Store className="h-3 w-3 text-amber-600" />
              </div>
              <span className="truncate">
                {currentRestaurant?.name ?? t('common.selectRestaurant')}
              </span>
              <ChevronDown
                className={clsx(
                  'h-3.5 w-3.5 text-gray-400 flex-shrink-0 transition-transform',
                  restaurantSelectorOpen && 'rotate-180'
                )}
              />
            </button>

            {restaurantSelectorOpen && (
              <div className="absolute top-full left-0 mt-1.5 w-64 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 z-50">
                <p className="px-3 py-1.5 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                  {t('common.selectRestaurant')}
                </p>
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
                        'w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors',
                        currentRestaurant?.id === restaurant.id
                          ? 'bg-amber-50 text-amber-700 font-semibold'
                          : 'text-gray-700 hover:bg-gray-50'
                      )}
                    >
                      <div
                        className={clsx(
                          'h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold',
                          currentRestaurant?.id === restaurant.id
                            ? 'bg-amber-200 text-amber-700'
                            : 'bg-gray-100 text-gray-500'
                        )}
                      >
                        {restaurant.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="truncate">{restaurant.name}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="flex-1" />

          {/* Right actions */}
          <div className="flex items-center gap-1.5">
            <div className="hidden lg:flex items-center gap-1.5">
              <LanguageSwitcher />
              <div className="h-5 w-px bg-gray-200 mx-1" />
              <ClaimsBadge />
            </div>
            <div className="lg:hidden">
              <LanguageSwitcher iconOnly />
            </div>
            <NotificationDropdown />
            {/* User avatar — always visible */}
            <div className="flex items-center gap-2 pl-2 border-l border-gray-200 ml-1">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-sm">
                <User className="h-4 w-4 text-white" />
              </div>
              <div className="hidden md:block leading-tight">
                <p className="text-xs font-semibold text-gray-800">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-[10px] text-gray-400 capitalize">{user?.role.toLowerCase()}</p>
              </div>
            </div>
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
