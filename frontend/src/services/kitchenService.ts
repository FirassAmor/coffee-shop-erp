import api from './api';
import type { Order, OrderItem, OrderItemStatus } from '@/types';

interface KitchenOrdersResponse {
  orders: Order[];
}

interface UpdateItemStatusResponse {
  message: string;
  item?: OrderItem;
}

interface UpdateOrderStatusResponse {
  message: string;
  order?: Order;
}

export const kitchenService = {
  /**
   * Get kitchen orders for the current restaurant
   */
  async getKitchenOrders(restaurantId: string): Promise<KitchenOrdersResponse> {
    const response = await api.get<KitchenOrdersResponse>('/kitchen/orders', {
      params: { restaurant_id: restaurantId },
    });
    return response.data;
  },

  /**
   * Update the status of an order item
   */
  async updateItemStatus(
    orderId: string,
    itemId: string,
    status: OrderItemStatus
  ): Promise<UpdateItemStatusResponse> {
    const response = await api.patch<UpdateItemStatusResponse>(
      `/kitchen/orders/${orderId}/items/${itemId}/status`,
      { status }
    );
    return response.data;
  },

  /**
   * Update the status of an entire order
   */
  async updateOrderStatus(
    orderId: string,
    status: string
  ): Promise<UpdateOrderStatusResponse> {
    const response = await api.patch<UpdateOrderStatusResponse>(
      `/orders/${orderId}/status`,
      { status }
    );
    return response.data;
  },

  /**
   * Mark all items in an order as ready
   */
  async markAllItemsReady(orderId: string, items: OrderItem[]): Promise<void> {
    const promises = items
      .filter((item) => item.status !== 'READY' && item.status !== 'SERVED')
      .map((item) => this.updateItemStatus(orderId, item.id, 'READY'));
    await Promise.all(promises);
  },

  /**
   * Complete an order (mark as READY for pickup)
   */
  async completeOrder(orderId: string): Promise<UpdateOrderStatusResponse> {
    return this.updateOrderStatus(orderId, 'READY');
  },
};

export default kitchenService;
