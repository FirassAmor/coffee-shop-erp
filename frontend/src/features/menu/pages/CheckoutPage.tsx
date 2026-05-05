import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, Loader2, CheckCircle, Coffee } from 'lucide-react';
import { BackIconButton } from '../../../components/ui/BackIconButton';
import { Button } from '@/components/ui/Button';
import { useCartStore } from '@/store/cartStore';
import { orderService } from '@/services/orderService';

export default function CheckoutPage() {
  const { t } = useTranslation();
  const { slug, qrCode } = useParams();
  const navigate = useNavigate();

  const { items, restaurantId, tableId, getSubtotal, updateItemQuantity, removeItem, clearCart } =
    useCartStore();

  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subtotal = getSubtotal();
  const tax = Math.round(subtotal * 0.08); // 8% tax
  const total = subtotal + tax;

  const formatPrice = (cents: number) => `${(cents / 1000).toFixed(3)} DT`;

  const handleSubmitOrder = async () => {
    if (!restaurantId || items.length === 0) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const order = await orderService.create({
        restaurantId,
        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
        tableId: tableId || undefined,
        type: tableId ? 'dine_in' : 'takeout',
        customerName: customerName || undefined,
        notes: notes || undefined,
        items: items.map((item) => ({
          menuItemId: item.menuItem.id,
          quantity: item.quantity,
          notes: item.notes,
          options: item.selectedOptions.map((opt) => ({
            optionId: opt.option.id,
            quantity: opt.quantity,
          })),
        })),
      });

      setOrderId(order.id);
      setOrderPlaced(true);
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('customerOrder.cart.orderPlacedError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Order confirmation view
  if (orderPlaced) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 text-center max-w-sm w-full">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-gray-900">
            {t('customerOrder.success.orderPlaced')}
          </h2>
          <p className="mt-2 text-gray-600">{t('customerOrder.success.sentToKitchen')}</p>
          {orderId && (
            <p className="mt-4 text-sm text-gray-500">
              {t('customerOrder.success.orderId')}: {orderId.slice(0, 8)}...
            </p>
          )}
          <Button
            className="mt-6 w-full"
            onClick={() => {
              navigate(`/menu/${slug}/${qrCode}`);
            }}
          >
            {t('customerOrder.cart.backToMenu')}
          </Button>
        </div>
      </div>
    );
  }

  // Empty cart view
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="sticky top-0 z-50 bg-white border-b shadow-sm">
          <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
            <BackIconButton
              onClick={() => {
                navigate(-1);
              }}
            />
            <h1 className="font-bold text-lg">{t('customerOrder.cart.yourCart')}</h1>
          </div>
        </header>

        <div className="flex flex-col items-center justify-center p-8 mt-20">
          <Coffee className="h-16 w-16 text-gray-300" />
          <p className="mt-4 text-gray-500">{t('customerOrder.cart.cartEmpty')}</p>
          <Button
            className="mt-4"
            onClick={() => {
              navigate(`/menu/${slug}/${qrCode}`);
            }}
          >
            {t('customerOrder.orders.browseMenu')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
          <BackIconButton
            onClick={() => {
              navigate(-1);
            }}
          />
          <h1 className="font-bold text-lg">Your Cart</h1>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 pb-40">
        {/* Cart Items */}
        <div className="space-y-3">
          {items.map((item, index) => (
            <div
              key={`${item.menuItem.id}-${index}`}
              className="bg-white rounded-xl p-4 shadow-soft border border-gray-100"
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900">{item.menuItem.name}</h3>
                  {item.notes && <p className="text-sm text-gray-500 mt-1">{item.notes}</p>}
                  <p className="text-primary-600 font-medium mt-1">
                    {formatPrice(item.menuItem.price * item.quantity)}
                  </p>
                </div>
                <button
                  onClick={() => {
                    removeItem(index);
                  }}
                  className="p-1 text-gray-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center justify-end gap-2 mt-3">
                <button
                  onClick={() => {
                    updateItemQuantity(index, item.quantity - 1);
                  }}
                  className="p-1 rounded-full bg-gray-100 hover:bg-gray-200"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-medium">{item.quantity}</span>
                <button
                  onClick={() => {
                    updateItemQuantity(index, item.quantity + 1);
                  }}
                  className="p-1 rounded-full bg-primary-100 hover:bg-primary-200 text-primary-600"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Customer Info */}
        <div className="mt-6 bg-white rounded-xl p-4 shadow-soft border border-gray-100">
          <h3 className="font-semibold text-gray-900 mb-3">
            {t('customerOrder.cart.yourDetails')}
          </h3>
          <div className="space-y-3">
            <input
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
              }}
              placeholder={t('customerOrder.cart.yourNamePh')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
            <textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder={t('customerOrder.cart.specialInstructions')}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>
        </div>

        {/* Order Summary */}
        <div className="mt-6 bg-white rounded-xl p-4 shadow-soft border border-gray-100">
          <h3 className="font-semibold text-gray-900 mb-3">
            {t('customerOrder.cart.orderSummary')}
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">{t('customerOrder.cart.subtotal')}</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">{t('customerOrder.cart.tax')}</span>
              <span>{formatPrice(tax)}</span>
            </div>
            <div className="border-t pt-2 mt-2 flex justify-between font-semibold text-base">
              <span>{t('customerOrder.cart.total')}</span>
              <span className="text-primary-600">{formatPrice(total)}</span>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
            {error}
          </div>
        )}
      </main>

      {/* Submit Button */}
      <div className="fixed bottom-0 inset-x-0 bg-white border-t shadow-lg">
        <div className="max-w-lg mx-auto px-4 py-4">
          <Button
            className="w-full"
            onClick={handleSubmitOrder}
            disabled={isSubmitting || items.length === 0}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('customerOrder.cart.placingOrder')}
              </>
            ) : (
              t('customerOrder.cart.placeOrder', { total: formatPrice(total) })
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
