import { useTranslation } from 'react-i18next';
import type { RevenueByDay } from '@/services/analyticsService';
import {
  LineChart,
  Line,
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
  const chartData = data.map((d) => ({
    date: format(parseISO(d.date), 'MMM dd'),
    revenue: d.revenue / 100,
    orders: d.orders,
  }));

  if (chartData.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.charts.revenueTrend')}</h3>
        <div className="h-[300px] flex items-center justify-center text-gray-400">
          {t('dashboard.charts.noRevenueData')}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.charts.revenueTrend')}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9ca3af" />
          <YAxis
            tick={{ fontSize: 12 }}
            stroke="#9ca3af"
            tickFormatter={(value) => Number(value).toFixed(0)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
            }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(value: any, name: any) =>
              name === 'revenue'
                ? [`${Number(value).toFixed(3)} DT`, t('dashboard.charts.revenue')]
                : [value, t('dashboard.charts.orders')]
            }
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="revenue"
            stroke="#f59e0b"
            strokeWidth={2}
            dot={{ fill: '#f59e0b', r: 4 }}
            activeDot={{ r: 6 }}
          />
          <Line
            type="monotone"
            dataKey="orders"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={{ fill: '#3b82f6', r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
