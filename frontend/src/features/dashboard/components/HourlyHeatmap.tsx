import { useTranslation } from 'react-i18next';
import type { RevenueByHour } from '@/services/analyticsService';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface HourlyHeatmapProps {
  data: RevenueByHour[];
}

export function HourlyHeatmap({ data }: HourlyHeatmapProps) {
  const { t } = useTranslation();
  const chartData = Array.from({ length: 24 }, (_, i) => {
    const hourData = data.find((d) => d.hour === i);
    return {
      hour: `${i.toString().padStart(2, '0')}:00`,
      revenue: (hourData?.revenue ?? 0) / 100,
      orders: hourData?.orders ?? 0,
    };
  });

  const hasData = data.length > 0;

  if (!hasData) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.charts.revenueByHour')}</h3>
        <div className="h-[300px] flex items-center justify-center text-gray-400">
          {t('dashboard.charts.noHourlyData')}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.charts.revenueByHour')}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            dataKey="hour"
            tick={{ fontSize: 10 }}
            stroke="#9ca3af"
            interval={2}
          />
          <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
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
          <Bar dataKey="revenue" fill="#f59e0b" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
