import { useTranslation } from 'react-i18next';
import type { TopSellingItem } from '@/services/analyticsService';

interface TopProductsTableProps {
  items: TopSellingItem[];
}

function formatAmount(cents: number): string {
  return (cents / 100).toFixed(3) + ' DT';
}

export function TopProductsTable({ items }: TopProductsTableProps) {
  const { t } = useTranslation();

  const maxRevenue = items.length > 0 ? Math.max(...items.map((i) => i.revenue)) : 1;

  const rankColors = [
    'from-amber-400 to-orange-500',
    'from-gray-300 to-gray-400',
    'from-orange-300 to-amber-400',
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-base font-bold text-gray-900">
          {t('dashboard.charts.topSellingItems')}
        </h3>
        <span className="text-xs font-medium text-gray-400 bg-gray-50 rounded-full px-2.5 py-1">
          {t('dashboard.charts.top', { count: items.length })}
        </span>
      </div>
      <div className="space-y-4">
        {items.length > 0 ? (
          items.map((item, index) => {
            const pct = Math.round((item.revenue / maxRevenue) * 100);
            return (
              <div key={item.menuItemId}>
                <div className="flex items-center gap-3 mb-1.5">
                  <div
                    className={`w-7 h-7 rounded-lg bg-gradient-to-br ${rankColors[index] ?? 'from-gray-100 to-gray-200'} flex items-center justify-center font-bold text-white text-xs flex-shrink-0 shadow-sm`}
                  >
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-gray-900 truncate">
                      {item.menuItemName}
                    </p>
                    <p className="font-bold text-sm text-gray-900 flex-shrink-0">
                      {formatAmount(item.revenue)}
                    </p>
                  </div>
                </div>
                <div className="ml-10 flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${rankColors[index] ?? 'from-gray-300 to-gray-400'} rounded-full transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-gray-400 flex-shrink-0">
                    {t('dashboard.charts.quantitySold', { count: item.quantitySold })}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <p className="text-center text-gray-400 py-8">{t('dashboard.charts.noSalesData')}</p>
        )}
      </div>
    </div>
  );
}
