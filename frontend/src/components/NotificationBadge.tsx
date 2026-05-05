import { useNotificationStore } from '@/store/notificationStore';
import { Bell } from 'lucide-react';

export function NotificationBadge() {
  const count = useNotificationStore((s) => s.billRequests.length);

  if (count === 0) {
    return null;
  }

  return (
    <div className="relative">
      <Bell className="w-5 h-5 text-gray-600" />
      <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
        {count > 9 ? '9+' : count}
      </span>
    </div>
  );
}
