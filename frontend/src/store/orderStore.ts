import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { orderService } from '@/services/orderService';
import { websocketService } from '@/services/websocketService';
import type { Order, OrderItem, OrderItemStatus, OrderStatus } from '@/types';
import type { OrderTypeFilter as ApiOrderTypeFilter } from '@/services/orderService';

// ============================================================================
// Filter Types
// ============================================================================

export type OrderFilterStatus = OrderStatus | 'ALL';

export type OrderDateRangeFilter = 'all' | 'today' | 'last7' | 'last30';
export type OrderTypeFilter = 'all' | 'dine_in' | 'takeout' | 'delivery';

export interface OrderFilters {
  status: OrderFilterStatus;
  tableId?: string;
  dateRange: OrderDateRangeFilter;
  orderType: OrderTypeFilter;
  page: number;
  pageSize: number;
}

function getDateRangeForOrderFilter(dateRange: OrderDateRangeFilter): {
  from?: string;
  to?: string;
} {
  if (dateRange === 'all') {
    return {};
  }
  const now = new Date();
  const to = new Date(now);
  const from = new Date(now);
  to.setHours(23, 59, 59, 999);
  from.setHours(0, 0, 0, 0);
  switch (dateRange) {
    case 'today':
      break;
    case 'last7':
      from.setDate(from.getDate() - 6);
      break;
    case 'last30':
      from.setDate(from.getDate() - 29);
      break;
    default:
      return {};
  }
  return {
    from: from.toISOString().slice(0, 19) + 'Z',
    to: to.toISOString().slice(0, 19) + 'Z',
  };
}

// ============================================================================
// State Interface
// ============================================================================

interface OrderState {
  // State
  orders: Order[];
  selectedOrder: Order | null;
  loading: boolean;
  error: string | null;
  totalOrders: number;
  statusCounts: Partial<Record<string, number>>;
  filters: OrderFilters;
  pollingActive: boolean;
  lastFetchedAt: Date | null;
  updatingOrders: Set<string>;

  // Actions
  fetchOrders: (restaurantId: string) => Promise<void>;
  fetchOrderById: (id: string) => Promise<void>;
  updateOrderStatus: (id: string, status: OrderStatus) => Promise<void>;
  cancelOrder: (id: string, reason?: string) => Promise<void>;
  setSelectedOrder: (order: Order | null) => void;
  setFilters: (filters: Partial<OrderFilters>) => void;
  setPage: (page: number) => void;
  refreshSelectedOrder: () => Promise<void>;

  // Polling
  startPolling: (restaurantId: string, intervalMs?: number) => void;
  stopPolling: () => void;

  // Helpers
  clearError: () => void;
}

// ============================================================================
// Polling State (module-level to avoid serialization issues)
// ============================================================================

let pollingInterval: ReturnType<typeof setInterval> | null = null;
let pollingRestaurantId: string | null = null;
let orderWsUnsubscribes: (() => void)[] = [];

// ============================================================================
// Helpers
// ============================================================================

/**
 * When staff updates an order's status directly, cascade the change to items
 * so the kitchen display stays consistent (Order updates Items rule).
 */
function cascadeItemStatuses(items: OrderItem[], orderStatus: OrderStatus): OrderItem[] {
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

/**
 * Items drive Order: derive the order-level status from its current item statuses.
 * Mirrors the same logic in kitchenStore so both screens stay consistent.
 */
function deriveOrderStatus(items: OrderItem[], currentOrderStatus: OrderStatus): OrderStatus {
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

// ============================================================================
// Store
// ============================================================================

export const useOrderStore = create<OrderState>()(
  devtools(
    (set, get) => ({
      // Initial state
      orders: [],
      selectedOrder: null,
      loading: false,
      error: null,
      totalOrders: 0,
      statusCounts: {},
      filters: { status: 'ALL', dateRange: 'today', orderType: 'all', page: 1, pageSize: 18 },
      pollingActive: false,
      lastFetchedAt: null,
      updatingOrders: new Set(),

      // ====================================================================
      // Fetch Orders
      // ====================================================================

      fetchOrders: async (restaurantId: string) => {
        // Stale loading guard: skip if already fetching
        if (get().loading) {
          return;
        }

        const isFirstLoad = get().orders.length === 0;
        // Only show loading spinner on first load, not on polling refreshes
        if (isFirstLoad) {
          set({ loading: true });
        }
        set({ error: null });

        try {
          const { filters } = get();
          const { from: date_from, to: date_to } = getDateRangeForOrderFilter(filters.dateRange);
          const result = await orderService.list({
            restaurant_id: restaurantId,
            status: filters.status !== 'ALL' ? filters.status : undefined,
            type:
              filters.orderType !== 'all' ? (filters.orderType as ApiOrderTypeFilter) : undefined,
            table_id: filters.tableId,
            date_from,
            date_to,
            limit: filters.pageSize,
            offset: (filters.page - 1) * filters.pageSize,
          });

          // Always replace entire list -- never merge with old data
          const currentStatus = filters.status;
          const prevCounts = get().statusCounts;
          let updatedCounts: Partial<Record<string, number>>;
          if (currentStatus === 'ALL') {
            // Derive per-status counts from this page; use totalOrders for ALL
            const derived: Partial<Record<string, number>> = { ALL: result.total };
            for (const order of result.orders) {
              derived[order.status] = (derived[order.status] ?? 0) + 1;
            }
            updatedCounts = derived;
          } else {
            // Keep previous counts; update only the fetched status total
            updatedCounts = { ...prevCounts, [currentStatus]: result.total };
          }
          set({
            orders: result.orders,
            totalOrders: result.total,
            statusCounts: updatedCounts,
            loading: false,
            lastFetchedAt: new Date(),
          });

          // If a selected order is open, refresh it from the new list
          const selected = get().selectedOrder;
          if (selected) {
            const refreshed = result.orders.find((o) => o.id === selected.id);
            if (refreshed) {
              set({ selectedOrder: refreshed });
            }
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch orders';
          set({ loading: false, error: message });
        }
      },

      // ====================================================================
      // Fetch Single Order
      // ====================================================================

      fetchOrderById: async (id: string) => {
        try {
          // Always fetch fresh from server -- never use cached version
          const order = await orderService.getById(id);
          set({ selectedOrder: order });

          // Also update in the orders list if present
          set((state) => ({
            orders: state.orders.map((o) => (o.id === id ? order : o)),
          }));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch order';
          set({ error: message });
        }
      },

      // ====================================================================
      // Update Order Status (optimistic)
      // ====================================================================

      updateOrderStatus: async (id: string, status: OrderStatus) => {
        const previous = get().orders;
        const previousSelected = get().selectedOrder;

        // Track updating state
        set((state) => ({
          updatingOrders: new Set(state.updatingOrders).add(id),
        }));

        // Optimistic update: cascade item statuses to stay consistent with order status.
        set((state) => ({
          orders: state.orders.map((o) => {
            if (o.id !== id) {
              return o;
            }
            return { ...o, status, items: cascadeItemStatuses(o.items, status) };
          }),
          selectedOrder:
            state.selectedOrder?.id === id
              ? {
                  ...state.selectedOrder,
                  status,
                  items: cascadeItemStatuses(state.selectedOrder.items, status),
                }
              : state.selectedOrder,
        }));

        try {
          await orderService.updateStatus(id, status);
        } catch (error) {
          // Rollback on failure
          set({ orders: previous, selectedOrder: previousSelected });
          throw error;
        } finally {
          set((state) => {
            const next = new Set(state.updatingOrders);
            next.delete(id);
            return { updatingOrders: next };
          });
        }
      },

      // ====================================================================
      // Cancel Order (optimistic)
      // ====================================================================

      cancelOrder: async (id: string, reason?: string) => {
        const previous = get().orders;
        const previousSelected = get().selectedOrder;

        set((state) => ({
          updatingOrders: new Set(state.updatingOrders).add(id),
        }));

        // Optimistic update
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === id ? { ...o, status: 'CANCELLED' as OrderStatus } : o
          ),
          selectedOrder:
            state.selectedOrder?.id === id
              ? { ...state.selectedOrder, status: 'CANCELLED' as OrderStatus }
              : state.selectedOrder,
        }));

        try {
          await orderService.cancelWithReason(id, reason);
        } catch (error) {
          // Rollback on failure
          set({ orders: previous, selectedOrder: previousSelected });
          throw error;
        } finally {
          set((state) => {
            const next = new Set(state.updatingOrders);
            next.delete(id);
            return { updatingOrders: next };
          });
        }
      },

      // ====================================================================
      // Selected Order
      // ====================================================================

      setSelectedOrder: (order: Order | null) => {
        if (order) {
          // When opening an order, set it immediately then fetch fresh data
          set({ selectedOrder: order });
          void get().fetchOrderById(order.id);
        } else {
          set({ selectedOrder: null });
        }
      },

      refreshSelectedOrder: async () => {
        const selected = get().selectedOrder;
        if (selected) {
          await get().fetchOrderById(selected.id);
        }
      },

      // ====================================================================
      // Filters
      // ====================================================================

      setFilters: (filters: Partial<OrderFilters>) => {
        set((state) => ({
          filters: { ...state.filters, ...filters, page: 1 },
        }));
        if (pollingRestaurantId) {
          void get().fetchOrders(pollingRestaurantId);
        }
      },

      setPage: (page: number) => {
        set((state) => ({
          filters: { ...state.filters, page },
        }));
      },

      // ====================================================================
      // Polling
      // ====================================================================

      startPolling: (restaurantId: string, intervalMs = 15000) => {
        // Stop any existing polling
        get().stopPolling();

        pollingRestaurantId = restaurantId;

        // Listen for kitchen-driven status promotions so the Orders page
        // reflects changes immediately, without waiting for the next poll.
        orderWsUnsubscribes.forEach((unsub) => {
          unsub();
        });
        orderWsUnsubscribes = [];

        // order.status_changed → kitchen promoted order to READY
        orderWsUnsubscribes.push(
          websocketService.onMessage('order.status_changed', (payload: unknown) => {
            const data = payload as { orderId?: string; status?: string };
            if (!data.orderId || !data.status) {
              return;
            }
            const newStatus = data.status.toUpperCase() as OrderStatus;
            const orderId = data.orderId;
            set((state) => {
              const updatedOrders = state.orders.map((o) =>
                o.id === orderId ? { ...o, status: newStatus } : o
              );
              const updatedSelected =
                state.selectedOrder?.id === orderId
                  ? ({ ...state.selectedOrder, status: newStatus } as Order)
                  : state.selectedOrder;
              return { orders: updatedOrders, selectedOrder: updatedSelected };
            });
          })
        );

        // item.status_changed → kitchen changed an individual item
        orderWsUnsubscribes.push(
          websocketService.onMessage('item.status_changed', (payload: unknown) => {
            const data = payload as { itemId?: string; status?: string };
            if (!data.itemId || !data.status) {
              return;
            }
            const newItemStatus = data.status.toUpperCase() as OrderItemStatus;
            const updateItems = (items: OrderItem[]) =>
              items.map((i) => (i.id === data.itemId ? { ...i, status: newItemStatus } : i));
            set((state) => {
              const updatedOrders = state.orders.map((o) => {
                const updatedItems = updateItems(o.items);
                if (updatedItems === o.items) {
                  return o;
                }
                return {
                  ...o,
                  items: updatedItems,
                  status: deriveOrderStatus(updatedItems, o.status),
                };
              });
              const sel = state.selectedOrder;
              let updatedSelected: Order | null = null;
              if (sel) {
                const updatedItems = updateItems(sel.items);
                updatedSelected = {
                  ...sel,
                  items: updatedItems,
                  status: deriveOrderStatus(updatedItems, sel.status),
                };
              }
              return { orders: updatedOrders, selectedOrder: updatedSelected };
            });
          })
        );

        // Immediate fetch
        void get().fetchOrders(restaurantId);

        // Start interval
        pollingInterval = setInterval(() => {
          void get().fetchOrders(restaurantId);
        }, intervalMs);

        set({ pollingActive: true });
      },

      stopPolling: () => {
        if (pollingInterval) {
          clearInterval(pollingInterval);
          pollingInterval = null;
        }
        orderWsUnsubscribes.forEach((unsub) => {
          unsub();
        });
        orderWsUnsubscribes = [];
        pollingRestaurantId = null;
        set({ pollingActive: false });
      },

      // ====================================================================
      // Helpers
      // ====================================================================

      clearError: () => {
        set({ error: null });
      },
    }),
    { name: 'order-store' }
  )
);
