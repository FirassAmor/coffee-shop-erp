import { useTranslation } from 'react-i18next';
import type { DashboardAnalytics } from '@/services/analyticsService';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface MetricsCardsProps {
  analytics: DashboardAnalytics;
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

  const metrics = [
    {
      label: t('dashboard.metrics.totalRevenue'),
      value: formatAmount(analytics.totalRevenue),
      change: analytics.revenueGrowth,
    },
    {
      label: t('dashboard.metrics.totalOrders'),
      value: analytics.totalOrders.toString(),
      subValue: t('dashboard.metrics.completed', { count: analytics.completedOrders }),
    },
    {
      label: t('dashboard.metrics.avgOrderValue'),
      value: formatAmount(analytics.averageOrderValue),
    },
    {
      label: t('dashboard.metrics.tableOccupancy'),
      value: `${analytics.tableOccupancyRate.toFixed(1)}%`,
      subValue: t('dashboard.metrics.sessions', { count: analytics.totalTableSessions }),
    },
    {
      label: t('dashboard.metrics.avgSessionTime'),
      value: `${analytics.averageSessionTime} ${t('dashboard.metrics.min')}`,
      subValue: t('dashboard.metrics.tables', { count: analytics.totalTables }),
    },
    {
      label: t('dashboard.metrics.completionRate'),
      value: `${completionRate}%`,
      subValue: t('dashboard.metrics.cancelled', { count: analytics.cancelledOrders }),
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5"
        >
          <p className="text-sm text-gray-500 font-medium">{metric.label}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-bold text-gray-900">{metric.value}</p>
            {metric.change !== undefined && (
              <span
                className={`text-sm font-semibold flex items-center gap-1 ${
                  metric.change >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {metric.change >= 0 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                {Math.abs(metric.change).toFixed(1)}%
              </span>
            )}
          </div>
          {metric.subValue && (
            <p className="text-xs text-gray-400 mt-1">{metric.subValue}</p>
          )}
        </div>
      ))}
    </div>
  );
}
