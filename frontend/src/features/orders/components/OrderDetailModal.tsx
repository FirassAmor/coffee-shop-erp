import { useEffect, useRef, useState } from 'react';
import { X, CreditCard, Printer, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { useOrderStore } from '@/store/orderStore';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useAuthStore } from '@/store/authStore';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentModal } from './PaymentModal';
import { OrderReceipt } from './OrderReceipt';
import type { UserRole } from '@/types';
import { formatPrice } from '@/utils/format';

const STAFF_ROLES: UserRole[] = ['OWNER', 'MANAGER', 'STAFF', 'KITCHEN', 'SUPER_ADMIN'];

function canCancelOrder(status: string, isStaff: boolean): boolean {
  const terminal = ['COMPLETED', 'CANCELLED'];
  if (terminal.includes(status)) {
    return false;
  }
  return isStaff || status === 'PENDING';
}

function formatCurrency(amount: number): string {
  return formatPrice(amount);
}

export function OrderDetailModal() {
  const { selectedOrder, setSelectedOrder, fetchOrderById, cancelOrder } = useOrderStore();
  const { tables } = useTableStore();
  const { currentRestaurant } = useRestaurantStore();
  const { user } = useAuthStore();
  const { t } = useTranslation();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  const isStaff = user ? STAFF_ROLES.includes(user.role) : false;

  // When modal opens, always refresh from server
  useEffect(() => {
    if (selectedOrder?.id) {
      void fetchOrderById(selectedOrder.id);
    }
  }, [selectedOrder?.id, fetchOrderById]);

  if (!selectedOrder) {
    return null;
  }

  const canProcessPayment =
    (selectedOrder.status === 'READY' || selectedOrder.status === 'SERVED') &&
    selectedOrder.paymentStatus !== 'PAID';

  const showCancelButton = canCancelOrder(selectedOrder.status, isStaff);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await cancelOrder(selectedOrder.id, cancelReason);
      toast.success(t('orders.toast.cancelled'));
      setShowCancelConfirm(false);
      setSelectedOrder(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('ORDER_CANNOT_CANCEL')) {
        toast.error(t('orders.toast.cannotCancel'));
      } else {
        toast.error(t('orders.toast.cancelFailed'));
      }
    } finally {
      setCancelling(false);
    }
  };

  const tableNumber = selectedOrder.tableId
    ? tables.find((t) => t.id === selectedOrder.tableId)?.tableNumber
    : undefined;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Order #{selectedOrder.orderNumber}</h2>
            <p className="text-sm text-gray-500">{selectedOrder.type}</p>
          </div>
          <div className="flex items-center gap-3">
            <OrderStatusBadge status={selectedOrder.status} />
            <button
              onClick={() => {
                setSelectedOrder(null);
              }}
              className="p-2 hover:bg-gray-100 rounded-full"
              aria-label="Close order details"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Customer Info */}
          {selectedOrder.customerId && (
            <div className="flex items-center justify-between">
              <span className="text-gray-600">{t('orders.customerId')}</span>
              <span className="font-medium text-sm">{selectedOrder.customerId}</span>
            </div>
          )}

          {/* Table Info */}
          {selectedOrder.tableId && (
            <div className="flex items-center justify-between">
              <span className="text-gray-600">{t('orders.table')}</span>
              <span className="font-medium">
                Table {tables.find((t) => t.id === selectedOrder.tableId)?.tableNumber ?? '—'}
              </span>
            </div>
          )}

          {/* Order Items */}
          <div className="border-t pt-4">
            <h3 className="font-semibold text-gray-900 mb-3">{t('orders.items')}</h3>
            <div className="space-y-3">
              {selectedOrder.items.length > 0 ? (
                selectedOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between items-start">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">
                        {item.quantity}x {item.menuItemName}
                      </p>
                      {item.variantName && (
                        <p className="text-sm text-gray-500">{item.variantName}</p>
                      )}
                      {item.notes && (
                        <p className="text-sm text-gray-500">
                          {t('orders.notePrefix')} {item.notes}
                        </p>
                      )}
                    </div>
                    <p className="font-medium text-gray-900">{formatCurrency(item.totalPrice)}</p>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">{t('orders.noItems')}</p>
              )}
            </div>
          </div>

          {/* Order Totals */}
          <div className="border-t pt-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">{t('orders.subtotal')}</span>
              <span>{formatCurrency(selectedOrder.subtotal)}</span>
            </div>
            {selectedOrder.tax > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">{t('orders.tax')}</span>
                <span>{formatCurrency(selectedOrder.tax)}</span>
              </div>
            )}
            {selectedOrder.serviceCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">{t('orders.serviceCharge')}</span>
                <span>{formatCurrency(selectedOrder.serviceCharge)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold pt-2 border-t">
              <span>{t('orders.total')}</span>
              <span>{formatCurrency(selectedOrder.total)}</span>
            </div>
          </div>

          {/* Customer Name */}
          {selectedOrder.customerName && (
            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-2">{t('orders.customerNameLabel')}</h3>
              <p className="text-gray-600">{selectedOrder.customerName}</p>
            </div>
          )}

          {/* Notes */}
          {selectedOrder.notes && (
            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-2">{t('orders.notesLabel')}</h3>
              <p className="text-gray-600">{selectedOrder.notes}</p>
            </div>
          )}

          {/* Timestamps */}
          <div className="border-t pt-4 text-sm text-gray-500">
            <p>
              {t('orders.created')}: {new Date(selectedOrder.createdAt).toLocaleString()}
            </p>
            {selectedOrder.updatedAt && (
              <p>
                {t('orders.updatedAt', {
                  time: new Date(selectedOrder.updatedAt).toLocaleString(),
                })}
              </p>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t bg-gray-50 space-y-2">
          {showCancelButton && (
            <Button
              variant="outline"
              className="w-full border-red-300 text-red-600 hover:bg-red-50"
              onClick={() => {
                setShowCancelConfirm(true);
              }}
            >
              <XCircle className="h-4 w-4 mr-2" />
              {t('orders.cancel')}
            </Button>
          )}
          {canProcessPayment && (
            <Button
              variant="primary"
              className="w-full"
              onClick={() => {
                setShowPaymentModal(true);
              }}
            >
              <CreditCard className="h-4 w-4 mr-2" />
              {t('orders.processPayment')}
            </Button>
          )}
          <Button variant="outline" className="w-full" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            {t('orders.printBill')}
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setSelectedOrder(null);
            }}
          >
            {t('common.close')}
          </Button>
        </div>
      </div>

      {/* Cancel Confirm Dialog */}
      {showCancelConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {t('orders.cancelConfirmTitle')}
            </h3>
            <p className="text-sm text-gray-600">
              {t('orders.cancelConfirmDesc', { number: selectedOrder.orderNumber })}
            </p>
            <textarea
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
              }}
              placeholder={t('orders.cancelReasonPlaceholder')}
              rows={2}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-red-400 resize-none"
            />
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowCancelConfirm(false);
                  setCancelReason('');
                }}
                disabled={cancelling}
              >
                {t('common.back')}
              </Button>
              <Button
                className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                onClick={handleCancel}
                disabled={cancelling}
              >
                {cancelling ? '...' : t('orders.cancel')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden receipt for printing */}
      <OrderReceipt
        ref={receiptRef}
        order={selectedOrder}
        restaurant={currentRestaurant}
        tableNumber={tableNumber}
      />

      {/* Payment Modal */}
      {showPaymentModal && (
        <PaymentModal
          order={selectedOrder}
          onClose={() => {
            setShowPaymentModal(false);
          }}
          onSuccess={() => {
            setShowPaymentModal(false);
            void fetchOrderById(selectedOrder.id);
          }}
        />
      )}
    </div>
  );
}
