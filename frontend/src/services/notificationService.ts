import { fetcher, patcher, poster, deleter } from '@/services/api';
import type { NotificationListResponse, UnreadCountResponse } from '@/types';

interface ListParams {
  restaurantId: string;
  type?: string;
  isRead?: boolean;
  limit?: number;
  offset?: number;
}

export const notificationService = {
  list: async (params: ListParams): Promise<NotificationListResponse> => {
    const query = new URLSearchParams();
    query.set('restaurant_id', params.restaurantId);
    if (params.type) {
      query.set('type', params.type);
    }
    if (params.isRead !== undefined) {
      query.set('is_read', String(params.isRead));
    }
    if (params.limit) {
      query.set('limit', String(params.limit));
    }
    if (params.offset) {
      query.set('offset', String(params.offset));
    }

    return fetcher<NotificationListResponse>(`/notifications?${query.toString()}`);
  },

  getUnreadCount: async (restaurantId: string): Promise<number> => {
    const data = await fetcher<UnreadCountResponse>(
      `/notifications/unread-count?restaurant_id=${restaurantId}`
    );
    return data.count;
  },

  markRead: async (id: string): Promise<void> => {
    await patcher(`/notifications/${id}/read`);
  },

  markAllRead: async (restaurantId: string): Promise<void> => {
    await poster(`/notifications/mark-all-read?restaurant_id=${restaurantId}`);
  },

  delete: async (id: string): Promise<void> => {
    await deleter(`/notifications/${id}`);
  },
};
