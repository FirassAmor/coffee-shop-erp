import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Check, CheckCheck, Trash2, X, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { useNotificationStore } from '@/store/notificationStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import type { Notification } from '@/types';

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) {
    return 'just now';
  }
  if (diffMin < 60) {
    return `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return `${diffHr}h ago`;
  }
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function severityColor(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'border-l-red-500';
    case 'warning':
      return 'border-l-amber-500';
    default:
      return 'border-l-blue-500';
  }
}

function typeIcon(type: string): string {
  switch (type) {
    case 'order.new':
      return '🛒';
    case 'order.status':
      return '📋';
    case 'bill.requested':
      return '💳';
    case 'table.cleaning':
      return '🧹';
    case 'stock.low':
      return '⚠️';
    case 'stock.critical':
      return '🚨';
    default:
      return '🔔';
  }
}

function referenceRoute(notification: Notification): string | null {
  if (!notification.referenceType || !notification.referenceId) {
    return null;
  }
  switch (notification.referenceType) {
    case 'order':
      return '/orders';
    case 'table':
      return '/tables';
    case 'ingredient':
      return '/inventory';
    default:
      return null;
  }
}

export function NotificationDropdown() {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();

  const {
    notifications,
    unreadCount,
    loading,
    markRead,
    markAllRead,
    deleteNotification,
    refreshNotifications,
  } = useNotificationStore();

  const currentRestaurant = useRestaurantStore((s) => s.currentRestaurant);

  // Fetch fresh data whenever the panel opens
  useEffect(() => {
    if (open) {
      void refreshNotifications();
    }
  }, [open, refreshNotifications]);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      void markRead(notification.id);
    }
    const route = referenceRoute(notification);
    if (route) {
      navigate(route);
      setOpen(false);
    }
  };

  const handleMarkAllRead = () => {
    if (currentRestaurant?.id) {
      void markAllRead(currentRestaurant.id);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell button */}
      <button
        onClick={() => {
          setOpen(!open);
        }}
        className="relative p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
        aria-label={t('notifications.title')}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-xs font-bold min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-lg border border-gray-200 z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-gray-900">{t('notifications.title')}</h3>
              {unreadCount > 0 && (
                <span className="text-xs bg-red-100 text-red-700 font-semibold px-1.5 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {loading && <RefreshCw className="w-3.5 h-3.5 text-gray-400 animate-spin" />}
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  {t('notifications.markAllRead')}
                </button>
              )}
              <button
                onClick={() => {
                  setOpen(false);
                }}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Notification list */}
          <div className="max-h-[420px] overflow-y-auto">
            {loading && notifications.length === 0 ? (
              /* Loading skeleton */
              <div className="divide-y divide-gray-50">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 px-4 py-3 animate-pulse">
                    <div className="w-7 h-7 rounded-full bg-gray-100 shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 bg-gray-100 rounded w-2/3" />
                      <div className="h-3 bg-gray-100 rounded w-full" />
                      <div className="h-2.5 bg-gray-100 rounded w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                <Bell className="w-8 h-8 text-gray-200 mb-2" />
                <p className="text-sm font-medium text-gray-500">{t('notifications.empty')}</p>
                <p className="text-xs text-gray-400 mt-0.5">{t('notifications.emptySubtitle')}</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={clsx(
                    'flex items-start gap-3 px-4 py-3 border-l-4 border-b border-gray-50 cursor-pointer hover:bg-gray-50 transition-colors',
                    severityColor(notification.severity),
                    !notification.isRead && 'bg-blue-50/40'
                  )}
                  onClick={() => {
                    handleNotificationClick(notification);
                  }}
                >
                  {/* Type icon */}
                  <span className="text-lg mt-0.5 shrink-0 leading-none">
                    {typeIcon(notification.type)}
                  </span>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={clsx(
                          'text-sm leading-snug',
                          !notification.isRead
                            ? 'font-semibold text-gray-900'
                            : 'font-medium text-gray-700'
                        )}
                      >
                        {notification.title}
                      </span>
                      {!notification.isRead && (
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2 leading-relaxed">
                      {notification.message}
                    </p>
                    <span className="text-[11px] text-gray-400 mt-1 block">
                      {formatRelativeTime(notification.createdAt)}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-0.5 shrink-0 mt-0.5">
                    {!notification.isRead && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void markRead(notification.id);
                        }}
                        className="p-1.5 text-gray-300 hover:text-blue-500 rounded transition-colors"
                        title={t('notifications.markRead')}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteNotification(notification.id);
                      }}
                      className="p-1.5 text-gray-300 hover:text-red-500 rounded transition-colors"
                      title={t('common.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
