import { useTranslation } from 'react-i18next';
import type { RevenueByHour } from '@/services/analyticsService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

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
      <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5 h-full flex flex-col">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          {t('dashboard.charts.revenueByHour')}
        </h3>
        <div className="flex-1 min-h-[280px] flex items-center justify-center text-gray-400">
          {t('dashboard.charts.noHourlyData')}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5 h-full flex flex-col">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 shrink-0">
        {t('dashboard.charts.revenueByHour')}
      </h3>
      <div className="flex-1 min-h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <defs>
              <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#fbbf24" stopOpacity={0.5} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
            <XAxis
              dataKey="hour"
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              axisLine={false}
              tickLine={false}
              interval={2}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#9ca3af' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => v.toFixed(0)}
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
                name === t('dashboard.charts.revenue')
                  ? [`${Number(value).toFixed(2)} DT`, name]
                  : [Number(value), name]
              }
            />
            <Bar
              dataKey="revenue"
              name={t('dashboard.charts.revenue')}
              fill="url(#barGradient)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
