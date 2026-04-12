import { useState } from 'react';
import { X, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/services/api';
import { orderService } from '@/services/orderService';
import { formatPrice } from '@/utils/format';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useInventoryAlertStore } from '@/store/inventoryAlertStore';
import { CreateOrderStep1 } from './CreateOrderStep1';
import { CreateOrderStep2 } from './CreateOrderStep2';
import { CreateOrderStep3 } from './CreateOrderStep3';

interface CartItem {
  menuItemId: string;
  menuItemName: string;
  price: number;
  quantity: number;
  notes: string;
}

interface CreateOrderModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

type OrderSource = 'COUNTER' | 'PHONE' | 'DELIVERY';

const STEPS = [
  { number: 1, labelKey: 'orders.createOrder.steps.tableSource' },
  { number: 2, labelKey: 'orders.createOrder.steps.addItems' },
  { number: 3, labelKey: 'orders.createOrder.steps.review' },
];

function resolveOrderType(
  orderSource: OrderSource,
  tableId: string
): 'dine_in' | 'takeout' | 'delivery' {
  if (tableId) {
    return 'dine_in';
  }
  if (orderSource === 'DELIVERY') {
    return 'delivery';
  }
  return 'takeout';
}

export function CreateOrderModal({ open, onClose, onCreated }: CreateOrderModalProps) {
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1 state
  const [tableId, setTableId] = useState('');
  const [orderSource, setOrderSource] = useState<OrderSource>('COUNTER');
  const [customerName, setCustomerName] = useState('');

  // Step 2 state
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [orderNotes, setOrderNotes] = useState('');

  const handleClose = () => {
    setStep(1);
    setTableId('');
    setOrderSource('COUNTER');
    setCustomerName('');
    setCartItems([]);
    setOrderNotes('');
    onClose();
  };

  const addToCart = (item: CartItem) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.menuItemId === item.menuItemId);
      if (existing) {
        return prev.map((i) =>
          i.menuItemId === item.menuItemId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, item];
    });
  };

  const removeFromCart = (menuItemId: string) => {
    setCartItems((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
  };

  const updateQuantity = (menuItemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(menuItemId);
      return;
    }
    setCartItems((prev) => prev.map((i) => (i.menuItemId === menuItemId ? { ...i, quantity } : i)));
  };

  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleSubmit = async () => {
    if (!currentRestaurant?.id) {
      toast.error(t('orders.toast.noRestaurant'));
      return;
    }

    if (cartItems.length === 0) {
      toast.error(t('orders.toast.noItems'));
      return;
    }

    setSubmitting(true);
    try {
      await orderService.create({
        restaurantId: currentRestaurant.id,
        tableId: tableId || undefined,
        type: resolveOrderType(orderSource, tableId),
        customerName: customerName || undefined,
        notes: orderNotes || undefined,
        items: cartItems.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          notes: item.notes || undefined,
        })),
      });

      toast.success(t('orders.toast.created'));

      // Refresh inventory alerts to detect new low-stock warnings
      const { fetchAlerts, alerts: alertsBefore } = useInventoryAlertStore.getState();
      const prevCriticalCount = alertsBefore?.summary.totalCritical ?? 0;
      const prevLowCount = alertsBefore?.summary.totalLow ?? 0;
      await fetchAlerts(currentRestaurant.id);
      const alertsAfter = useInventoryAlertStore.getState().alerts;
      const newCriticalCount = alertsAfter?.summary.totalCritical ?? 0;
      const newLowCount = alertsAfter?.summary.totalLow ?? 0;

      if (newCriticalCount > prevCriticalCount) {
        const criticalNames = alertsAfter?.critical.map((a) => a.name).join(', ') ?? '';
        toast.error(t('orders.createOrder.stockAlert', { names: criticalNames }));
      } else if (newLowCount > prevLowCount) {
        toast.error(t('orders.toast.lowStock'));
      }

      if (onCreated) {
        onCreated();
      }
      handleClose();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === 'INSUFFICIENT_STOCK') {
        const details = error.details as
          | { insufficientIngredients?: { ingredientName?: string }[] }
          | undefined;
        const ingredients = details?.insufficientIngredients;
        if (ingredients && ingredients.length > 0) {
          const names = ingredients
            .map((i) => i.ingredientName)
            .filter(Boolean)
            .join(', ');
          toast.error(
            names
              ? t('orders.createOrder.cannotCreate', { names })
              : t('orders.toast.insufficientStock')
          );
        } else {
          toast.error(t('orders.toast.insufficientStock'));
        }
      } else {
        const message =
          error instanceof Error ? error.message : t('orders.createOrder.failedCreate');
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div className="bg-white shadow-xl w-full max-w-4xl flex flex-col overflow-hidden rounded-t-2xl h-[92dvh] sm:rounded-xl sm:h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">{t('orders.createOrder.title')}</h2>
            <button
              type="button"
              onClick={handleClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              aria-label="Close dialog"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>

          {/* Step indicator */}
          <div className="flex items-center gap-2 mt-3">
            {STEPS.map((s, index) => (
              <div key={s.number} className="flex items-center gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                      step === s.number
                        ? 'bg-amber-600 text-white'
                        : step > s.number
                          ? 'bg-green-600 text-white'
                          : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {step > s.number ? <Check className="w-4 h-4" /> : s.number}
                  </div>
                  <span
                    className={`text-sm font-medium hidden sm:block ${
                      step === s.number ? 'text-gray-900' : 'text-gray-400'
                    }`}
                  >
                    {t(s.labelKey)}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={`h-px w-8 mx-1 ${step > s.number ? 'bg-green-400' : 'bg-gray-200'}`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="flex-1 overflow-hidden">
          {step === 1 && (
            <CreateOrderStep1
              tableId={tableId}
              orderSource={orderSource}
              customerName={customerName}
              onTableChange={setTableId}
              onSourceChange={setOrderSource}
              onCustomerNameChange={setCustomerName}
            />
          )}

          {step === 2 && (
            <CreateOrderStep2
              cartItems={cartItems}
              orderNotes={orderNotes}
              onAddToCart={addToCart}
              onRemoveFromCart={removeFromCart}
              onUpdateQuantity={updateQuantity}
              onNotesChange={setOrderNotes}
            />
          )}

          {step === 3 && (
            <CreateOrderStep3
              tableId={tableId}
              orderSource={orderSource}
              customerName={customerName}
              cartItems={cartItems}
              orderNotes={orderNotes}
              cartTotal={cartTotal}
            />
          )}
        </div>

        {/* Footer navigation */}
        <div className="px-4 py-3 border-t shrink-0 bg-gray-50 sm:px-6 sm:py-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {step === 2 ? (
              <div className="text-sm text-gray-600">
                {t('orders.createOrder.itemCount', { count: cartItems.length })}
                {' -- '}
                <span className="font-semibold text-gray-900">{formatPrice(cartTotal)}</span>
              </div>
            ) : (
              <div className="hidden sm:block" />
            )}

            <div className="flex gap-3 sm:ml-auto">
              {step > 1 && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep((s) => s - 1);
                  }}
                  disabled={submitting}
                >
                  {t('orders.createOrder.back')}
                </Button>
              )}

              {step < 3 ? (
                <Button
                  className="flex-1 bg-amber-600 hover:bg-amber-700 text-white sm:flex-none"
                  onClick={() => {
                    if (step === 2 && cartItems.length === 0) {
                      toast.error(t('orders.toast.addItemsFirst'));
                      return;
                    }
                    setStep((s) => s + 1);
                  }}
                >
                  {step === 2 ? t('orders.createOrder.reviewOrder') : t('orders.createOrder.next')}
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={submitting}
                  isLoading={submitting}
                  className="flex-1 bg-amber-600 hover:bg-amber-700 text-white min-w-[120px] sm:flex-none"
                >
                  {t('orders.createOrder.placeOrder')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
