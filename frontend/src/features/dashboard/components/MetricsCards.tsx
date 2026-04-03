import { useTranslation } from 'react-i18next';
import type { DashboardAnalytics } from '@/services/analyticsService';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingBag,
  Receipt,
  LayoutGrid,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface MetricsCardsProps {
  analytics: DashboardAnalytics;
}

interface MetricConfig {
  label: string;
  value: string;
  subValue?: string;
  change?: number;
  Icon: LucideIcon;
  accentColor: string;
  iconBg: string;
  iconColor: string;
}

function formatAmount(cents: number): string {
  return (cents / 100).toFixed(3) + ' DT';
}

export function MetricsCards({ analytics }: MetricsCardsProps) {
  const { t } = useTranslation();

  const completionRate =
    analytics.totalOrders > 0
      ? ((analytics.completedOrders / analytics.totalOrders) * 100).toFixed(1)
      : '0.0';

  const metrics: MetricConfig[] = [
    {
      label: t('dashboard.metrics.totalRevenue'),
      value: formatAmount(analytics.totalRevenue),
      change: analytics.revenueGrowth,
      Icon: DollarSign,
      accentColor: '#f59e0b',
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-500',
    },
    {
      label: t('dashboard.metrics.totalOrders'),
      value: analytics.totalOrders.toString(),
      subValue: t('dashboard.metrics.completed', { count: analytics.completedOrders }),
      Icon: ShoppingBag,
      accentColor: '#3b82f6',
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-500',
    },
    {
      label: t('dashboard.metrics.avgOrderValue'),
      value: formatAmount(analytics.averageOrderValue),
      Icon: Receipt,
      accentColor: '#8b5cf6',
      iconBg: 'bg-violet-50',
      iconColor: 'text-violet-500',
    },
    {
      label: t('dashboard.metrics.tableOccupancy'),
      value: `${analytics.tableOccupancyRate.toFixed(1)}%`,
      subValue: t('dashboard.metrics.sessions', { count: analytics.totalTableSessions }),
      Icon: LayoutGrid,
      accentColor: '#10b981',
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-500',
    },
    {
      label: t('dashboard.metrics.avgSessionTime'),
      value: `${analytics.averageSessionTime} ${t('dashboard.metrics.min')}`,
      subValue: t('dashboard.metrics.tables', { count: analytics.totalTables }),
      Icon: Clock,
      accentColor: '#f97316',
      iconBg: 'bg-orange-50',
      iconColor: 'text-orange-500',
    },
    {
      label: t('dashboard.metrics.completionRate'),
      value: `${completionRate}%`,
      subValue: t('dashboard.metrics.cancelled', { count: analytics.cancelledOrders }),
      Icon: CheckCircle2,
      accentColor: '#06b6d4',
      iconBg: 'bg-cyan-50',
      iconColor: 'text-cyan-500',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className="bg-white rounded-2xl border border-gray-100 border-t-4 shadow-soft p-5 hover:shadow-md transition-all duration-200"
          style={{ borderTopColor: metric.accentColor }}
        >
          <div className="flex items-start justify-between mb-4">
            <p className="text-sm font-medium text-gray-500 leading-snug">{metric.label}</p>
            <div className={`p-2.5 rounded-xl flex-shrink-0 ${metric.iconBg}`}>
              <metric.Icon className={`w-5 h-5 ${metric.iconColor}`} />
            </div>
          </div>
          <div className="flex items-end gap-2">
            <p className="text-2xl font-bold text-gray-900 leading-none">{metric.value}</p>
            {metric.change !== undefined && (
              <span
                className={`text-xs font-semibold flex items-center gap-0.5 mb-0.5 px-1.5 py-0.5 rounded-full ${
                  metric.change >= 0
                    ? 'bg-green-100 text-green-700'
                    : 'bg-red-100 text-red-600'
                }`}
              >
                {metric.change >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {Math.abs(metric.change).toFixed(1)}%
              </span>
            )}
          </div>
          {metric.subValue && (
            <p className="text-xs text-gray-400 mt-2">{metric.subValue}</p>
          )}
        </div>
      ))}
    </div>
  );
}
