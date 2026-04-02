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
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-soft p-5">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('dashboard.charts.topSellingItems')}</h3>
      <div className="space-y-3">
        {items.length > 0 ? (
          items.map((item, index) => (
            <div
              key={item.menuItemId}
              className="flex items-center gap-3 pb-3 border-b border-gray-100 last:border-0"
            >
              <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center font-bold text-amber-700 text-sm">
                {index + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 truncate">
                  {item.menuItemName}
                </p>
                <p className="text-xs text-gray-500">
                  {item.category || t('dashboard.charts.uncategorized')}
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="font-semibold text-gray-900">
                  {formatAmount(item.revenue)}
                </p>
                <p className="text-xs text-gray-500">{t('dashboard.charts.quantitySold', { count: item.quantitySold })}</p>
              </div>
            </div>
          ))
        ) : (
          <p className="text-center text-gray-400 py-8">{t('dashboard.charts.noSalesData')}</p>
        )}
      </div>
    </div>
  );
}
