import { useEffect, useRef, useState } from 'react';
import { X, CreditCard, Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useOrderStore } from '@/store/orderStore';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentModal } from './PaymentModal';
import { OrderReceipt } from './OrderReceipt';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount / 100);
}

export function OrderDetailModal() {
  const { selectedOrder, setSelectedOrder, fetchOrderById } = useOrderStore();
  const { tables } = useTableStore();
  const { currentRestaurant } = useRestaurantStore();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  // When modal opens, always refresh from server
  useEffect(() => {
    if (selectedOrder?.id) {
      fetchOrderById(selectedOrder.id);
    }
  }, [selectedOrder?.id, fetchOrderById]);

  if (!selectedOrder) return null;

  const canProcessPayment =
    (selectedOrder.status === 'READY' || selectedOrder.status === 'SERVED') &&
    selectedOrder.paymentStatus !== 'PAID';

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
            <h2 className="text-xl font-bold text-gray-900">
              Order #{selectedOrder.orderNumber}
            </h2>
            <p className="text-sm text-gray-500">{selectedOrder.type}</p>
          </div>
          <div className="flex items-center gap-3">
            <OrderStatusBadge status={selectedOrder.status} />
            <button
              onClick={() => setSelectedOrder(null)}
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
              <span className="text-gray-600">Customer ID</span>
              <span className="font-medium text-sm">{selectedOrder.customerId}</span>
            </div>
          )}

          {/* Table Info */}
          {selectedOrder.tableId && (
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Table</span>
              <span className="font-medium">
                Table {tables.find((t) => t.id === selectedOrder.tableId)?.tableNumber ?? '—'}
              </span>
            </div>
          )}

          {/* Order Items */}
          <div className="border-t pt-4">
            <h3 className="font-semibold text-gray-900 mb-3">Items</h3>
            <div className="space-y-3">
              {selectedOrder.items && selectedOrder.items.length > 0 ? (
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
                        <p className="text-sm text-gray-500">Note: {item.notes}</p>
                      )}
                    </div>
                    <p className="font-medium text-gray-900">
                      {formatCurrency(item.totalPrice)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No items</p>
              )}
            </div>
          </div>

          {/* Order Totals */}
          <div className="border-t pt-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal</span>
              <span>{formatCurrency(selectedOrder.subtotal)}</span>
            </div>
            {selectedOrder.tax > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">Tax</span>
                <span>{formatCurrency(selectedOrder.tax)}</span>
              </div>
            )}
            {selectedOrder.serviceCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">Service Charge</span>
                <span>{formatCurrency(selectedOrder.serviceCharge)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold pt-2 border-t">
              <span>Total</span>
              <span>{formatCurrency(selectedOrder.total)}</span>
            </div>
          </div>

          {/* Customer Name */}
          {selectedOrder.customerName && (
            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-2">Customer Name</h3>
              <p className="text-gray-600">{selectedOrder.customerName}</p>
            </div>
          )}

          {/* Notes */}
          {selectedOrder.notes && (
            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-2">Notes</h3>
              <p className="text-gray-600">{selectedOrder.notes}</p>
            </div>
          )}

          {/* Timestamps */}
          <div className="border-t pt-4 text-sm text-gray-500">
            <p>Created: {new Date(selectedOrder.createdAt).toLocaleString()}</p>
            {selectedOrder.updatedAt && (
              <p>Updated: {new Date(selectedOrder.updatedAt).toLocaleString()}</p>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t bg-gray-50 space-y-2">
          {canProcessPayment && (
            <Button
              variant="primary"
              className="w-full"
              onClick={() => setShowPaymentModal(true)}
            >
              <CreditCard className="h-4 w-4 mr-2" />
              Process Payment
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full"
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4 mr-2" />
            Print Bill
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setSelectedOrder(null)}
          >
            Close
          </Button>
        </div>
      </div>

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
          onClose={() => setShowPaymentModal(false)}
          onSuccess={() => {
            setShowPaymentModal(false);
            fetchOrderById(selectedOrder.id);
          }}
        />
      )}
    </div>
  );
}
