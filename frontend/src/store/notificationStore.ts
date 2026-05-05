import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { orderService } from '@/services/orderService';
import { notificationService } from '@/services/notificationService';
import { tableService } from '@/services/tableService';
import type { BillRequestResponse, CleaningRequestResponse } from '@/services/orderService';
import type { WaiterRequestResponse } from '@/services/tableService';
import type { Notification } from '@/types';

interface NotificationState {
  // Persistent notifications from API
  notifications: Notification[];
  unreadCount: number;
  total: number;
  loading: boolean;

  // Legacy polling-based alerts (kept for backward compat)
  billRequests: BillRequestResponse[];
  cleaningRequests: CleaningRequestResponse[];
  waiterRequests: WaiterRequestResponse[];
  pollingActive: boolean;

  // Actions — persistent notifications
  fetchNotifications: (restaurantId: string) => Promise<void>;
  fetchUnreadCount: (restaurantId: string) => Promise<void>;
  refreshNotifications: () => Promise<void>;
  addNotification: (notification: Notification) => void;
  markRead: (id: string) => Promise<void>;
  markAllRead: (restaurantId: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;

  // Actions — legacy polling
  fetchBillRequests: (restaurantId: string) => Promise<void>;
  fetchCleaningRequests: (restaurantId: string) => Promise<void>;
  fetchWaiterRequests: (restaurantId: string) => Promise<void>;
  removeCleaningRequest: (tableId: string) => void;
  acknowledgeBillRequest: (orderId: string) => Promise<void>;
  acknowledgeWaiterRequest: (id: string) => Promise<void>;
  refreshBillRequests: () => void;
  refreshCleaningRequests: () => void;
  refreshWaiterRequests: () => void;
  startPolling: (restaurantId: string, intervalMs?: number) => void;
  stopPolling: () => void;
}

let pollingInterval: ReturnType<typeof setInterval> | null = null;
let pollingRestaurantId: string | null = null;

export const useNotificationStore = create<NotificationState>()(
  devtools(
    (set, get) => ({
      notifications: [],
      unreadCount: 0,
      total: 0,
      loading: false,

      billRequests: [],
      cleaningRequests: [],
      waiterRequests: [],
      pollingActive: false,

      // ========== Persistent notification actions ==========

      fetchNotifications: async (restaurantId: string) => {
        try {
          set({ loading: true });
          const data = await notificationService.list({
            restaurantId,
            limit: 50,
          });
          set({
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            notifications: data.notifications ?? [],
            total: data.total,
            loading: false,
          });
        } catch (error) {
          console.error('Failed to fetch notifications:', error);
          set({ loading: false });
        }
      },

      fetchUnreadCount: async (restaurantId: string) => {
        try {
          const count = await notificationService.getUnreadCount(restaurantId);
          set({ unreadCount: count });
        } catch (error) {
          console.error('Failed to fetch unread count:', error);
        }
      },

      refreshNotifications: async () => {
        if (pollingRestaurantId) {
          await get().fetchNotifications(pollingRestaurantId);
          await get().fetchUnreadCount(pollingRestaurantId);
        }
      },

      addNotification: (notification: Notification) => {
        set((state) => {
          if (state.notifications.some((n) => n.id === notification.id)) {
            return {};
          }
          return {
            notifications: [notification, ...state.notifications],
            unreadCount: state.unreadCount + 1,
          };
        });
      },

      markRead: async (id: string) => {
        // Optimistic update
        const prev = get().notifications;
        const prevCount = get().unreadCount;
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
          ),
          unreadCount: Math.max(0, state.unreadCount - 1),
        }));

        try {
          await notificationService.markRead(id);
        } catch {
          // Rollback
          set({ notifications: prev, unreadCount: prevCount });
        }
      },

      markAllRead: async (restaurantId: string) => {
        const prev = get().notifications;
        const prevCount = get().unreadCount;
        set((state) => ({
          notifications: state.notifications.map((n) => ({
            ...n,
            isRead: true,
            readAt: n.readAt ?? new Date().toISOString(),
          })),
          unreadCount: 0,
        }));

        try {
          await notificationService.markAllRead(restaurantId);
        } catch {
          set({ notifications: prev, unreadCount: prevCount });
        }
      },

      deleteNotification: async (id: string) => {
        const prev = get().notifications;
        const wasUnread = prev.find((n) => n.id === id && !n.isRead);
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
          unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
        }));

        try {
          await notificationService.delete(id);
        } catch {
          set({ notifications: prev, unreadCount: get().unreadCount + (wasUnread ? 1 : 0) });
        }
      },

      // ========== Legacy polling actions (backward compat) ==========

      fetchBillRequests: async (restaurantId: string) => {
        try {
          const requests = await orderService.getPendingBillRequests(restaurantId);
          set({ billRequests: requests, loading: false });
        } catch (error) {
          console.error('Failed to fetch bill requests:', error);
          set({ loading: false });
        }
      },

      fetchCleaningRequests: async (restaurantId: string) => {
        try {
          const requests = await orderService.getPendingCleaningTables(restaurantId);
          set({ cleaningRequests: requests });
        } catch (error) {
          console.error('Failed to fetch cleaning requests:', error);
        }
      },

      removeCleaningRequest: (tableId: string) => {
        set((state) => ({
          cleaningRequests: state.cleaningRequests.filter((r) => r.tableId !== tableId),
        }));
      },

      fetchWaiterRequests: async (restaurantId: string) => {
        try {
          const requests = await tableService.listWaiterRequests(restaurantId, 'pending');
          set({ waiterRequests: requests });
        } catch (error) {
          console.error('Failed to fetch waiter requests:', error);
        }
      },

      acknowledgeBillRequest: async (orderId: string) => {
        const previous = get().billRequests;
        set((state) => ({
          billRequests: state.billRequests.filter((r) => r.orderId !== orderId),
        }));

        try {
          await orderService.acknowledgeBillRequest(orderId);
        } catch (error) {
          set({ billRequests: previous });
          throw error;
        }
      },

      acknowledgeWaiterRequest: async (id: string) => {
        const previous = get().waiterRequests;
        set((state) => ({
          waiterRequests: state.waiterRequests.filter((r) => r.id !== id),
        }));

        try {
          await tableService.acknowledgeWaiterRequest(id);
        } catch (error) {
          set({ waiterRequests: previous });
          throw error;
        }
      },

      refreshBillRequests: () => {
        if (pollingRestaurantId) {
          void get().fetchBillRequests(pollingRestaurantId);
        }
      },

      refreshCleaningRequests: () => {
        if (pollingRestaurantId) {
          void get().fetchCleaningRequests(pollingRestaurantId);
        }
      },

      refreshWaiterRequests: () => {
        if (pollingRestaurantId) {
          void get().fetchWaiterRequests(pollingRestaurantId);
        }
      },

      startPolling: (restaurantId: string, intervalMs = 30000) => {
        get().stopPolling();
        pollingRestaurantId = restaurantId;

        set({ loading: true });
        void get().fetchNotifications(restaurantId);
        void get().fetchUnreadCount(restaurantId);
        void get().fetchBillRequests(restaurantId);
        void get().fetchCleaningRequests(restaurantId);
        void get().fetchWaiterRequests(restaurantId);

        pollingInterval = setInterval(() => {
          if (pollingRestaurantId) {
            void get().fetchNotifications(pollingRestaurantId);
            void get().fetchUnreadCount(pollingRestaurantId);
            void get().fetchBillRequests(pollingRestaurantId);
            void get().fetchCleaningRequests(pollingRestaurantId);
            void get().fetchWaiterRequests(pollingRestaurantId);
          }
        }, intervalMs);

        set({ pollingActive: true });
      },

      stopPolling: () => {
        if (pollingInterval) {
          clearInterval(pollingInterval);
          pollingInterval = null;
        }
        pollingRestaurantId = null;
        set({ pollingActive: false });
      },
    }),
    { name: 'notification-store' }
  )
);
