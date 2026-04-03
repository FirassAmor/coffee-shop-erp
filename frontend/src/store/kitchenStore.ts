import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { kitchenService } from '@/services/kitchenService';
import { orderService } from '@/services/orderService';
import type { KitchenStation } from '@/services/kitchenService';
import type { Order, OrderItemStatus } from '@/types';

// ============================================================================
// State Interface
// ============================================================================

interface KitchenState {
  // Orders
  orders: Order[];
  isLoading: boolean;
  error: string | null;

  // Stations
  stations: KitchenStation[];
  stationsLoading: boolean;
  activeStationId: string | null;

  // UI state
  updatingItems: Set<string>;
  updatingOrders: Set<string>;
  soundEnabled: boolean;
  lastOrderCount: number;

  // Polling
  pollingInterval: ReturnType<typeof setInterval> | null;

  // Actions
  fetchOrders: (restaurantId: string) => Promise<void>;
  fetchStations: (restaurantId: string) => Promise<void>;
  setActiveStation: (stationId: string | null) => void;
  startPreparing: (orderId: string, itemId: string) => Promise<void>;
  markItemReady: (orderId: string, itemId: string) => Promise<void>;
  markItemServed: (orderId: string, itemId: string) => Promise<void>;
  completeOrder: (orderId: string) => Promise<void>;
  cancelOrder: (orderId: string) => Promise<void>;
  startPolling: (restaurantId: string, intervalMs?: number) => void;
  stopPolling: () => void;
  toggleSound: () => void;
  clearError: () => void;
}

// ============================================================================
// Sound helper
// ============================================================================

let audioContext: AudioContext | null = null;

function playNotificationSound(): void {
  try {
    audioContext ??= new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
    oscillator.type = 'sine';
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
  } catch {
    // Audio not supported in this environment
  }
}

// ============================================================================
// Store
// ============================================================================

export const useKitchenStore = create<KitchenState>()(
  devtools(
    (set, get) => ({
      // Initial state
      orders: [],
      isLoading: false,
      error: null,
      stations: [],
      stationsLoading: false,
      activeStationId: null,
      updatingItems: new Set<string>(),
      updatingOrders: new Set<string>(),
      soundEnabled: true,
      lastOrderCount: 0,
      pollingInterval: null,

      fetchOrders: async (restaurantId: string) => {
        const { activeStationId, soundEnabled, lastOrderCount } = get();
        try {
          set({ error: null });
          const response = await kitchenService.getKitchenOrders(
            restaurantId,
            activeStationId ?? undefined
          );
          const orders: Order[] = response.orders;

          // Play sound if new orders arrived
          if (soundEnabled && orders.length > lastOrderCount && lastOrderCount > 0) {
            playNotificationSound();
          }

          set({ orders, isLoading: false, lastOrderCount: orders.length });
        } catch {
          set({ error: 'Failed to fetch kitchen orders', isLoading: false });
        }
      },

      fetchStations: async (restaurantId: string) => {
        set({ stationsLoading: true });
        try {
          const response = await kitchenService.getStations(restaurantId);
          set({ stations: response.stations, stationsLoading: false });
        } catch {
          set({ stationsLoading: false });
        }
      },

      setActiveStation: (stationId: string | null) => {
        set({ activeStationId: stationId });
      },

      startPreparing: async (orderId: string, itemId: string) => {
        const key = `${orderId}-${itemId}`;
        set((state) => ({ updatingItems: new Set(state.updatingItems).add(key) }));

        try {
          await kitchenService.startPreparing(orderId, itemId);

          // Optimistic update
          set((state) => ({
            orders: state.orders.map((order) => {
              if (order.id !== orderId) {
                return order;
              }
              return {
                ...order,
                items: order.items.map((item) =>
                  item.id === itemId ? { ...item, status: 'PREPARING' as OrderItemStatus } : item
                ),
              };
            }),
          }));
        } catch {
          set({ error: 'Failed to start preparing' });
        } finally {
          set((state) => {
            const next = new Set(state.updatingItems);
            next.delete(key);
            return { updatingItems: next };
          });
        }
      },

      markItemReady: async (orderId: string, itemId: string) => {
        const key = `${orderId}-${itemId}`;
        set((state) => ({ updatingItems: new Set(state.updatingItems).add(key) }));

        try {
          await kitchenService.markItemReady(orderId, itemId);

          set((state) => ({
            orders: state.orders.map((order) => {
              if (order.id !== orderId) {
                return order;
              }
              return {
                ...order,
                items: order.items.map((item) =>
                  item.id === itemId ? { ...item, status: 'READY' as OrderItemStatus } : item
                ),
              };
            }),
          }));
        } catch {
          set({ error: 'Failed to mark item ready' });
        } finally {
          set((state) => {
            const next = new Set(state.updatingItems);
            next.delete(key);
            return { updatingItems: next };
          });
        }
      },

      markItemServed: async (orderId: string, itemId: string) => {
        const key = `${orderId}-${itemId}`;
        set((state) => ({ updatingItems: new Set(state.updatingItems).add(key) }));

        try {
          await kitchenService.markItemServed(orderId, itemId);

          set((state) => ({
            orders: state.orders.map((order) => {
              if (order.id !== orderId) {
                return order;
              }
              return {
                ...order,
                items: order.items.map((item) =>
                  item.id === itemId ? { ...item, status: 'SERVED' as OrderItemStatus } : item
                ),
              };
            }),
          }));
        } catch {
          set({ error: 'Failed to mark item served' });
        } finally {
          set((state) => {
            const next = new Set(state.updatingItems);
            next.delete(key);
            return { updatingItems: next };
          });
        }
      },

      completeOrder: async (orderId: string) => {
        set((state) => ({ updatingOrders: new Set(state.updatingOrders).add(orderId) }));

        try {
          await kitchenService.completeOrder(orderId);

          // Remove order from list
          set((state) => ({
            orders: state.orders.filter((o) => o.id !== orderId),
          }));
        } catch {
          set({ error: 'Failed to complete order' });
        } finally {
          set((state) => {
            const next = new Set(state.updatingOrders);
            next.delete(orderId);
            return { updatingOrders: next };
          });
        }
      },

      cancelOrder: async (orderId: string) => {
        set((state) => ({ updatingOrders: new Set(state.updatingOrders).add(orderId) }));

        try {
          await orderService.cancelWithReason(orderId);

          // Remove order from list
          set((state) => ({
            orders: state.orders.filter((o) => o.id !== orderId),
          }));
        } finally {
          set((state) => {
            const next = new Set(state.updatingOrders);
            next.delete(orderId);
            return { updatingOrders: next };
          });
        }
      },

      startPolling: (restaurantId: string, intervalMs = 10000) => {
        const { pollingInterval } = get();
        if (pollingInterval) {
          clearInterval(pollingInterval);
        }

        // Initial fetch
        set({ isLoading: true });
        void get().fetchOrders(restaurantId);

        const interval = setInterval(() => {
          void get().fetchOrders(restaurantId);
        }, intervalMs);

        set({ pollingInterval: interval });
      },

      stopPolling: () => {
        const { pollingInterval } = get();
        if (pollingInterval) {
          clearInterval(pollingInterval);
          set({ pollingInterval: null });
        }
      },

      toggleSound: () => {
        set((state) => ({ soundEnabled: !state.soundEnabled }));
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    { name: 'kitchen-store' }
  )
);
