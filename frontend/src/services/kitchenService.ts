import api from './api';
import type { Order, OrderItem, OrderItemStatus } from '@/types';
import { mapOrder } from './orderService';

// --- Response types ---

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

export interface KitchenStation {
  id: string;
  restaurantId: string;
  name: string;
  displayOrder: number;
  color: string;
  isActive: boolean;
  categoryIds: string[];
  createdAt: string;
  updatedAt: string;
}

interface KitchenStationsResponse {
  stations: KitchenStation[];
}

interface MessageResponse {
  message: string;
}

// --- Service ---

export const kitchenService = {
  // --- Orders ---

  async getKitchenOrders(restaurantId: string, stationId?: string): Promise<KitchenOrdersResponse> {
    const params: { restaurant_id: string; station_id?: string } = { restaurant_id: restaurantId };
    if (stationId) {
      params.station_id = stationId;
    }
    const response = await api.get<KitchenOrdersResponse>('/kitchen/orders', { params });
    const data = response.data;
    return {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      orders: (data.orders ?? []).map(mapOrder),
    };
  },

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

  async startPreparing(orderId: string, itemId: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(
      `/kitchen/orders/${orderId}/items/${itemId}/start`
    );
    return response.data;
  },

  async markItemReady(orderId: string, itemId: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(
      `/kitchen/orders/${orderId}/items/${itemId}/ready`
    );
    return response.data;
  },

  async markItemServed(orderId: string, itemId: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(
      `/kitchen/orders/${orderId}/items/${itemId}/served`
    );
    return response.data;
  },

  async completeOrder(orderId: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(`/kitchen/orders/${orderId}/complete`);
    return response.data;
  },

  async updateOrderStatus(orderId: string, status: string): Promise<UpdateOrderStatusResponse> {
    const response = await api.patch<UpdateOrderStatusResponse>(`/orders/${orderId}/status`, {
      status,
    });
    return response.data;
  },

  async markAllItemsReady(orderId: string, items: OrderItem[]): Promise<void> {
    const promises = items
      .filter((item) => item.status !== 'READY' && item.status !== 'SERVED')
      .map((item) => this.markItemReady(orderId, item.id));
    await Promise.all(promises);
  },

  // --- Stations ---

  async getStations(restaurantId: string): Promise<KitchenStationsResponse> {
    const response = await api.get<KitchenStationsResponse>('/kitchen/stations', {
      params: { restaurant_id: restaurantId },
    });
    return response.data;
  },

  async createStation(
    restaurantId: string,
    data: { name: string; displayOrder?: number; color?: string; categoryIds?: string[] }
  ): Promise<KitchenStation> {
    const response = await api.post<KitchenStation>('/kitchen/stations', data, {
      params: { restaurant_id: restaurantId },
    });
    return response.data;
  },

  async updateStation(
    id: string,
    data: {
      name?: string;
      displayOrder?: number;
      color?: string;
      isActive?: boolean;
      categoryIds?: string[];
    }
  ): Promise<KitchenStation> {
    const response = await api.put<KitchenStation>(`/kitchen/stations/${id}`, data);
    return response.data;
  },

  async deleteStation(id: string): Promise<MessageResponse> {
    const response = await api.delete<MessageResponse>(`/kitchen/stations/${id}`);
    return response.data;
  },
};

export default kitchenService;
