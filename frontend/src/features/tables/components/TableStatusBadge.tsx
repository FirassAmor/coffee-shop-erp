import { clsx } from 'clsx';
import type { TableStatus } from '@/types';

const statusConfig: Record<TableStatus, { label: string; bg: string; text: string; dot: string }> = {
  available: { label: 'Available', bg: 'bg-green-100', text: 'text-green-800', dot: 'bg-green-500' },
  occupied: { label: 'Occupied', bg: 'bg-red-100', text: 'text-red-800', dot: 'bg-red-500' },
  reserved: { label: 'Reserved', bg: 'bg-yellow-100', text: 'text-yellow-800', dot: 'bg-yellow-500' },
  cleaning: { label: 'Cleaning', bg: 'bg-orange-100', text: 'text-orange-800', dot: 'bg-orange-500' },
  out_of_service: { label: 'Out of Service', bg: 'bg-gray-100', text: 'text-gray-800', dot: 'bg-gray-500' },
};

interface TableStatusBadgeProps {
  status: TableStatus;
  size?: 'sm' | 'md';
}

export function TableStatusBadge({ status, size = 'md' }: TableStatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full font-medium',
        config.bg,
        config.text,
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
      )}
    >
      <span className={clsx('rounded-full', config.dot, size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2')} />
      {config.label}
    </span>
  );
}
