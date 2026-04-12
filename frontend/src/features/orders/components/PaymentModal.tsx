import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Banknote, CreditCard, Smartphone, FileText, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { orderService } from '@/services/orderService';
import { formatPrice } from '@/utils/format';
import toast from 'react-hot-toast';
import type { Order } from '@/types';

interface PaymentModalProps {
  order: Order;
  onClose: () => void;
  onSuccess: () => void;
}

const paymentMethods = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'card', label: 'Card', icon: CreditCard },
  { value: 'mobile', label: 'Mobile', icon: Smartphone },
  { value: 'check', label: 'Check', icon: FileText },
  { value: 'other', label: 'Other', icon: MoreHorizontal },
] as const;

export function PaymentModal({ order, onClose, onSuccess }: PaymentModalProps) {
  const { t } = useTranslation();
  const [selectedMethod, setSelectedMethod] = useState<string>('cash');
  const [amount, setAmount] = useState<string>((order.total / 100).toFixed(2));
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const amountCents = Math.round(parseFloat(amount) * 100);
    if (isNaN(amountCents) || amountCents <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    setSubmitting(true);
    try {
      await orderService.processPayment(order.id, {
        paymentMethod: selectedMethod,
        paymentAmount: amountCents,
      });
      toast.success('Payment processed successfully');
      onSuccess();
    } catch {
      toast.error('Failed to process payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-bold text-gray-900">{t('orders.processPayment')}</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">
          {/* Order summary */}
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="text-sm text-gray-600">Order #{order.orderNumber}</p>
            <p className="text-xl font-bold text-gray-900 mt-1">{formatPrice(order.total)}</p>
          </div>

          {/* Payment method selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('orders.paymentMethodLabel')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {paymentMethods.map((method) => {
                const Icon = method.icon;
                return (
                  <button
                    key={method.value}
                    type="button"
                    onClick={() => {
                      setSelectedMethod(method.value);
                    }}
                    className={`flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-colors ${
                      selectedMethod === method.value
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-xs font-medium">{method.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Amount input */}
          <div>
            <label
              htmlFor="payment-amount"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              {t('orders.paymentAmount')}
            </label>
            <input
              id="payment-amount"
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            {parseFloat(amount) * 100 > order.total && (
              <p className="text-xs text-gray-500 mt-1">
                {t('orders.paymentTip', {
                  amount: formatPrice(parseFloat(amount) * 1000 - order.total),
                })}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            onClick={() => {
              void handleSubmit();
            }}
            isLoading={submitting}
          >
            Confirm Payment
          </Button>
        </div>
      </div>
    </div>
  );
}
