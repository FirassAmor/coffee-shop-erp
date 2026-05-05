import { useTranslation } from 'react-i18next';
import type { OrderStatus } from '../types';

interface OrderStatusBadgeProps {
  status: OrderStatus;
  size?: 'sm' | 'md';
}

const STATUS_STYLE: Record<OrderStatus, { badge: string; dot: string }> = {
  pending: { badge: 'bg-amber-50   text-amber-700  border border-amber-200', dot: 'bg-amber-400' },
  confirmed: { badge: 'bg-blue-50    text-blue-700   border border-blue-200', dot: 'bg-blue-400' },
  preparing: {
    badge: 'bg-orange-50  text-orange-700 border border-orange-200',
    dot: 'bg-orange-400',
  },
  ready: { badge: 'bg-green-50   text-green-700  border border-green-200', dot: 'bg-green-500' },
  served: { badge: 'bg-teal-50    text-teal-700   border border-teal-200', dot: 'bg-teal-400' },
  completed: { badge: 'bg-gray-100   text-gray-500   border border-gray-200', dot: 'bg-gray-400' },
  cancelled: { badge: 'bg-red-50     text-red-600    border border-red-200', dot: 'bg-red-400' },
};

const PULSING_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready'];

export function OrderStatusBadge({ status, size = 'md' }: OrderStatusBadgeProps) {
  const { t } = useTranslation();
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  const { badge, dot } = STATUS_STYLE[status];
  const isPulsing = PULSING_STATUSES.includes(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${sizeClass} ${badge}`}
    >
      <span className={`relative flex h-1.5 w-1.5 flex-shrink-0`}>
        {isPulsing && (
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${dot}`}
          />
        )}
        <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${dot}`} />
      </span>
      {t(`customerOrder.status.${status}`)}
    </span>
  );
}
