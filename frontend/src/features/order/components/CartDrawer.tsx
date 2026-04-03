import { useState } from 'react';
import { X, ArrowLeft, ShoppingCart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCustomerOrderStore } from '../store/customerOrderStore';
import { CartItemRow } from './CartItemRow';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onOrderPlaced: (orderId: string) => void;
}

import { formatPrice } from '@/utils/format';

export function CartDrawer({ open, onClose, onOrderPlaced }: CartDrawerProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<'review' | 'confirm'>('review');
  const [customerName, setCustomerName] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  const cart = useCustomerOrderStore((s) => s.cart);
  const updateQuantity = useCustomerOrderStore((s) => s.updateQuantity);
  const removeFromCart = useCustomerOrderStore((s) => s.removeFromCart);
  const isPlacingOrder = useCustomerOrderStore((s) => s.isPlacingOrder);
  const orderError = useCustomerOrderStore((s) => s.orderError);
  const placeOrder = useCustomerOrderStore((s) => s.placeOrder);

  const total = cart.reduce((sum, item) => {
    let itemPrice = item.menuItem.price;
    if (item.variant) {
      itemPrice += item.variant.priceModifier;
    }
    const optionsPrice = item.selectedOptions.reduce(
      (optSum, so) => optSum + so.option.priceModifier * so.quantity,
      0
    );
    return sum + (itemPrice + optionsPrice) * item.quantity;
  }, 0);

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handlePlaceOrder = async () => {
    try {
      const orderId = await placeOrder(
        customerName.trim() || undefined,
        orderNotes.trim() || undefined
      );
      onOrderPlaced(orderId);
    } catch {
      // error is set in store
    }
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet */}
      <div className="relative bg-white w-full max-w-lg rounded-t-3xl max-h-[92vh] flex flex-col animate-slide-up shadow-[0_-8px_40px_rgba(0,0,0,0.18)]">
        {/* Handle bar */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="h-1 w-10 bg-gray-200 rounded-full" />
        </div>

        {/* Gradient accent strip */}
        <div className="h-1 mx-5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 mb-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-3 border-b border-gray-100">
          {step === 'confirm' ? (
            <button
              onClick={() => {
                setStep('review');
              }}
              className="p-1.5 rounded-full hover:bg-gray-100 transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-gray-500" />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full bg-amber-100 flex items-center justify-center">
                <ShoppingCart className="h-3.5 w-3.5 text-amber-600" />
              </div>
              <span className="text-sm text-gray-500 font-medium">
                {t('customerOrder.cart.items', { count: itemCount })}
              </span>
            </div>
          )}
          <h3 className="text-base font-bold text-gray-900">
            {step === 'review'
              ? t('customerOrder.cart.yourOrder')
              : t('customerOrder.cart.confirmAndPlace')}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {step === 'review' ? (
            <>
              {cart.length === 0 ? (
                <div className="text-center py-14">
                  <div className="h-16 w-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                    <ShoppingCart className="h-8 w-8 text-gray-300" />
                  </div>
                  <p className="text-gray-700 font-semibold">{t('customerOrder.cart.cartEmpty')}</p>
                  <p className="text-gray-400 text-sm mt-1">{t('customerOrder.cart.browseMenu')}</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {cart.map((item, i) => (
                    <CartItemRow
                      key={`${item.menuItem.id}-${i}`}
                      item={item}
                      index={i}
                      onUpdateQuantity={updateQuantity}
                      onRemove={removeFromCart}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  {t('customerOrder.cart.yourName')}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                  }}
                  placeholder={t('customerOrder.cart.namePlaceholder')}
                  className="w-full px-4 py-3 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-amber-400 focus:border-transparent text-sm bg-gray-50 placeholder:text-gray-400 transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  {t('customerOrder.cart.orderNotes')}
                </label>
                <textarea
                  value={orderNotes}
                  onChange={(e) => {
                    setOrderNotes(e.target.value);
                  }}
                  placeholder={t('customerOrder.cart.notesPlaceholder')}
                  rows={2}
                  className="w-full px-4 py-3 border border-gray-200 rounded-2xl text-sm focus:ring-2 focus:ring-amber-400 focus:border-transparent resize-none bg-gray-50 placeholder:text-gray-400 transition-all"
                />
              </div>

              {/* Receipt-style order summary */}
              <div className="bg-[#FFF9F3] rounded-2xl border border-amber-100 overflow-hidden">
                <div className="px-4 py-3 border-b border-amber-100">
                  <h4 className="text-sm font-bold text-gray-800">
                    {t('customerOrder.cart.orderSummary')}
                  </h4>
                </div>
                <div className="px-4 py-3 space-y-2.5">
                  {cart.map((item, i) => {
                    let unitPrice = item.menuItem.price;
                    if (item.variant) {
                      unitPrice += item.variant.priceModifier;
                    }
                    const optionsPrice = item.selectedOptions.reduce(
                      (s, so) => s + so.option.priceModifier * so.quantity,
                      0
                    );
                    const lineTotal = (unitPrice + optionsPrice) * item.quantity;
                    return (
                      <div
                        key={`${item.menuItem.id}-${i}`}
                        className="flex justify-between text-sm"
                      >
                        <span className="text-gray-600">
                          <span className="font-semibold text-gray-800">{item.quantity}×</span>{' '}
                          {item.menuItem.name}
                          {item.variant ? (
                            <span className="text-gray-400"> · {item.variant.name}</span>
                          ) : null}
                        </span>
                        <span className="text-gray-900 font-semibold">
                          {formatPrice(lineTotal)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="px-4 py-3 border-t border-amber-100 flex justify-between">
                  <span className="font-bold text-gray-800">{t('customerOrder.cart.total')}</span>
                  <span className="font-black text-amber-500 text-base">{formatPrice(total)}</span>
                </div>
              </div>

              {orderError && (
                <div className="bg-red-50 border border-red-100 text-red-600 rounded-2xl px-4 py-3 text-sm">
                  {orderError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="px-5 py-4 border-t border-gray-100 bg-white">
            {step === 'review' ? (
              <>
                <div className="flex justify-between font-semibold text-gray-900 mb-3 px-1">
                  <span className="text-gray-600">{t('customerOrder.cart.total')}</span>
                  <span className="text-amber-500 font-black text-lg">{formatPrice(total)}</span>
                </div>
                <button
                  onClick={() => {
                    setStep('confirm');
                  }}
                  className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold py-4 rounded-2xl text-base transition-all active:scale-[0.98] shadow-lg shadow-amber-500/25"
                >
                  {t('customerOrder.cart.continueToCheckout')}
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  void handlePlaceOrder();
                }}
                disabled={isPlacingOrder}
                className={`w-full font-bold py-4 rounded-2xl text-base transition-all active:scale-[0.98] shadow-lg ${
                  isPlacingOrder
                    ? 'bg-amber-300 text-white cursor-not-allowed shadow-none'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-amber-500/25'
                }`}
              >
                {isPlacingOrder
                  ? t('customerOrder.cart.placingOrder', { total: formatPrice(total) })
                  : t('customerOrder.cart.placeOrder', { total: formatPrice(total) })}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
