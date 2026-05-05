import { AlertCircle, AlertTriangle, CheckCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { StockStatus } from '@/types/inventory';

interface StockStatusBadgeProps {
  readonly status: StockStatus;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly showIcon?: boolean;
}

const statusConfig: Record<
  StockStatus,
  {
    bg: string;
    text: string;
    border: string;
    tKey: string;
    Icon: typeof CheckCircle;
  }
> = {
  IN_STOCK: {
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
    tKey: 'inventory.statusInStock',
    Icon: CheckCircle,
  },
  LOW_STOCK: {
    bg: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-200',
    tKey: 'inventory.statusLowStock',
    Icon: AlertTriangle,
  },
  OUT_OF_STOCK: {
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
    tKey: 'inventory.statusOutOfStock',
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

export function StockStatusBadge({ status, size = 'md', showIcon = true }: StockStatusBadgeProps) {
  const { t } = useTranslation();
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
      {t(config.tKey)}
    </span>
  );
}

export default StockStatusBadge;
