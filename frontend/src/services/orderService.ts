import api from './api';
import type { Order, OrderStatus, PaymentStatus } from '@/types';

interface OrderListResponse {
  orders: Order[];
  total: number;
}

interface OrderResponse {
  order: Order;
}

interface MessageResponse {
  message: string;
}

interface OrderListParams {
  restaurant_id: string;
  status?: OrderStatus;
  payment_status?: PaymentStatus;
  limit?: number;
  offset?: number;
}

// Create order types
interface CreateOrderItemOption {
  optionId: string;
  quantity: number;
}

interface CreateOrderItem {
  menuItemId: string;
  variantId?: string;
  quantity: number;
  notes?: string;
  options?: CreateOrderItemOption[];
}

interface CreateOrderRequest {
  restaurantId: string;
  tableId?: string;
  type: 'dine_in' | 'takeout' | 'delivery';
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  items: CreateOrderItem[];
}

export const orderService = {
  /**
   * Create a new order
   */
  async create(data: CreateOrderRequest): Promise<Order> {
    const response = await api.post<OrderResponse>('/orders', data);
    return response.data.order;
  },
  /**
   * List orders for a restaurant
   */
  async list(params: OrderListParams): Promise<OrderListResponse> {
    const response = await api.get<OrderListResponse>('/orders', { params });
    return response.data;
  },

  /**
   * Get active orders for a restaurant
   */
  async getActive(restaurantId: string): Promise<Order[]> {
    const response = await api.get<{ orders: Order[] }>('/orders/active', {
      params: { restaurant_id: restaurantId },
    });
    return response.data.orders || [];
  },

  /**
   * Get order by ID
   */
  async getById(orderId: string): Promise<Order> {
    const response = await api.get<OrderResponse>(`/orders/${orderId}`);
    return response.data.order;
  },

  /**
   * Update order status
   */
  async updateStatus(orderId: string, status: OrderStatus): Promise<MessageResponse> {
    const response = await api.patch<MessageResponse>(`/orders/${orderId}/status`, {
      status,
    });
    return response.data;
  },

  /**
   * Update payment status
   */
  async updatePayment(
    orderId: string,
    status: PaymentStatus,
    method?: string
  ): Promise<MessageResponse> {
    const response = await api.patch<MessageResponse>(`/orders/${orderId}/payment`, {
      status,
      method,
    });
    return response.data;
  },

  /**
   * Cancel an order
   */
  async cancel(orderId: string): Promise<MessageResponse> {
    const response = await api.delete<MessageResponse>(`/orders/${orderId}`);
    return response.data;
  },

  /**
   * Update item status
   */
  async updateItemStatus(
    orderId: string,
    itemId: string,
    status: string
  ): Promise<MessageResponse> {
    const response = await api.patch<MessageResponse>(
      `/orders/${orderId}/items/${itemId}/status`,
      { status }
    );
    return response.data;
  },
};

export default orderService;
