import api from './api';
import type { Table, MenuItem, MenuCategory } from '@/types';

// Response types
interface TableResponse {
  table: Table;
  /** Returned only from the QR-scan endpoint. Store in session (not localStorage). */
  visitToken?: string;
}

interface TableSessionResponse {
  session: {
    id: string;
    tableId: string;
    customerName?: string;
    partySize: number;
    startedAt: string;
    endedAt?: string;
  } | null;
}

interface ClaimTableResponse {
  table: Table;
  session: {
    id: string;
    tableId: string;
    customerName?: string;
    partySize: number;
    startedAt: string;
  };
}

interface WaiterRequestResponse {
  request: {
    id: string;
    tableId: string;
    restaurantId: string;
    type: string;
    status: string;
    notes?: string;
    requestedAt: string;
    acknowledgedAt?: string;
    completedAt?: string;
  };
}

interface PublicMenuResponse {
  categories: (MenuCategory & { items: MenuItem[] })[];
}

// Request types
interface ClaimTableRequest {
  customerName?: string;
  partySize?: number;
}

interface RequestWaiterRequest {
  type?: 'assistance' | 'bill' | 'order' | 'other';
  notes?: string;
}

export const publicService = {
  // Get table by QR code — also creates a visit session and returns its token.
  async getTableByQRCode(qrCode: string): Promise<TableResponse> {
    const response = await api.get<TableResponse>(`/tables/qr/${qrCode}`);
    return response.data;
  },

  // Get public menu for a restaurant
  async getPublicMenu(slug: string): Promise<PublicMenuResponse> {
    /* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
    const response = await api.get(`/public/restaurants/${slug}/menu`);
    const data = response.data;
    // Map backend field names (snake_case) to frontend types (camelCase)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const categories = (data.categories ?? []).map((cat: any) => ({
      ...cat,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      items: (cat.items ?? []).map((item: any) => ({
        ...item,
        categoryId: item.category_id ?? item.categoryId,
        imageUrl: item.image ?? item.imageUrl,
        displayOrder: item.sort_order ?? item.displayOrder ?? 0,
        isActive: item.is_available ?? item.isActive ?? true,
        isAvailable: item.is_available ?? item.isAvailable ?? true,
        preparationTime: item.prep_time ?? item.preparationTime ?? 0,
        createdAt: item.created_at ?? item.createdAt ?? '',
        updatedAt: item.updated_at ?? item.updatedAt ?? '',
      })),
    }));
    return { categories } as PublicMenuResponse;
    /* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
  },

  // Claim a table (start a session)
  async claimTable(tableId: string, data?: ClaimTableRequest): Promise<ClaimTableResponse> {
    const response = await api.post<ClaimTableResponse>(
      `/public/tables/${tableId}/claim`,
      data ?? {}
    );
    return response.data;
  },

  // Get current session for a table
  async getTableSession(tableId: string): Promise<TableSessionResponse> {
    const response = await api.get<TableSessionResponse>(`/public/tables/${tableId}/session`);
    return response.data;
  },

  // Request a waiter
  async requestWaiter(
    tableId: string,
    data?: RequestWaiterRequest
  ): Promise<WaiterRequestResponse> {
    const response = await api.post<WaiterRequestResponse>(
      `/public/tables/${tableId}/request-waiter`,
      data ?? {}
    );
    return response.data;
  },

  // Get waiter request status
  async getWaiterRequestStatus(tableId: string): Promise<WaiterRequestResponse | null> {
    const response = await api.get<{ request: WaiterRequestResponse['request'] | null }>(
      `/public/tables/${tableId}/waiter-request`
    );
    if (!response.data.request) {
      return null;
    }
    return { request: response.data.request };
  },

  // Cancel a waiter request
  async cancelWaiterRequest(tableId: string): Promise<void> {
    await api.delete(`/public/tables/${tableId}/waiter-request`);
  },

  // Request bill for an order (public, no auth required)
  async requestBill(orderId: string): Promise<{ message: string }> {
    const response = await api.post<{ message: string }>(`/orders/${orderId}/request-bill`);
    return response.data;
  },

  // Get order status (public, no auth required)
  async getOrderStatus(orderId: string): Promise<{ status: string }> {
    const response = await api.get<{ status: string }>(`/orders/${orderId}/status`);
    return response.data;
  },

  // Get bill status for an order (public, no auth required)
  async getBillStatus(orderId: string): Promise<{
    billRequested: boolean;
    billAcknowledged: boolean;
    billAcknowledgedAt?: string;
  }> {
    const response = await api.get<{
      billRequested: boolean;
      billAcknowledged: boolean;
      billAcknowledgedAt?: string;
    }>(`/orders/${orderId}/bill-status`);
    return response.data;
  },

  // Cancel an order (public, no auth — only works for pending orders)
  async cancelOrder(orderId: string, reason?: string): Promise<{ message: string }> {
    const response = await api.post<{ message: string }>(`/orders/${orderId}/cancel`, {
      reason: reason ?? '',
    });
    return response.data;
  },
};

export default publicService;
