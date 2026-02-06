import { AlertCircle, AlertTriangle, CheckCircle } from 'lucide-react';
import type { StockStatus } from '@/types/inventory';

interface StockStatusBadgeProps {
  readonly status: StockStatus;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly showIcon?: boolean;
}

const statusConfig: Record<StockStatus, {
  bg: string;
  text: string;
  border: string;
  label: string;
  Icon: typeof CheckCircle;
}> = {
  IN_STOCK: {
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
    label: 'In Stock',
    Icon: CheckCircle,
  },
  LOW_STOCK: {
    bg: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-200',
    label: 'Low Stock',
    Icon: AlertTriangle,
  },
  OUT_OF_STOCK: {
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
    label: 'Out of Stock',
    Icon: AlertCircle,
  },
};

const sizeConfig = {
  sm: {
    badge: 'px-2 py-0.5 text-xs',
    icon: 'h-3 w-3',
  },
  md: {
    badge: 'px-2.5 py-1 text-xs',
    icon: 'h-3.5 w-3.5',
  },
  lg: {
    badge: 'px-3 py-1.5 text-sm',
    icon: 'h-4 w-4',
  },
};

export function StockStatusBadge({ 
  status, 
  size = 'md', 
  showIcon = true 
}: StockStatusBadgeProps) {
  const config = statusConfig[status];
  const sizeStyles = sizeConfig[size];
  const { Icon } = config;

  return (
    <span
      className={`
        inline-flex items-center gap-1 rounded-full border font-medium
        ${config.bg} ${config.text} ${config.border} ${sizeStyles.badge}
      `}
    >
      {showIcon && <Icon className={sizeStyles.icon} />}
      {config.label}
    </span>
  );
}

export default StockStatusBadge;
