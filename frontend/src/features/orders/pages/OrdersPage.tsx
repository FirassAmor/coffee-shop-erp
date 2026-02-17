import { useEffect, useState, useCallback } from 'react';
import { Clock, CheckCircle, AlertCircle, Loader2, RefreshCw, ShoppingCart, X, Eye, Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useRestaurantStore } from '@/store/restaurantStore';
import { orderService } from '@/services/orderService';
import { CreateOrderModal } from '../components/CreateOrderModal';
import type { Order, OrderStatus } from '@/types';

type FilterStatus = 'all' | 'active' | 'completed';

const defaultStatus = { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', icon: Clock };

const statusConfig: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  PENDING: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  CONFIRMED: { label: 'Confirmed', color: 'bg-blue-100 text-blue-800', icon: Clock },
  PREPARING: { label: 'Preparing', color: 'bg-purple-100 text-purple-800', icon: Clock },
  READY: { label: 'Ready', color: 'bg-green-100 text-green-800', icon: CheckCircle },
  SERVED: { label: 'Served', color: 'bg-gray-100 text-gray-600', icon: CheckCircle },
  COMPLETED: { label: 'Completed', color: 'bg-gray-100 text-gray-600', icon: CheckCircle },
  CANCELLED: { label: 'Cancelled', color: 'bg-red-100 text-red-800', icon: AlertCircle },
};

function getStatusConfig(status: string) {
  return statusConfig[status] ?? defaultStatus;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount / 100);
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [updatingOrders, setUpdatingOrders] = useState<Set<string>>(new Set());
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { currentRestaurant } = useRestaurantStore();

  const fetchOrders = useCallback(async () => {
    if (!currentRestaurant?.id) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await orderService.list({
        restaurant_id: currentRestaurant.id,
        limit: 50,
      });
      setOrders(response.orders || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch orders';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [currentRestaurant?.id]);

  useEffect(() => {
    fetchOrders();

    // Refresh every 15 seconds
    const interval = setInterval(fetchOrders, 15000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    setUpdatingOrders((prev) => new Set(prev).add(orderId));

    try {
      await orderService.updateStatus(orderId, newStatus);

      // Update local state
      setOrders((prevOrders) =>
        prevOrders.map((order) =>
          order.id === orderId ? { ...order, status: newStatus } : order
        )
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update order';
      setError(message);
    } finally {
      setUpdatingOrders((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    }
  };

  // Filter orders based on selected filter
  const filteredOrders = orders.filter((order) => {
    if (filter === 'all') return true;
    if (filter === 'active') {
      return !['COMPLETED', 'CANCELLED'].includes(order.status);
    }
    if (filter === 'completed') {
      return order.status === 'COMPLETED';
    }
    return true;
  });

  const activeCount = orders.filter(
    (o) => !['COMPLETED', 'CANCELLED'].includes(o.status)
  ).length;

  if (!currentRestaurant) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">Please select a restaurant first</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
          <p className="mt-1 text-gray-500">Manage and track customer orders</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => { setShowCreateModal(true); }}
            className="bg-amber-600 hover:bg-amber-700 text-white"
            leftIcon={<Plus className="w-4 h-4" />}
          >
            New Order
          </Button>
          <Button
            variant={filter === 'all' ? 'primary' : 'outline'}
            onClick={() => setFilter('all')}
          >
            All Orders
          </Button>
          <Button
            variant={filter === 'active' ? 'primary' : 'outline'}
            onClick={() => setFilter('active')}
          >
            Active ({activeCount})
          </Button>
          <Button
            variant={filter === 'completed' ? 'primary' : 'outline'}
            onClick={() => setFilter('completed')}
          >
            Completed
          </Button>
          <Button variant="outline" onClick={fetchOrders} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-center gap-2 text-red-700">
          <AlertCircle className="h-5 w-5" />
          {error}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setError(null)}
            className="ml-auto text-red-700"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Loading state */}
      {isLoading && orders.length === 0 && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && filteredOrders.length === 0 && (
        <Card className="py-12 text-center">
          <ShoppingCart className="h-16 w-16 mx-auto text-gray-300 mb-4" />
          <p className="text-xl font-medium text-gray-600">No orders found</p>
          <p className="text-gray-500 mt-1">
            {filter === 'all'
              ? 'Orders will appear here when customers place them'
              : `No ${filter} orders at the moment`}
          </p>
        </Card>
      )}

      {/* Orders Grid */}
      {filteredOrders.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map((order) => {
            const status = getStatusConfig(order.status);
            const StatusIcon = status.icon;
            const isUpdating = updatingOrders.has(order.id);

            return (
              <Card key={order.id} className="hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="font-mono font-bold text-gray-900">#{order.orderNumber}</p>
                    {order.tableId && <p className="text-sm text-gray-500">Table Order</p>}
                    <p className="text-xs text-gray-400">{order.type}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${status.color}`}
                  >
                    <StatusIcon className="h-3 w-3" />
                    {status.label}
                  </span>
                </div>
                <div className="space-y-2 text-sm text-gray-600">
                  <p>{order.items?.length || 0} items</p>
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(order.total)}</p>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setSelectedOrder(order)}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    View
                  </Button>
                  {order.status === 'PENDING' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => handleUpdateStatus(order.id, 'CONFIRMED')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm'}
                    </Button>
                  )}
                  {order.status === 'CONFIRMED' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => handleUpdateStatus(order.id, 'PREPARING')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Prepare'}
                    </Button>
                  )}
                  {order.status === 'READY' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => handleUpdateStatus(order.id, 'SERVED')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Serve'}
                    </Button>
                  )}
                  {order.status === 'SERVED' && (
                    <Button
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      onClick={() => handleUpdateStatus(order.id, 'COMPLETED')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Complete'}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Order Modal */}
      <CreateOrderModal
        open={showCreateModal}
        onClose={() => { setShowCreateModal(false); }}
        onCreated={() => { void fetchOrders(); }}
      />

      {/* Order Detail Modal */}
      {selectedOrder && (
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
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Status */}
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Status</span>
                {(() => {
                  const orderStatus = getStatusConfig(selectedOrder.status);
                  return (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${orderStatus.color}`}
                    >
                      {orderStatus.label}
                    </span>
                  );
                })()}
              </div>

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
                  <span className="font-medium">Table Order</span>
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
              {/* customerName */}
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
            <div className="p-4 border-t bg-gray-50">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setSelectedOrder(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
