import api from './api';
import type { Order, OrderItem, OrderStatus, PaymentStatus, OrderItemStatus } from '@/types';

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

export type OrderTypeFilter = 'dine_in' | 'takeout' | 'delivery';

interface OrderListParams {
  restaurant_id: string;
  status?: OrderStatus;
  payment_status?: PaymentStatus;
  type?: OrderTypeFilter;
  table_id?: string;
  date_from?: string;
  date_to?: string;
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

/**
 * Normalize a status string to UPPERCASE to match frontend types.
 * Backend returns lowercase ("pending"), frontend expects UPPERCASE ("PENDING").
 */
function normalizeStatus<T extends string>(status: string | undefined | null): T {
  return (status ?? '').toUpperCase() as T;
}

/**
 * Convert frontend UPPERCASE status to lowercase for the backend.
 * Backend DB CHECK constraint expects lowercase values.
 */
function toLowerStatus(status: string): string {
  return status.toLowerCase();
}

function pick(obj: unknown, key: string, ...fallbacks: string[]): unknown {
  const o = obj as Record<string, unknown>;
  if (o[key] !== undefined) {
    return o[key];
  }
  for (const fb of fallbacks) {
    if (o[fb] !== undefined) {
      return o[fb];
    }
  }
  return undefined;
}

/**
 * Map a raw order from the API response to the frontend Order type.
 * Handles both camelCase and snake_case field names from the backend.
 * Normalizes status values from lowercase to UPPERCASE.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapOrder(raw: any): Order {
  /* eslint-disable @typescript-eslint/no-unsafe-member-access */
  return {
    id: raw.id as string,
    orderNumber: (pick(raw, 'orderNumber', 'order_number') ?? '') as string,
    restaurantId: (pick(raw, 'restaurantId', 'restaurant_id') ?? '') as string,
    tableId: pick(raw, 'tableId', 'table_id') as string | undefined,
    customerId: pick(raw, 'customerId', 'customer_id') as string | undefined,
    status: normalizeStatus<OrderStatus>(raw.status as string),
    type: normalizeStatus<Order['type']>(raw.type as string),
    items: mapOrderItems(raw.items),
    subtotal: (raw.subtotal ?? 0) as number,
    tax: (raw.tax ?? 0) as number,
    serviceCharge: (pick(raw, 'serviceCharge', 'service_charge') ?? 0) as number,
    tip: (raw.tip ?? 0) as number,
    total: (raw.total ?? 0) as number,
    paymentStatus: normalizeStatus((pick(raw, 'paymentStatus', 'payment_status') ?? '') as string),
    paymentMethod: pick(raw, 'paymentMethod', 'payment_method')
      ? normalizeStatus<Order['paymentMethod'] & string>(
          (pick(raw, 'paymentMethod', 'payment_method') ?? '') as string
        )
      : undefined,
    notes: raw.notes as string | undefined,
    customerName: pick(raw, 'customerName', 'customer_name') as string | undefined,
    createdAt: (pick(raw, 'createdAt', 'created_at') ?? '') as string,
    updatedAt: (pick(raw, 'updatedAt', 'updated_at') ?? '') as string,
    completedAt: pick(raw, 'completedAt', 'completed_at') as string | undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapOrderItems(items: any): OrderItem[] {
  /* eslint-disable @typescript-eslint/no-unsafe-member-access */
  if (!items || !Array.isArray(items)) {
    return [];
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return items.map((item: any) => ({
    id: item.id as string,
    orderId: (pick(item, 'orderId', 'order_id') ?? '') as string,
    menuItemId: (pick(item, 'menuItemId', 'menu_item_id') ?? '') as string,
    menuItemName: (pick(item, 'menuItemName', 'menu_item_name') ?? '') as string,
    variantId: pick(item, 'variantId', 'variant_id') as string | undefined,
    variantName: pick(item, 'variantName', 'variant_name') as string | undefined,
    quantity: (item.quantity ?? 0) as number,
    unitPrice: (pick(item, 'unitPrice', 'unit_price') ?? 0) as number,
    totalPrice: (pick(item, 'totalPrice', 'total_price') ?? 0) as number,
    status: normalizeStatus<OrderItemStatus>(item.status as string),
    notes: item.notes as string | undefined,
    options: (item.options ?? []) as OrderItem['options'],
  }));
}

export const orderService = {
  /**
   * Create a new order.
   * Pass the visitToken returned from the QR-scan endpoint so the backend can
   * verify that the customer is still present at the table.
   */
  async create(data: CreateOrderRequest, visitToken?: string): Promise<Order> {
    const headers: Record<string, string> = {};
    if (visitToken) {
      headers['X-Visit-Token'] = visitToken;
    }
    const response = await api.post<OrderResponse>('/orders', data, { headers });
    return mapOrder(response.data.order);
  },
  /**
   * List orders for a restaurant
   */
  async list(params: OrderListParams): Promise<OrderListResponse> {
    // Send status/payment_status as lowercase; type is already lowercase (dine_in, takeout, delivery)
    const apiParams: Record<string, string | number | undefined> = {
      restaurant_id: params.restaurant_id,
      limit: params.limit,
      offset: params.offset,
      status: params.status ? toLowerStatus(params.status) : undefined,
      payment_status: params.payment_status ? toLowerStatus(params.payment_status) : undefined,
      type: params.type,
      table_id: params.table_id,
      date_from: params.date_from,
      date_to: params.date_to,
    };
    const response = await api.get<OrderListResponse>('/orders', { params: apiParams });
    const data = response.data;
    return {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      orders: (data.orders ?? []).map(mapOrder),
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      total: data.total ?? 0,
    };
  },

  /**
   * Get active orders for a restaurant
   */
  async getActive(restaurantId: string): Promise<Order[]> {
    const response = await api.get<{ orders: Order[] }>('/orders/active', {
      params: { restaurant_id: restaurantId },
    });
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return (response.data.orders ?? []).map(mapOrder);
  },

  /**
   * Get order by ID
   */
  async getById(orderId: string): Promise<Order> {
    const response = await api.get<OrderResponse>(`/orders/${orderId}`);
    return mapOrder(response.data.order);
  },

  /**
   * Update order status
   */
  async updateStatus(orderId: string, status: OrderStatus): Promise<MessageResponse> {
    // Send lowercase status to match backend DB CHECK constraint
    const response = await api.patch<MessageResponse>(`/orders/${orderId}/status`, {
      status: toLowerStatus(status),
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
      status: toLowerStatus(status),
      method: method ? method.toLowerCase() : undefined,
    });
    return response.data;
  },

  /**
   * Cancel an order with an optional reason.
   * Staff can cancel any active order; customers only pending ones.
   */
  async cancelWithReason(orderId: string, reason?: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(`/orders/${orderId}/cancel`, {
      reason: reason ?? '',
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
    const response = await api.patch<MessageResponse>(`/orders/${orderId}/items/${itemId}/status`, {
      status: toLowerStatus(status),
    });
    return response.data;
  },

  /**
   * Get pending bill requests for a restaurant
   */
  async getPendingBillRequests(restaurantId: string): Promise<BillRequestResponse[]> {
    const response = await api.get<{ data: BillRequestResponse[] }>(
      '/orders/pending-bill-requests',
      {
        params: { restaurant_id: restaurantId },
      }
    );
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.data ?? [];
  },

  /**
   * Acknowledge a bill request
   */
  async acknowledgeBillRequest(orderId: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(`/orders/${orderId}/acknowledge-bill`);
    return response.data;
  },

  /**
   * Process payment for an order
   */
  async processPayment(
    orderId: string,
    data: { paymentMethod: string; paymentAmount: number }
  ): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(`/orders/${orderId}/process-payment`, data);
    return response.data;
  },

  /**
   * Get tables pending cleaning for a restaurant
   */
  async getPendingCleaningTables(restaurantId: string): Promise<CleaningRequestResponse[]> {
    const response = await api.get<{ data: CleaningRequestResponse[] }>(
      '/orders/pending-cleaning',
      { params: { restaurant_id: restaurantId } }
    );
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.data ?? [];
  },
};

export interface BillRequestResponse {
  orderId: string;
  orderNumber: string;
  tableNumber: string;
  tableId?: string;
  totalAmount: number;
  requestedAt: string;
  elapsedMinutes: number;
}

export interface CleaningRequestResponse {
  tableId: string;
  tableNumber: string;
  location: string;
  orderId: string;
  orderTotal: number;
  completedAt: string;
  elapsedMinutes: number;
}

export default orderService;
