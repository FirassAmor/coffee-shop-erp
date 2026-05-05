import { Trash2, Plus, Minus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface CartItem {
  menuItemId: string;
  menuItemName: string;
  price: number;
  quantity: number;
  notes: string;
}

interface OrderCartSidebarProps {
  cartItems: CartItem[];
  orderNotes: string;
  onRemove: (menuItemId: string) => void;
  onUpdateQuantity: (menuItemId: string, quantity: number) => void;
  onNotesChange: (notes: string) => void;
}

import { formatPrice } from '@/utils/format';

function formatCurrency(cents: number): string {
  return formatPrice(cents);
}

export function OrderCartSidebar({
  cartItems,
  orderNotes,
  onRemove,
  onUpdateQuantity,
  onNotesChange,
}: OrderCartSidebarProps) {
  const { t } = useTranslation();
  const total = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="px-4 py-3 border-b bg-white shrink-0">
        <p className="font-semibold text-gray-900">{t('orders.createOrder.step2.cart.summary')}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          {cartItems.length === 0
            ? t('orders.createOrder.step2.cart.noItems')
            : t('orders.createOrder.step2.cart.itemTypeCount', { count: cartItems.length })}
        </p>
      </div>

      {/* Cart items */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {cartItems.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-sm text-gray-400">{t('orders.createOrder.step2.cart.tapToAdd')}</p>
          </div>
        ) : (
          cartItems.map((item) => (
            <div key={item.menuItemId} className="bg-white rounded-xl border border-gray-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-gray-900 leading-tight flex-1">
                  {item.menuItemName}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onRemove(item.menuItemId);
                  }}
                  className="text-gray-400 hover:text-red-500 transition-colors shrink-0"
                  aria-label={`Remove ${item.menuItemName}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateQuantity(item.menuItemId, item.quantity - 1);
                    }}
                    className="w-6 h-6 rounded-full border border-gray-300 flex items-center justify-center hover:bg-gray-100 transition-colors"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateQuantity(item.menuItemId, item.quantity + 1);
                    }}
                    className="w-6 h-6 rounded-full border border-gray-300 flex items-center justify-center hover:bg-gray-100 transition-colors"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <span className="text-sm font-bold text-gray-900">
                  {formatCurrency(item.price * item.quantity)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Notes + total */}
      <div className="px-4 pb-4 space-y-3 shrink-0 border-t bg-white pt-3">
        <div className="space-y-1.5">
          <label className="text-xs text-gray-500">
            {t('orders.createOrder.step2.cart.orderNotes')}
          </label>
          <textarea
            placeholder={t('orders.createOrder.step2.cart.notesPh')}
            value={orderNotes}
            onChange={(e) => {
              onNotesChange(e.target.value);
            }}
            rows={1}
            className="w-full text-sm resize-none rounded-lg border border-gray-300 px-3 py-2 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-sm font-semibold text-gray-700">
            {t('orders.createOrder.step2.cart.total')}
          </span>
          <span className="text-lg font-bold text-gray-900">{formatCurrency(total)}</span>
        </div>
      </div>
    </div>
  );
}
