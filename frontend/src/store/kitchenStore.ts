import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { kitchenService } from '@/services/kitchenService';
import { orderService } from '@/services/orderService';
import { websocketService } from '@/services/websocketService';
import type { KitchenStation } from '@/services/kitchenService';
import type { Order, OrderItem, OrderItemStatus, OrderStatus } from '@/types';

// ============================================================================
// Helpers
// ============================================================================

/**
 * Derive the order-level status that should be displayed based on item statuses.
 * Items drive Order:
 *   - All items READY/SERVED/CANCELLED → READY
 *   - Any item PREPARING/READY   → PREPARING
 *   - Otherwise → keep current order status
 */
function deriveOrderStatusFromItems(
  items: OrderItem[],
  currentOrderStatus: OrderStatus
): OrderStatus {
  const active = items.filter((i) => i.status !== 'CANCELLED');
  if (active.length === 0) {
    return currentOrderStatus;
  }

  const allDone = active.every((i) => i.status === 'READY' || i.status === 'SERVED');
  if (allDone) {
    return 'READY' as OrderStatus;
  }

  const anyInProgress = active.some((i) => i.status === 'PREPARING' || i.status === 'READY');
  if (anyInProgress) {
    return 'PREPARING' as OrderStatus;
  }

  return currentOrderStatus;
}

/**
 * Order updates Items: when staff advances the order-level status from the
 * Orders page, cascade that change to items so the kitchen display stays
 * consistent without a server round-trip.
 */
function cascadeItemsFromOrderStatus(items: OrderItem[], orderStatus: OrderStatus): OrderItem[] {
  if (orderStatus === 'PREPARING') {
    return items.map((item) =>
      item.status === 'PENDING' ? { ...item, status: 'PREPARING' as OrderItemStatus } : item
    );
  }
  if (orderStatus === 'READY') {
    return items.map((item) =>
      item.status === 'PENDING' || item.status === 'PREPARING'
        ? { ...item, status: 'READY' as OrderItemStatus }
        : item
    );
  }
  return items;
}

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
  cancelOrder: (orderId: string, reason?: string) => Promise<void>;
  startPolling: (restaurantId: string, intervalMs?: number) => void;
  stopPolling: () => void;
  toggleSound: () => void;
  clearError: () => void;
}

// ============================================================================
// Sound helper
// ============================================================================

// Module-level cleanup for WS subscriptions (avoids putting functions in Zustand state)
let kitchenWsUnsubscribes: (() => void)[] = [];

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

        // TRUE optimistic update — apply BEFORE API call for instant visual feedback.
        // Capture the previous item status so we can rollback on failure.
        let previousStatus: OrderItemStatus = 'PENDING';
        set((state) => ({
          orders: state.orders.map((order) => {
            if (order.id !== orderId) {
              return order;
            }
            const updatedItems = order.items.map((item) => {
              if (item.id !== itemId) {
                return item;
              }
              previousStatus = item.status;
              return { ...item, status: 'PREPARING' as OrderItemStatus };
            });
            return {
              ...order,
              items: updatedItems,
              status: deriveOrderStatusFromItems(updatedItems, order.status),
            };
          }),
        }));

        try {
          await kitchenService.startPreparing(orderId, itemId);
        } catch {
          // Rollback on failure.
          const rolledBack = previousStatus;
          set((state) => ({
            orders: state.orders.map((order) => {
              if (order.id !== orderId) {
                return order;
              }
              const restoredItems = order.items.map((item) =>
                item.id === itemId ? { ...item, status: rolledBack } : item
              );
              return {
                ...order,
                items: restoredItems,
                status: deriveOrderStatusFromItems(restoredItems, order.status),
              };
            }),
            error: 'Failed to start preparing',
          }));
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

        // TRUE optimistic update — apply BEFORE API call.
        let previousStatus: OrderItemStatus = 'PREPARING';
        set((state) => ({
          orders: state.orders.map((order) => {
            if (order.id !== orderId) {
              return order;
            }
            const updatedItems = order.items.map((item) => {
              if (item.id !== itemId) {
                return item;
              }
              previousStatus = item.status;
              return { ...item, status: 'READY' as OrderItemStatus };
            });
            return {
              ...order,
              items: updatedItems,
              status: deriveOrderStatusFromItems(updatedItems, order.status),
            };
          }),
        }));

        try {
          await kitchenService.markItemReady(orderId, itemId);
        } catch {
          // Rollback on failure.
          const rolledBack = previousStatus;
          set((state) => ({
            orders: state.orders.map((order) => {
              if (order.id !== orderId) {
                return order;
              }
              const restoredItems = order.items.map((item) =>
                item.id === itemId ? { ...item, status: rolledBack } : item
              );
              return {
                ...order,
                items: restoredItems,
                status: deriveOrderStatusFromItems(restoredItems, order.status),
              };
            }),
            error: 'Failed to mark item ready',
          }));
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

        // TRUE optimistic update — apply BEFORE API call for instant visual feedback.
        let previousStatus: OrderItemStatus = 'READY';
        set((state) => ({
          orders: state.orders.map((order) => {
            if (order.id !== orderId) {
              return order;
            }
            const updatedItems = order.items.map((item) => {
              if (item.id !== itemId) {
                return item;
              }
              previousStatus = item.status;
              return { ...item, status: 'SERVED' as OrderItemStatus };
            });
            return {
              ...order,
              items: updatedItems,
              status: deriveOrderStatusFromItems(updatedItems, order.status),
            };
          }),
        }));

        try {
          await kitchenService.markItemServed(orderId, itemId);
        } catch {
          // Rollback on failure.
          const rolledBack = previousStatus;
          set((state) => ({
            orders: state.orders.map((order) => {
              if (order.id !== orderId) {
                return order;
              }
              const restoredItems = order.items.map((item) =>
                item.id === itemId ? { ...item, status: rolledBack } : item
              );
              return {
                ...order,
                items: restoredItems,
                status: deriveOrderStatusFromItems(restoredItems, order.status),
              };
            }),
            error: 'Failed to mark item served',
          }));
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

      cancelOrder: async (orderId: string, reason?: string) => {
        set((state) => ({ updatingOrders: new Set(state.updatingOrders).add(orderId) }));

        try {
          await orderService.cancelWithReason(orderId, reason);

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

        // Clean up any previous WS subscriptions before registering new ones.
        kitchenWsUnsubscribes.forEach((unsub) => {
          unsub();
        });
        kitchenWsUnsubscribes = [];

        // ── item.status_changed ───────────────────────────────────────────
        // Apply directly to state instead of doing a full refetch.
        // A full refetch caused a race condition: a WS event from marking item A
        // could return stale server data (showing item B still as PENDING) if
        // the user had quickly marked B ready in the meantime.
        kitchenWsUnsubscribes.push(
          websocketService.onMessage('item.status_changed', (payload: unknown) => {
            const data = payload as { itemId?: string; status?: string };
            if (!data.itemId || !data.status) {
              return;
            }
            const newItemStatus = data.status.toUpperCase() as OrderItemStatus;
            const itemId = data.itemId;
            set((state) => ({
              orders: state.orders.map((order) => {
                const updatedItems = order.items.map((i) =>
                  i.id === itemId ? { ...i, status: newItemStatus } : i
                );
                // Only rebuild if anything changed.
                if (updatedItems === order.items) {
                  return order;
                }
                return {
                  ...order,
                  items: updatedItems,
                  status: deriveOrderStatusFromItems(updatedItems, order.status),
                };
              }),
            }));
          })
        );

        // ── order.updated (fired when Orders page changes order status) ───
        // Apply cascade directly to item statuses so kitchen updates
        // immediately without waiting for a server round-trip.
        kitchenWsUnsubscribes.push(
          websocketService.onMessage('order.updated', (payload: unknown) => {
            const data = payload as { id?: string; status?: string };
            if (!data.id || !data.status) {
              return;
            }
            const newOrderStatus = data.status.toUpperCase() as OrderStatus;
            const orderId = data.id;
            set((state) => ({
              orders: state.orders.map((order) => {
                if (order.id !== orderId) {
                  return order;
                }
                const cascadedItems = cascadeItemsFromOrderStatus(order.items, newOrderStatus);
                return { ...order, status: newOrderStatus, items: cascadedItems };
              }),
            }));
          })
        );

        // ── order.status_changed (fired when kitchen promotes order to READY/SERVED/COMPLETED) ─
        // Remove from kitchen list when terminal; update status otherwise.
        kitchenWsUnsubscribes.push(
          websocketService.onMessage('order.status_changed', (payload: unknown) => {
            const data = payload as { orderId?: string; status?: string };
            if (!data.orderId || !data.status) {
              return;
            }
            const newOrderStatus = data.status.toUpperCase() as OrderStatus;
            const orderId = data.orderId;
            // Completed or cancelled orders must leave the kitchen display.
            if (newOrderStatus === 'COMPLETED' || newOrderStatus === 'CANCELLED') {
              set((state) => ({
                orders: state.orders.filter((order) => order.id !== orderId),
              }));
            } else {
              set((state) => ({
                orders: state.orders.map((order) =>
                  order.id === orderId ? { ...order, status: newOrderStatus } : order
                ),
              }));
            }
          })
        );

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
        kitchenWsUnsubscribes.forEach((unsub) => {
          unsub();
        });
        kitchenWsUnsubscribes = [];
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
