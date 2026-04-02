import { ShoppingCart, Receipt, Bell, MessageSquareWarning, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface PlaceOrderButtonProps {
  cartCount: number;
  total: number;
  onViewCart: () => void;
  onRequestBill: () => void;
  onCallWaiter: () => void;
  onFeedback: () => void;
  billPending?: boolean;
  billAcknowledged?: boolean;
  waiterPending?: boolean;
  waiterAcknowledged?: boolean;
  isRequesting?: boolean;
}

import { formatPrice } from '@/utils/format';

export function PlaceOrderButton({
  cartCount,
  total,
  onViewCart,
  onRequestBill,
  onCallWaiter,
  onFeedback,
  billPending,
  billAcknowledged,
  waiterPending,
  waiterAcknowledged,
  isRequesting,
}: PlaceOrderButtonProps) {
  const { t } = useTranslation();
  const hasCart = cartCount > 0;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
      <div className="max-w-lg mx-auto px-4 py-3 space-y-2.5">
        {/* Cart button - only shown when items are in cart */}
        {hasCart && (
          <button
            onClick={onViewCart}
            className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold py-3.5 px-4 rounded-xl flex items-center justify-between transition-colors active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              <span className="bg-white/20 rounded-full px-2.5 py-0.5 text-sm font-bold">
                {cartCount}
              </span>
            </span>
            <span className="text-base">{t('customerOrder.actions.viewOrder')}</span>
            <span className="font-bold">{formatPrice(total)}</span>
          </button>
        )}

        {/* Quick action buttons - always visible */}
        <div className="flex gap-2">
          {/* Request Bill */}
          <button
            onClick={onRequestBill}
            // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
            disabled={isRequesting || billPending || billAcknowledged}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-medium transition-all active:scale-[0.97] ${
              billAcknowledged
                ? 'bg-green-50 text-green-700 border-2 border-green-200'
                : billPending
                  ? 'bg-amber-50 text-amber-700 border-2 border-amber-200 animate-pulse'
                  : 'bg-amber-50 text-amber-700 border-2 border-amber-200 hover:bg-amber-100'
            } disabled:opacity-60`}
          >
            {isRequesting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Receipt className="h-4 w-4" />
            )}
            <span>
              {billAcknowledged
                ? t('customerOrder.actions.billComing')
                : billPending
                  ? t('customerOrder.actions.billRequested')
                  : t('customerOrder.actions.getBill')}
            </span>
          </button>

          {/* Call Waiter */}
          <button
            onClick={onCallWaiter}
            disabled={isRequesting}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-medium transition-all active:scale-[0.97] ${
              waiterAcknowledged
                ? 'bg-green-50 text-green-700 border-2 border-green-200'
                : waiterPending
                  ? 'bg-blue-50 text-blue-700 border-2 border-blue-200 animate-pulse'
                  : 'bg-blue-50 text-blue-700 border-2 border-blue-200 hover:bg-blue-100'
            } disabled:opacity-60`}
          >
            {isRequesting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
            <span>
              {waiterAcknowledged
                ? t('customerOrder.actions.onTheWay')
                : waiterPending
                  ? t('customerOrder.actions.waiterCalled')
                  : t('customerOrder.actions.callWaiter')}
            </span>
          </button>

          {/* Feedback */}
          <button
            onClick={onFeedback}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-medium bg-gray-50 text-gray-600 border-2 border-gray-200 hover:bg-gray-100 transition-all active:scale-[0.97]"
          >
            <MessageSquareWarning className="h-4 w-4" />
            <span className="hidden min-[380px]:inline">{t('customerOrder.actions.feedback')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
