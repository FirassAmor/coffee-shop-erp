import { useTranslation } from 'react-i18next';
import type { CategoryRevenue } from '@/services/analyticsService';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from 'recharts';

interface CategoryPieChartProps {
  data: CategoryRevenue[];
}

const COLORS = [
  '#f59e0b', '#3b82f6', '#10b981', '#ef4444',
  '#8b5cf6', '#ec4899', '#14b8a6', '#f97316',
];

export function CategoryPieChart({ data }: CategoryPieChartProps) {
  const { t } = useTranslation();
  const chartData = data.map((d) => ({
    name: d.category || t('dashboard.charts.uncategorized'),
    value: d.revenue / 100,
  }));

  if (chartData.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.charts.revenueByCategory')}</h3>
        <div className="h-[300px] flex items-center justify-center text-gray-400">
          {t('dashboard.charts.noCategoryData')}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.charts.revenueByCategory')}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={(props) => {
              const name = String(props.name ?? '');
              const pct = Number(props.percent ?? 0);
              return `${name} (${(pct * 100).toFixed(0)}%)`;
            }}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
          >
            {chartData.map((_entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={COLORS[index % COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(value: any) => `${Number(value).toFixed(3)} DT`}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
