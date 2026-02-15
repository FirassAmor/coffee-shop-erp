import { useState } from 'react';
import { X, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCustomerOrderStore } from '../store/customerOrderStore';
import { CartItemRow } from './CartItemRow';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onOrderPlaced: (orderId: string) => void;
}

const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function CartDrawer({ open, onClose, onOrderPlaced }: CartDrawerProps) {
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50">
      <div className="bg-white w-full max-w-lg rounded-t-2xl max-h-[90vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          {step === 'confirm' ? (
            <button
              onClick={() => {
                setStep('review');
              }}
              className="p-1 rounded-full hover:bg-gray-100"
            >
              <ArrowLeft className="h-5 w-5 text-gray-500" />
            </button>
          ) : (
            <div />
          )}
          <h3 className="text-lg font-semibold text-gray-900">
            {step === 'review' ? 'Your Order' : 'Confirm Order'}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {step === 'review' ? (
            <>
              {cart.length === 0 ? (
                <p className="text-center text-gray-500 py-8">
                  Your cart is empty
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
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
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Your name (optional)
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                  }}
                  placeholder="Enter your name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Order notes (optional)
                </label>
                <textarea
                  value={orderNotes}
                  onChange={(e) => {
                    setOrderNotes(e.target.value);
                  }}
                  placeholder="Any special requests?"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
                />
              </div>

              {/* Order summary */}
              <div className="border-t pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-2">
                  Order Summary
                </h4>
                <div className="space-y-1">
                  {cart.map((item, i) => (
                    <div
                      key={`${item.menuItem.id}-${i}`}
                      className="flex justify-between text-sm"
                    >
                      <span className="text-gray-600">
                        {item.quantity}x {item.menuItem.name}
                      </span>
                      <span className="text-gray-900">
                        {formatPrice(item.menuItem.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {orderError && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">
                  {orderError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="p-4 border-t space-y-2">
            <div className="flex justify-between font-semibold text-gray-900">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
            {step === 'review' ? (
              <Button
                onClick={() => {
                  setStep('confirm');
                }}
                className="w-full"
              >
                Continue
              </Button>
            ) : (
              <Button
                onClick={() => {
                  void handlePlaceOrder();
                }}
                isLoading={isPlacingOrder}
                className="w-full"
              >
                Place Order &mdash; {formatPrice(total)}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
