import { useTranslation } from 'react-i18next';
import type { RevenueByDay } from '@/services/analyticsService';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { format, parseISO } from 'date-fns';

interface RevenueChartProps {
  data: RevenueByDay[];
}

export function RevenueChart({ data }: RevenueChartProps) {
  const { t } = useTranslation();
  const revenueLabel = t('dashboard.charts.revenue');
  const ordersLabel = t('dashboard.charts.orders');

  const chartData = data.map((d) => ({
    date: format(parseISO(d.date), 'MMM dd'),
    revenue: d.revenue / 100,
    orders: d.orders,
  }));

  if (chartData.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          {t('dashboard.charts.revenueTrend')}
        </h3>
        <div className="h-[300px] flex items-center justify-center text-gray-400">
          {t('dashboard.charts.noRevenueData')}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-base font-bold text-gray-900">
            {t('dashboard.charts.revenueTrend')}
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {t('dashboard.charts.revenueSubtitle', 'Revenue & orders over time')}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-400">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-1.5 rounded-full bg-amber-400" />
            {revenueLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-1.5 rounded-full bg-blue-400" />
            {ordersLabel}
          </span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
          <defs>
            <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="ordGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="rev"
            orientation="left"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => v.toFixed(0)}
          />
          <YAxis
            yAxisId="ord"
            orientation="right"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: '10px',
              boxShadow: '0 4px 6px -1px rgba(0,0,0,0.07)',
              fontSize: 13,
              padding: '8px 12px',
            }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(value: any, name: any) =>
              name === revenueLabel
                ? [`${Number(value).toFixed(2)} DT`, name]
                : [Number(value), name]
            }
          />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <Area
            yAxisId="rev"
            type="monotone"
            dataKey="revenue"
            name={revenueLabel}
            stroke="#f59e0b"
            strokeWidth={2.5}
            fill="url(#revGradient)"
            dot={{ fill: '#f59e0b', r: 3.5, strokeWidth: 0 }}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
          <Area
            yAxisId="ord"
            type="monotone"
            dataKey="orders"
            name={ordersLabel}
            stroke="#3b82f6"
            strokeWidth={2.5}
            fill="url(#ordGradient)"
            dot={{ fill: '#3b82f6', r: 3.5, strokeWidth: 0 }}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
