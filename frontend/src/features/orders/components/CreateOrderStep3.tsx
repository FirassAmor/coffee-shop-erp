import { useTranslation } from 'react-i18next';
import { useTableStore } from '@/store/tableStore';

interface CartItem {
  menuItemId: string;
  menuItemName: string;
  price: number;
  quantity: number;
  notes: string;
}

interface CreateOrderStep3Props {
  tableId: string;
  orderSource: string;
  customerName: string;
  cartItems: CartItem[];
  orderNotes: string;
  cartTotal: number;
}

import { formatPrice } from '@/utils/format';

function formatCurrency(cents: number): string {
  return formatPrice(cents);
}

export function CreateOrderStep3({
  tableId,
  orderSource,
  customerName,
  cartItems,
  orderNotes,
  cartTotal,
}: CreateOrderStep3Props) {
  const { t } = useTranslation();
  const { tables } = useTableStore();
  const table = tables.find((tbl) => tbl.id === tableId);

  const SOURCE_LABELS: Record<string, string> = {
    COUNTER: t('orders.createOrder.step1.sources.counter'),
    PHONE: t('orders.createOrder.step1.sources.phone'),
    DELIVERY: t('orders.createOrder.step1.sources.delivery'),
  };

  return (
    <div className="p-6 overflow-y-auto h-full space-y-5">
      <p className="text-sm text-gray-500">{t('orders.createOrder.step3.reviewNote')}</p>

      {/* Order details */}
      <div className="rounded-2xl border bg-white overflow-hidden">
        <div className="px-5 py-3 bg-gray-50 border-b">
          <p className="text-sm font-semibold text-gray-700">
            {t('orders.createOrder.step3.orderDetails')}
          </p>
        </div>

        <div className="px-5 py-4 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">{t('orders.createOrder.step3.source')}</span>
            <span className="font-medium">{SOURCE_LABELS[orderSource] ?? orderSource}</span>
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-gray-500">{t('orders.createOrder.step3.table')}</span>
            <span className="font-medium">
              {table
                ? t('orders.createOrder.step3.tableLabel', { number: table.tableNumber })
                : t('orders.createOrder.step3.noTableAssigned')}
            </span>
          </div>

          {customerName && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">{t('orders.createOrder.step3.customer')}</span>
              <span className="font-medium">{customerName}</span>
            </div>
          )}

          {orderNotes && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">{t('orders.createOrder.step3.notes')}</span>
              <span className="font-medium text-right max-w-[200px]">{orderNotes}</span>
            </div>
          )}
        </div>
      </div>

      {/* Items list */}
      <div className="rounded-2xl border bg-white overflow-hidden">
        <div className="px-5 py-3 bg-gray-50 border-b">
          <p className="text-sm font-semibold text-gray-700">
            {t('orders.createOrder.step3.items', { count: cartItems.length })}
          </p>
        </div>

        <div className="divide-y">
          {cartItems.map((item) => (
            <div key={item.menuItemId} className="px-5 py-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900">{item.menuItemName}</p>
                <p className="text-xs text-gray-400">
                  {item.quantity} x {formatCurrency(item.price)}
                </p>
              </div>
              <span className="text-sm font-bold text-gray-900">
                {formatCurrency(item.price * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        {/* Total */}
        <div className="px-5 py-4 bg-gray-50 border-t flex justify-between items-center">
          <span className="font-semibold text-gray-700">{t('orders.createOrder.step3.total')}</span>
          <span className="text-xl font-bold text-gray-900">{formatCurrency(cartTotal)}</span>
        </div>
      </div>
    </div>
  );
}
