import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { orderService } from '@/services/orderService';
import type { BillRequestResponse } from '@/services/orderService';

interface NotificationState {
  billRequests: BillRequestResponse[];
  loading: boolean;
  pollingActive: boolean;

  fetchBillRequests: (restaurantId: string) => Promise<void>;
  acknowledgeBillRequest: (orderId: string) => Promise<void>;
  startPolling: (restaurantId: string, intervalMs?: number) => void;
  stopPolling: () => void;
}

let pollingInterval: ReturnType<typeof setInterval> | null = null;
let pollingRestaurantId: string | null = null;

export const useNotificationStore = create<NotificationState>()(
  devtools(
    (set, get) => ({
      billRequests: [],
      loading: false,
      pollingActive: false,

      fetchBillRequests: async (restaurantId: string) => {
        try {
          const requests = await orderService.getPendingBillRequests(restaurantId);
          set({ billRequests: requests, loading: false });
        } catch (error) {
          console.error('Failed to fetch bill requests:', error);
          set({ loading: false });
        }
      },

      acknowledgeBillRequest: async (orderId: string) => {
        const previous = get().billRequests;
        // Optimistic removal
        set((state) => ({
          billRequests: state.billRequests.filter(
            (r) => r.orderId !== orderId
          ),
        }));

        try {
          await orderService.acknowledgeBillRequest(orderId);
        } catch (error) {
          // Rollback on failure
          set({ billRequests: previous });
          throw error;
        }
      },

      startPolling: (restaurantId: string, intervalMs = 10000) => {
        get().stopPolling();
        pollingRestaurantId = restaurantId;

        set({ loading: true });
        get().fetchBillRequests(restaurantId);

        pollingInterval = setInterval(() => {
          if (pollingRestaurantId) {
            get().fetchBillRequests(pollingRestaurantId);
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
