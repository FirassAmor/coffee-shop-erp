import { useTranslation } from 'react-i18next';
import { Clock, CheckCircle, AlertCircle } from 'lucide-react';
import type { OrderStatus } from '@/types';

interface OrderStatusBadgeProps {
  status: OrderStatus;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<OrderStatus, { tKey: string; className: string; icon: typeof Clock }> =
  {
    PENDING: {
      tKey: 'orders.pending',
      className: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      icon: Clock,
    },
    CONFIRMED: {
      tKey: 'orders.confirmed',
      className: 'bg-blue-100 text-blue-800 border-blue-200',
      icon: Clock,
    },
    PREPARING: {
      tKey: 'orders.preparing',
      className: 'bg-purple-100 text-purple-800 border-purple-200',
      icon: Clock,
    },
    READY: {
      tKey: 'orders.ready',
      className: 'bg-green-100 text-green-800 border-green-200',
      icon: CheckCircle,
    },
    SERVED: {
      tKey: 'orders.served',
      className: 'bg-gray-100 text-gray-600 border-gray-200',
      icon: CheckCircle,
    },
    COMPLETED: {
      tKey: 'orders.completed',
      className: 'bg-teal-100 text-teal-700 border-teal-200',
      icon: CheckCircle,
    },
    CANCELLED: {
      tKey: 'orders.cancelled',
      className: 'bg-red-100 text-red-800 border-red-200',
      icon: AlertCircle,
    },
  };

export function OrderStatusBadge({ status, size = 'md' }: OrderStatusBadgeProps) {
  const { t } = useTranslation();
  const config = STATUS_CONFIG[status];

  const StatusIcon = config.icon;

  return (
    <span
      className={`
        inline-flex items-center gap-1 font-medium border rounded-full
        ${size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'}
        ${config.className}
      `}
    >
      <StatusIcon className="h-3 w-3" />
      {t(config.tKey)}
    </span>
  );
}
