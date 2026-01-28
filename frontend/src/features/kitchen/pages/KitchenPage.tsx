import { useEffect, useState, useCallback } from 'react';
import { Clock, ChefHat, CheckCircle, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useRestaurantStore } from '@/store/restaurantStore';
import { kitchenService } from '@/services/kitchenService';
import type { Order, OrderItemStatus } from '@/types';

const itemStatusConfig: Record<
  OrderItemStatus,
  { label: string; color: string; nextStatus: OrderItemStatus | null; action: string }
> = {
  PENDING: {
    label: 'Pending',
    color: 'bg-yellow-100 text-yellow-800',
    nextStatus: 'PREPARING',
    action: 'Start',
  },
  PREPARING: {
    label: 'Preparing',
    color: 'bg-blue-100 text-blue-800',
    nextStatus: 'READY',
    action: 'Ready',
  },
  READY: {
    label: 'Ready',
    color: 'bg-green-100 text-green-800',
    nextStatus: 'SERVED',
    action: 'Served',
  },
  SERVED: {
    label: 'Served',
    color: 'bg-gray-100 text-gray-800',
    nextStatus: null,
    action: '',
  },
  CANCELLED: {
    label: 'Cancelled',
    color: 'bg-red-100 text-red-800',
    nextStatus: null,
    action: '',
  },
};

function getTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins === 1) return '1 min ago';
  if (diffMins < 60) return `${diffMins} mins ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours === 1) return '1 hour ago';
  return `${diffHours} hours ago`;
}

export default function KitchenPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingItems, setUpdatingItems] = useState<Set<string>>(new Set());
  const [updatingOrders, setUpdatingOrders] = useState<Set<string>>(new Set());

  const { currentRestaurant } = useRestaurantStore();

  const fetchOrders = useCallback(async () => {
    if (!currentRestaurant?.id) return;

    try {
      setError(null);
      const response = await kitchenService.getKitchenOrders(currentRestaurant.id);
      setOrders(response.orders || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch kitchen orders';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [currentRestaurant?.id]);

  // Fetch orders on mount and set up polling
  useEffect(() => {
    fetchOrders();

    // Poll for updates every 10 seconds
    const interval = setInterval(fetchOrders, 10000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleUpdateItemStatus = async (
    orderId: string,
    itemId: string,
    currentStatus: OrderItemStatus
  ) => {
    const config = itemStatusConfig[currentStatus];
    if (!config.nextStatus) return;

    const key = `${orderId}-${itemId}`;
    setUpdatingItems((prev) => new Set(prev).add(key));

    try {
      await kitchenService.updateItemStatus(orderId, itemId, config.nextStatus);

      // Update local state
      setOrders((prevOrders) =>
        prevOrders.map((order) => {
          if (order.id !== orderId) return order;
          return {
            ...order,
            items: order.items.map((item) =>
              item.id === itemId ? { ...item, status: config.nextStatus! } : item
            ),
          };
        })
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update item status';
      setError(message);
    } finally {
      setUpdatingItems((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const handleMarkAllReady = async (order: Order) => {
    setUpdatingOrders((prev) => new Set(prev).add(order.id));

    try {
      const itemsToUpdate = order.items.filter(
        (item) => item.status !== 'READY' && item.status !== 'SERVED' && item.status !== 'CANCELLED'
      );

      // Update all items to READY
      await Promise.all(
        itemsToUpdate.map((item) => kitchenService.updateItemStatus(order.id, item.id, 'READY'))
      );

      // Update local state
      setOrders((prevOrders) =>
        prevOrders.map((o) => {
          if (o.id !== order.id) return o;
          return {
            ...o,
            items: o.items.map((item) =>
              item.status !== 'SERVED' && item.status !== 'CANCELLED'
                ? { ...item, status: 'READY' as OrderItemStatus }
                : item
            ),
          };
        })
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to mark items as ready';
      setError(message);
    } finally {
      setUpdatingOrders((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  const handleCompleteOrder = async (order: Order) => {
    setUpdatingOrders((prev) => new Set(prev).add(order.id));

    try {
      await kitchenService.completeOrder(order.id);

      // Remove the completed order from the list
      setOrders((prevOrders) => prevOrders.filter((o) => o.id !== order.id));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to complete order';
      setError(message);
    } finally {
      setUpdatingOrders((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  // Check if all items are ready or served
  const areAllItemsReady = (order: Order) => {
    return order.items.every(
      (item) => item.status === 'READY' || item.status === 'SERVED' || item.status === 'CANCELLED'
    );
  };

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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-100 rounded-lg">
            <ChefHat className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Kitchen Display</h1>
            <p className="text-gray-500">Real-time order management</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={fetchOrders} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Live
          </div>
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

      {/* Kitchen Orders Grid */}
      {!isLoading && orders.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {orders.map((order) => {
            const isUpdatingOrder = updatingOrders.has(order.id);

            return (
              <Card key={order.id} className="border-l-4 border-l-primary-500">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="font-mono font-bold text-lg text-gray-900">
                      #{order.orderNumber.slice(-4)}
                    </p>
                    {order.tableId && (
                      <p className="text-sm text-gray-500">Table Order</p>
                    )}
                    <p className="text-xs text-gray-400">{order.type}</p>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-gray-500">
                    <Clock className="h-4 w-4" />
                    {getTimeAgo(order.createdAt)}
                  </div>
                </div>

                <div className="space-y-3">
                  {order.items.map((item) => {
                    const status = itemStatusConfig[item.status] || itemStatusConfig.PENDING;
                    const itemKey = `${order.id}-${item.id}`;
                    const isUpdating = updatingItems.has(itemKey);

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-primary-600">{item.quantity}x</span>
                          <div>
                            <span className="font-medium text-gray-900">{item.menuItemName}</span>
                            {item.variantName && (
                              <span className="text-sm text-gray-500 ml-1">
                                ({item.variantName})
                              </span>
                            )}
                            {item.notes && (
                              <p className="text-xs text-gray-500 mt-1">Note: {item.notes}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}
                          >
                            {status.label}
                          </span>
                          {status.nextStatus && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                handleUpdateItemStatus(order.id, item.id, item.status)
                              }
                              disabled={isUpdating || isUpdatingOrder}
                            >
                              {isUpdating ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : item.status === 'READY' ? (
                                <CheckCircle className="h-4 w-4 text-green-600" />
                              ) : (
                                status.action
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {order.notes && (
                  <div className="mt-3 p-2 bg-yellow-50 rounded text-sm text-yellow-800">
                    <strong>Order Note:</strong> {order.notes}
                  </div>
                )}

                <div className="mt-4 pt-4 border-t flex gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => handleMarkAllReady(order)}
                    disabled={isUpdatingOrder || areAllItemsReady(order)}
                  >
                    {isUpdatingOrder ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'All Ready'
                    )}
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={() => handleCompleteOrder(order)}
                    disabled={isUpdatingOrder || !areAllItemsReady(order)}
                  >
                    {isUpdatingOrder ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'Complete Order'
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && orders.length === 0 && (
        <Card className="py-12 text-center">
          <ChefHat className="h-16 w-16 mx-auto text-gray-300 mb-4" />
          <p className="text-xl font-medium text-gray-600">No active orders</p>
          <p className="text-gray-500 mt-1">New orders will appear here automatically</p>
        </Card>
      )}
    </div>
  );
}
