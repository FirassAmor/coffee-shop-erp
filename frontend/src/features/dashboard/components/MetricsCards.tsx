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
  gradient: string;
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
      gradient: 'from-amber-400 to-orange-500',
      iconColor: 'text-white',
    },
    {
      label: t('dashboard.metrics.totalOrders'),
      value: analytics.totalOrders.toString(),
      subValue: t('dashboard.metrics.completed', { count: analytics.completedOrders }),
      Icon: ShoppingBag,
      gradient: 'from-blue-400 to-indigo-500',
      iconColor: 'text-white',
    },
    {
      label: t('dashboard.metrics.avgOrderValue'),
      value: formatAmount(analytics.averageOrderValue),
      Icon: Receipt,
      gradient: 'from-violet-400 to-purple-600',
      iconColor: 'text-white',
    },
    {
      label: t('dashboard.metrics.tableOccupancy'),
      value: `${analytics.tableOccupancyRate.toFixed(1)}%`,
      subValue: t('dashboard.metrics.sessions', { count: analytics.totalTableSessions }),
      Icon: LayoutGrid,
      gradient: 'from-emerald-400 to-teal-500',
      iconColor: 'text-white',
    },
    {
      label: t('dashboard.metrics.avgSessionTime'),
      value: `${analytics.averageSessionTime} ${t('dashboard.metrics.min')}`,
      subValue: t('dashboard.metrics.tables', { count: analytics.totalTables }),
      Icon: Clock,
      gradient: 'from-orange-400 to-rose-500',
      iconColor: 'text-white',
    },
    {
      label: t('dashboard.metrics.completionRate'),
      value: `${completionRate}%`,
      subValue: t('dashboard.metrics.cancelled', { count: analytics.cancelledOrders }),
      Icon: CheckCircle2,
      gradient: 'from-cyan-400 to-sky-500',
      iconColor: 'text-white',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className="group relative overflow-hidden bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg transition-all duration-300 p-5"
        >
          {/* subtle gradient tint in top-right corner */}
          <div className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br ${metric.gradient} opacity-[0.07] blur-xl transition-all duration-300 group-hover:opacity-[0.14]`} />

          <div className="relative flex items-start justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
              {metric.label}
            </p>
            <div className={`p-2 rounded-xl bg-gradient-to-br ${metric.gradient} shadow-sm`}>
              <metric.Icon className={`w-4 h-4 ${metric.iconColor}`} />
            </div>
          </div>

          <div className="relative flex items-end gap-2">
            <p className="text-3xl font-extrabold text-gray-900 leading-none tracking-tight">
              {metric.value}
            </p>
            {metric.change !== undefined && (
              <span
                className={`mb-0.5 flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  metric.change >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-red-50 text-red-600'
                }`}
              >
                {metric.change >= 0 ? (
                  <TrendingUp className="w-2.5 h-2.5" />
                ) : (
                  <TrendingDown className="w-2.5 h-2.5" />
                )}
                {Math.abs(metric.change).toFixed(1)}%
              </span>
            )}
          </div>

          {metric.subValue && (
            <p className="relative mt-1.5 text-xs text-gray-400">{metric.subValue}</p>
          )}
        </div>
      ))}
    </div>
  );
}
