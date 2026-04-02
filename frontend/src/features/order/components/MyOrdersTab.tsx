import { ShoppingBag, Plus, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { OrderStatus } from '../types';
import { usePlacedOrders } from '../hooks/useOrderTracking';
import { OrderStatusCard } from './OrderStatusCard';

const ACTIVE_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready'];

interface MyOrdersTabProps {
  onAddMoreItems: () => void;
}

export function MyOrdersTab({ onAddMoreItems }: MyOrdersTabProps) {
  const { t } = useTranslation();
  const placedOrders = usePlacedOrders();

  const activeOrders = placedOrders.filter((o) => ACTIVE_STATUSES.includes(o.status));

  if (placedOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-6">
        <div className="h-20 w-20 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center mb-5 shadow-inner">
          <ShoppingBag className="h-9 w-9 text-amber-400" />
        </div>
        <p className="font-bold text-gray-900 text-lg">
          {t('customerOrder.orders.empty')}
        </p>
        <p className="text-sm text-gray-400 mt-1 max-w-[220px] leading-relaxed">
          {t('customerOrder.orders.emptySubtitle')}
        </p>
        <button
          onClick={onAddMoreItems}
          className="mt-6 flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-2xl font-bold text-sm hover:from-amber-600 hover:to-orange-600 transition-all active:scale-[0.97] shadow-lg shadow-amber-500/25"
        >
          <Plus className="w-4 h-4" />
          {t('customerOrder.orders.browseMenu')}
        </button>
      </div>
    );
 }

  return (
    <div className="space-y-3">
      {/* Active orders live indicator */}
      {activeOrders.length > 0 && (
        <div className="flex items-center gap-3 bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl px-4 py-3 border border-amber-100 shadow-sm">
          <span className="relative flex h-3 w-3 flex-shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-amber-800">
              {t('customerOrder.orders.liveTracking', { count: activeOrders.length })}
            </p>
          </div>
          <Sparkles className="h-4 w-4 text-amber-400 flex-shrink-0" />
        </div>
      )}

      {/* Orders list — most recent first */}
      {[...placedOrders].reverse().map((order) => (
        <OrderStatusCard key={order.id} order={order} />
      ))}

      {/* Add more items */}
      <button
        onClick={onAddMoreItems}
        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl text-sm font-semibold bg-white border-2 border-dashed border-gray-200 text-gray-500 hover:border-amber-300 hover:text-amber-600 hover:bg-amber-50/50 transition-all active:scale-[0.98]"
      >
        <Plus className="w-4 h-4" />
        {t('customerOrder.success.addMoreItems')}
      </button>
    </div>
  );
}
