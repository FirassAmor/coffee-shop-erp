import { useTranslation } from 'react-i18next';
import type { CategoryRevenue } from '@/services/analyticsService';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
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
  const total = data.reduce((sum, d) => sum + d.revenue, 0);
  const chartData = data.map((d) => ({
    name: d.category || t('dashboard.charts.uncategorized'),
    value: d.revenue / 100,
    pct: total > 0 ? (d.revenue / total) * 100 : 0,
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
      <div className="flex items-center gap-4 mt-2">
        {/* HTML legend — no SVG overlap possible */}
        <ul className="flex-1 min-w-0 space-y-2.5">
          {chartData.map((entry, index) => (
            <li key={entry.name} className="flex items-center gap-2 text-sm min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span className="text-gray-700 truncate flex-1">{entry.name}</span>
              <span className="text-gray-500 font-semibold tabular-nums flex-shrink-0">
                {entry.pct.toFixed(1)}%
              </span>
            </li>
          ))}
        </ul>
        {/* Donut chart — no inline labels */}
        <div className="w-[180px] h-[220px] flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={82}
                paddingAngle={2}
                dataKey="value"
              >
                {chartData.map((_entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={COLORS[index % COLORS.length]}
                    stroke="none"
                  />
                ))}
              </Pie>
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
                formatter={(value: any, name: any) => [`${Number(value).toFixed(2)} DT`, name]}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
