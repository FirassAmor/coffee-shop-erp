import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, Trash2, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useNotificationStore } from '@/store/notificationStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import type { Notification } from '@/types';

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) {return 'just now';}
  if (diffMin < 60) {return `${diffMin}m ago`;}
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {return `${diffHr}h ago`;}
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
  if (!notification.referenceType || !notification.referenceId) {return null;}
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

  const {
    notifications,
    unreadCount,
    markRead,
    markAllRead,
    deleteNotification,
  } = useNotificationStore();

  const currentRestaurant = useRestaurantStore((s) => s.currentRestaurant);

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
    return () => { document.removeEventListener('mousedown', handleClickOutside); };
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
        onClick={() => { setOpen(!open); }}
        className="relative p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
        aria-label="Notifications"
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
            <h3 className="text-sm font-semibold text-gray-900">Notifications</h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
              <button
                onClick={() => { setOpen(false); }}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Notification list */}
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-gray-500">
                No notifications yet
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={clsx(
                    'flex items-start gap-3 px-4 py-3 border-l-4 border-b border-gray-50 cursor-pointer hover:bg-gray-50 transition-colors',
                    severityColor(notification.severity),
                    !notification.isRead && 'bg-blue-50/30'
                  )}
                  onClick={() => { handleNotificationClick(notification); }}
                >
                  {/* Type icon */}
                  <span className="text-lg mt-0.5 shrink-0">{typeIcon(notification.type)}</span>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={clsx('text-sm', !notification.isRead ? 'font-semibold text-gray-900' : 'font-medium text-gray-700')}>
                        {notification.title}
                      </span>
                      {!notification.isRead && (
                        <span className="w-2 h-2 bg-blue-600 rounded-full shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{notification.message}</p>
                    <span className="text-xs text-gray-400 mt-1 block">{formatRelativeTime(notification.createdAt)}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {!notification.isRead && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void markRead(notification.id);
                        }}
                        className="p-1 text-gray-400 hover:text-blue-600"
                        title="Mark as read"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteNotification(notification.id);
                      }}
                      className="p-1 text-gray-400 hover:text-red-600"
                      title="Delete"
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
